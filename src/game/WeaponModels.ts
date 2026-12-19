import * as THREE from 'three';
import {
  getAttachment,
  type EquippedAttachments,
  type WeaponId,
} from './WeaponData';

export interface WeaponModel {
  weaponId: WeaponId;
  group: THREE.Group;
  muzzle: THREE.Object3D;
  ejectionPort: THREE.Object3D;
  sightAnchor: THREE.Object3D;
  slide: THREE.Object3D | null;
  pump: THREE.Object3D | null;
  magazine: THREE.Object3D | null;
  laserEmitter: THREE.Object3D | null;
  dispose: () => void;
}

interface Palette {
  primary: number;
  secondary: number;
  accent: number;
  metalness: number;
  roughness: number;
  emissive: number;
  emissiveIntensity: number;
}

const DEFAULT_PALETTES: Record<WeaponId, Palette> = {
  stv380: {
    primary: 0x272d34,
    secondary: 0x6c3e20,
    accent: 0x3b434c,
    metalness: 0.68,
    roughness: 0.42,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
  m870: {
    primary: 0x282e35,
    secondary: 0x5d3921,
    accent: 0x1c2025,
    metalness: 0.62,
    roughness: 0.46,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
  mpv9: {
    primary: 0x1c2026,
    secondary: 0x14171b,
    accent: 0x30373f,
    metalness: 0.34,
    roughness: 0.68,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
  k54: {
    primary: 0x2f353c,
    secondary: 0x15181c,
    accent: 0x434b53,
    metalness: 0.78,
    roughness: 0.36,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
};

interface MountConfig {
  railY: number;
  railZ: number;
  barrelY: number;
  baseTipZ: number;
  underY: number;
  underZ: number;
  magazine: THREE.Group | null;
  drum: [number, number, number] | null;
  magExtendScale: number;
  isShotgun: boolean;
  shellTube: boolean;
}

/**
 * Builds procedural weapon models out of primitive meshes. The same builder
 * drives both the first-person viewmodel and the gunsmith turntable, so an
 * attachment bought in the armory is physically mounted in both places.
 */
export function buildWeaponModel(weaponId: WeaponId, equipped: EquippedAttachments): WeaponModel {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const group = new THREE.Group();
  group.name = `WEAPON_${weaponId}`;

  const palette: Palette = { ...DEFAULT_PALETTES[weaponId] };
  for (const category of ['optic', 'muzzle', 'underbarrel', 'magazine', 'skin'] as const) {
    const def = getAttachment(equipped[category]);
    if (def?.category === 'skin' && def.visual.palette) {
      Object.assign(palette, def.visual.palette);
    }
  }

  const makeStandard = (
    color: number,
    metalness: number,
    roughness: number,
    emissive = 0x000000,
    emissiveIntensity = 0,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {},
  ): THREE.MeshStandardMaterial => {
    const material = new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive,
      emissiveIntensity,
      envMapIntensity: 1.25,
      ...extra,
    });
    materials.push(material);
    return material;
  };

  // Receiver: MeshPhysicalMaterial with a wet clearcoat so flashlight beams glint sharply off wet gunmetal.
  const primary = new THREE.MeshPhysicalMaterial({
    color: palette.primary,
    metalness: palette.metalness,
    roughness: palette.roughness,
    emissive: palette.emissive,
    emissiveIntensity: palette.emissiveIntensity,
    envMapIntensity: 1.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  materials.push(primary);
  const secondary = makeStandard(palette.secondary, Math.max(0.25, palette.metalness * 0.7), Math.min(0.9, palette.roughness + 0.14), palette.emissive, palette.emissiveIntensity * 0.5);
  const accent = makeStandard(palette.accent, Math.min(1, palette.metalness + 0.15), Math.max(0.2, palette.roughness - 0.08), palette.emissive, palette.emissiveIntensity);
  const metal = makeStandard(0x3a4047, 0.92, 0.26);
  const dark = makeStandard(0x111418, 0.55, 0.52);
  const rubber = makeStandard(0x0a0c0e, 0.0, 0.96);
  const brass = makeStandard(0xc49a45, 0.9, 0.3);
  const glass = makeStandard(0x0b1a22, 0.15, 0.05, 0x000000, 0, {
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const makeBasic = (r: number, g: number, b: number): THREE.MeshBasicMaterial => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false, fog: false });
    materials.push(material);
    return material;
  };
  const reticleRed = makeBasic(3.6, 0.32, 0.22);
  const reticleGreen = makeBasic(0.35, 3.4, 1.15);
  const laserRed = makeBasic(4.2, 0.35, 0.28);

  const addMesh = <G extends THREE.BufferGeometry>(
    geometry: G,
    material: THREE.Material,
    parent: THREE.Object3D,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => addMesh(new THREE.BoxGeometry(w, h, d), material, parent, x, y, z, rx, ry, rz);
  const addCyl = (
    parent: THREE.Object3D,
    radius: number,
    length: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    axis: 'x' | 'y' | 'z' = 'z',
    radiusTop = radius,
  ): THREE.Mesh => {
    const geometry = new THREE.CylinderGeometry(radiusTop, radius, length, 12);
    let rx = 0;
    let rz = 0;
    if (axis === 'z') rx = Math.PI / 2;
    else if (axis === 'x') rz = Math.PI / 2;
    return addMesh(geometry, material, parent, x, y, z, rx, 0, rz);
  };
  const addSphere = (
    parent: THREE.Object3D,
    radius: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => addMesh(new THREE.SphereGeometry(radius, 10, 8), material, parent, x, y, z);

  const muzzle = new THREE.Object3D();
  const ejectionPort = new THREE.Object3D();
  const sightAnchor = new THREE.Object3D();
  group.add(muzzle, ejectionPort, sightAnchor);

  let slide: THREE.Group | null = null;
  let pump: THREE.Group | null = null;
  let magazine: THREE.Group | null = null;
  let laserEmitter: THREE.Object3D | null = null;

  // -------------------------------------------------------------------------
  // Base weapon geometry. All weapons point down -Z; origin sits at the grip.
  // -------------------------------------------------------------------------
  let config: MountConfig;

  if (weaponId === 'stv380') {
    addBox(group, 0.06, 0.085, 0.36, primary, 0, 0.02, -0.1);
    addBox(group, 0.054, 0.022, 0.3, primary, 0, 0.074, -0.075);
    addBox(group, 0.066, 0.018, 0.052, accent, 0, 0.086, 0.075);
    addBox(group, 0.03, 0.01, 0.13, dark, 0, 0.091, -0.055);
    for (let i = 0; i < 6; i++) {
      addBox(group, 0.034, 0.005, 0.012, accent, 0, 0.096, -0.11 + i * 0.02);
    }
    // Rear iron sight ears.
    addBox(group, 0.007, 0.02, 0.012, dark, -0.013, 0.105, 0.075);
    addBox(group, 0.007, 0.02, 0.012, dark, 0.013, 0.105, 0.075);
    // Handguard.
    addBox(group, 0.054, 0.058, 0.2, secondary, 0, 0.022, -0.375);
    addBox(group, 0.058, 0.012, 0.2, accent, 0, 0.053, -0.37);
    for (let i = 0; i < 3; i++) {
      addBox(group, 0.058, 0.008, 0.012, primary, 0, 0.012, -0.32 - i * 0.045);
    }
    addCyl(group, 0.015, 0.24, metal, 0, 0.07, -0.34);
    addBox(group, 0.038, 0.055, 0.035, metal, 0, 0.058, -0.475);
    addCyl(group, 0.011, 0.3, metal, 0, 0.028, -0.54);
    addBox(group, 0.03, 0.028, 0.028, metal, 0, 0.048, -0.64);
    addBox(group, 0.006, 0.052, 0.02, metal, -0.014, 0.085, -0.645);
    addBox(group, 0.006, 0.052, 0.02, metal, 0.014, 0.085, -0.645);
    addBox(group, 0.004, 0.036, 0.006, dark, 0, 0.082, -0.645);
    addCyl(group, 0.018, 0.068, metal, 0, 0.028, -0.716);
    addCyl(group, 0.021, 0.012, accent, 0, 0.028, -0.748);
    // Stock, grip, trigger group.
    addBox(group, 0.05, 0.086, 0.27, secondary, 0, -0.012, 0.225, 0.08);
    addBox(group, 0.056, 0.1, 0.024, dark, 0, -0.022, 0.362, 0.08);
    addBox(group, 0.038, 0.115, 0.05, dark, 0, -0.075, 0.055, 0.32);
    addBox(group, 0.008, 0.007, 0.085, dark, 0, -0.055, -0.008);
    addBox(group, 0.008, 0.036, 0.007, dark, 0, -0.04, 0.034);
    addBox(group, 0.008, 0.024, 0.01, metal, 0, -0.026, -0.01, 0.35);
    addBox(group, 0.012, 0.016, 0.03, metal, 0.04, 0.053, -0.02);
    addBox(group, 0.01, 0.014, 0.03, metal, 0.035, 0.082, -0.2);
    // Magazine.
    magazine = new THREE.Group();
    group.add(magazine);
    addBox(magazine, 0.032, 0.15, 0.07, primary, 0, -0.1, -0.115, -0.26);
    addBox(magazine, 0.032, 0.1, 0.068, primary, 0, -0.205, -0.08, -0.6);
    addBox(magazine, 0.036, 0.014, 0.072, accent, 0, -0.265, -0.058, -0.6);
    muzzle.position.set(0, 0.028, -0.755);
    ejectionPort.position.set(0.036, 0.052, -0.05);
    sightAnchor.position.set(0, 0.105, 0.072);
    config = {
      railY: 0.091,
      railZ: -0.05,
      barrelY: 0.028,
      baseTipZ: -0.75,
      underY: -0.01,
      underZ: -0.36,
      magazine,
      drum: [0, -0.115, -0.1],
      magExtendScale: 1.28,
      isShotgun: false,
      shellTube: false,
    };
  } else if (weaponId === 'm870') {
    addBox(group, 0.06, 0.09, 0.3, primary, 0, 0.015, -0.02);
    addBox(group, 0.062, 0.012, 0.18, accent, 0, 0.066, 0.02);
    addCyl(group, 0.015, 0.64, metal, 0, 0.058, -0.46);
    addCyl(group, 0.015, 0.54, metal, 0, 0.012, -0.4);
    addCyl(group, 0.019, 0.03, accent, 0, 0.012, -0.676);
    addBox(group, 0.05, 0.072, 0.02, dark, 0, 0.035, -0.64);
    addBox(group, 0.008, 0.012, 0.012, dark, 0, 0.08, -0.05);
    addSphere(group, 0.008, brass, 0, 0.084, -0.765);
    // Pump forend (animated).
    pump = new THREE.Group();
    group.add(pump);
    addBox(pump, 0.056, 0.052, 0.19, secondary, 0, 0.005, -0.36);
    for (let i = 0; i < 5; i++) {
      addBox(pump, 0.06, 0.008, 0.014, dark, 0, -0.018, -0.3 - i * 0.032);
      addBox(pump, 0.06, 0.008, 0.014, dark, 0, 0.028, -0.3 - i * 0.032);
    }
    // Stock and grip.
    addBox(group, 0.05, 0.095, 0.3, secondary, 0, -0.035, 0.27, 0.08);
    addBox(group, 0.056, 0.11, 0.03, rubber, 0, -0.05, 0.425, 0.08);
    addBox(group, 0.038, 0.095, 0.05, secondary, 0, -0.07, 0.09, 0.38);
    addBox(group, 0.008, 0.007, 0.085, dark, 0, -0.05, 0.02);
    addBox(group, 0.008, 0.036, 0.007, dark, 0, -0.034, 0.062);
    addBox(group, 0.008, 0.02, 0.008, metal, 0, -0.022, 0.026, 0.3);
    muzzle.position.set(0, 0.058, -0.79);
    ejectionPort.position.set(0.036, 0.05, 0.02);
    sightAnchor.position.set(0, 0.078, 0.08);
    config = {
      railY: 0.075,
      railZ: 0.015,
      barrelY: 0.058,
      baseTipZ: -0.785,
      underY: -0.015,
      underZ: -0.36,
      magazine: null,
      drum: null,
      magExtendScale: 1,
      isShotgun: true,
      shellTube: true,
    };
  } else if (weaponId === 'mpv9') {
    addBox(group, 0.055, 0.08, 0.27, primary, 0, 0.03, -0.07);
    addBox(group, 0.052, 0.03, 0.24, accent, 0, 0.073, -0.08);
    addBox(group, 0.03, 0.01, 0.2, dark, 0, 0.092, -0.08);
    for (let i = 0; i < 7; i++) {
      addBox(group, 0.034, 0.006, 0.012, accent, 0, 0.099, -0.16 + i * 0.024);
    }
    addCyl(group, 0.027, 0.15, accent, 0, 0.035, -0.27);
    for (let i = 0; i < 4; i++) {
      addBox(group, 0.06, 0.012, 0.016, dark, 0, 0.035, -0.215 - i * 0.035);
    }
    addCyl(group, 0.011, 0.09, metal, 0, 0.035, -0.365);
    addCyl(group, 0.014, 0.028, metal, 0, 0.035, -0.404);
    // Folding stock.
    addBox(group, 0.01, 0.014, 0.22, metal, -0.02, 0.045, 0.17);
    addBox(group, 0.01, 0.014, 0.22, metal, 0.02, 0.045, 0.17);
    addBox(group, 0.052, 0.09, 0.018, dark, 0, 0.008, 0.283);
    addBox(group, 0.012, 0.03, 0.06, metal, 0.03, 0.05, 0.06);
    // Foregrip, grip, controls.
    addBox(group, 0.032, 0.085, 0.042, dark, 0, -0.04, -0.2, -0.16);
    addBox(group, 0.036, 0.1, 0.048, secondary, 0, -0.07, 0.04, 0.26);
    addBox(group, 0.008, 0.007, 0.08, dark, 0, -0.056, -0.01);
    addBox(group, 0.008, 0.034, 0.007, dark, 0, -0.04, 0.03);
    addBox(group, 0.008, 0.022, 0.009, metal, 0, -0.028, -0.012, 0.3);
    addBox(group, 0.022, 0.014, 0.032, metal, 0.038, 0.06, 0.0);
    // Flip-up iron sights.
    addBox(group, 0.006, 0.026, 0.012, dark, -0.012, 0.112, 0.015);
    addBox(group, 0.006, 0.026, 0.012, dark, 0.012, 0.112, 0.015);
    addBox(group, 0.004, 0.022, 0.006, dark, 0, 0.11, -0.24);
    magazine = new THREE.Group();
    group.add(magazine);
    addBox(magazine, 0.032, 0.2, 0.048, metal, 0, -0.1, -0.05, -0.08);
    addBox(magazine, 0.036, 0.014, 0.052, accent, 0, -0.205, -0.042, -0.08);
    muzzle.position.set(0, 0.035, -0.425);
    ejectionPort.position.set(0.034, 0.055, -0.04);
    sightAnchor.position.set(0, 0.105, 0.015);
    config = {
      railY: 0.092,
      railZ: -0.075,
      barrelY: 0.035,
      baseTipZ: -0.42,
      underY: -0.035,
      underZ: -0.21,
      magazine,
      drum: [0, -0.1, -0.05],
      magExtendScale: 1.3,
      isShotgun: false,
      shellTube: false,
    };
  } else {
    // K54 pistol
    slide = new THREE.Group();
    group.add(slide);
    addBox(slide, 0.032, 0.038, 0.2, primary, 0, 0.048, -0.1);
    for (let i = 0; i < 5; i++) {
      addBox(slide, 0.034, 0.03, 0.005, accent, 0, 0.048, 0.0 - i * 0.011);
    }
    addBox(slide, 0.006, 0.014, 0.012, dark, 0, 0.074, -0.185);
    addBox(slide, 0.006, 0.012, 0.012, dark, -0.011, 0.073, -0.01);
    addBox(slide, 0.006, 0.012, 0.012, dark, 0.011, 0.073, -0.01);
    addBox(group, 0.03, 0.026, 0.17, secondary, 0, 0.018, -0.06);
    addBox(group, 0.028, 0.02, 0.055, secondary, 0, 0.018, -0.17);
    addCyl(group, 0.009, 0.06, metal, 0, 0.046, -0.195);
    addBox(group, 0.032, 0.125, 0.055, secondary, 0, -0.06, 0.02, 0.26);
    addBox(group, 0.036, 0.07, 0.04, accent, 0, -0.06, 0.026, 0.26);
    addBox(group, 0.008, 0.006, 0.062, dark, 0, -0.028, -0.03);
    addBox(group, 0.006, 0.024, 0.008, metal, 0, -0.018, -0.035, 0.3);
    addBox(group, 0.01, 0.022, 0.012, metal, 0, 0.062, 0.012, -0.5);
    addBox(group, 0.02, 0.022, 0.03, metal, 0.024, 0.04, -0.05);
    magazine = new THREE.Group();
    group.add(magazine);
    addBox(magazine, 0.024, 0.03, 0.04, metal, 0, -0.115, 0.036, 0.26);
    muzzle.position.set(0, 0.046, -0.226);
    ejectionPort.position.set(0.02, 0.058, -0.05);
    sightAnchor.position.set(0, 0.082, -0.01);
    config = {
      railY: 0.068,
      railZ: -0.06,
      barrelY: 0.046,
      baseTipZ: -0.224,
      underY: 0.006,
      underZ: -0.15,
      magazine,
      drum: null,
      magExtendScale: 1.2,
      isShotgun: false,
      shellTube: false,
    };
  }

  // -------------------------------------------------------------------------
  // Optic
  // -------------------------------------------------------------------------
  const opticDef = getAttachment(equipped.optic);
  if (opticDef && opticDef.category === 'optic' && opticDef.visual.model) {
    const mount = new THREE.Group();
    mount.position.set(0, config.railY, config.railZ);
    group.add(mount);
    const kind = opticDef.visual.model;
    if (kind === 'reddot') {
      addBox(mount, 0.042, 0.016, 0.072, dark, 0, 0.008, 0);
      addBox(mount, 0.008, 0.046, 0.04, dark, -0.026, 0.039, 0);
      addBox(mount, 0.008, 0.046, 0.04, dark, 0.026, 0.039, 0);
      addBox(mount, 0.06, 0.008, 0.04, dark, 0, 0.066, 0);
      addBox(mount, 0.06, 0.008, 0.04, dark, 0, 0.013, 0);
      addMesh(new THREE.CircleGeometry(0.019, 18), glass, mount, 0, 0.04, 0.021);
      addMesh(new THREE.CircleGeometry(0.0046, 14), reticleRed, mount, 0, 0.04, 0.0225);
      addBox(mount, 0.02, 0.012, 0.03, accent, 0, 0.004, -0.02);
      sightAnchor.position.set(0, config.railY + 0.04, config.railZ + 0.0225);
    } else if (kind === 'holo') {
      addBox(mount, 0.048, 0.016, 0.082, dark, 0, 0.008, 0);
      addBox(mount, 0.066, 0.01, 0.048, primary, 0, 0.08, 0.004);
      addBox(mount, 0.008, 0.066, 0.048, primary, -0.029, 0.047, 0.004);
      addBox(mount, 0.008, 0.066, 0.048, primary, 0.029, 0.047, 0.004);
      addBox(mount, 0.066, 0.008, 0.048, primary, 0, 0.014, 0.004);
      addMesh(new THREE.PlaneGeometry(0.048, 0.056), glass, mount, 0, 0.047, 0.018);
      addMesh(new THREE.TorusGeometry(0.013, 0.0017, 6, 20), reticleRed, mount, 0, 0.047, 0.02);
      addMesh(new THREE.CircleGeometry(0.0032, 10), reticleRed, mount, 0, 0.047, 0.0205);
      addBox(mount, 0.024, 0.012, 0.032, accent, 0, 0.004, -0.022);
      sightAnchor.position.set(0, config.railY + 0.047, config.railZ + 0.02);
    } else {
      addBox(mount, 0.032, 0.028, 0.022, dark, 0, 0.014, -0.055);
      addBox(mount, 0.032, 0.028, 0.022, dark, 0, 0.014, 0.055);
      addCyl(mount, 0.023, 0.19, primary, 0, 0.068, -0.005);
      addCyl(mount, 0.031, 0.055, primary, 0, 0.068, -0.115);
      addCyl(mount, 0.027, 0.048, dark, 0, 0.068, 0.1);
      addCyl(mount, 0.029, 0.012, accent, 0, 0.068, 0.126);
      addCyl(mount, 0.024, 0.008, glass, 0, 0.068, 0.132, 'z');
      addBox(mount, 0.032, 0.0014, 0.002, reticleRed, 0, 0.068, 0.136);
      addBox(mount, 0.0014, 0.032, 0.002, reticleRed, 0, 0.068, 0.136);
      addCyl(mount, 0.012, 0.02, accent, 0, 0.1, 0.0, 'y');
      addCyl(mount, 0.014, 0.012, dark, 0, 0.112, 0.0, 'y');
      sightAnchor.position.set(0, config.railY + 0.068, config.railZ + 0.13);
    }
  }

  // -------------------------------------------------------------------------
  // Muzzle device
  // -------------------------------------------------------------------------
  const muzzleDef = getAttachment(equipped.muzzle);
  if (muzzleDef && muzzleDef.category === 'muzzle' && muzzleDef.visual.model) {
    const mount = new THREE.Group();
    mount.position.set(0, config.barrelY, config.baseTipZ);
    group.add(mount);
    const kind = muzzleDef.visual.model;
    if (kind === 'suppressor') {
      addCyl(mount, 0.03, 0.22, dark, 0, 0, -0.106, 'z');
      addCyl(mount, 0.032, 0.016, metal, 0, 0, -0.22, 'z');
      addCyl(mount, 0.0315, 0.014, accent, 0, 0, -0.012, 'z');
      addCyl(mount, 0.0312, 0.01, accent, 0, 0, -0.13, 'z');
      for (let i = 0; i < 3; i++) {
        addBox(mount, 0.032, 0.006, 0.016, accent, 0, 0.029, -0.06 - i * 0.04);
      }
      muzzle.position.set(0, config.barrelY, config.baseTipZ - 0.238);
    } else if (kind === 'compensator') {
      addCyl(mount, 0.024, 0.07, metal, 0, 0, -0.032, 'z');
      addCyl(mount, 0.021, 0.012, accent, 0, 0, -0.07, 'z');
      for (let i = 0; i < 3; i++) {
        addBox(mount, 0.03, 0.007, 0.01, dark, 0, 0.021, -0.012 - i * 0.018);
        addBox(mount, 0.007, 0.024, 0.01, dark, 0.022, 0, -0.012 - i * 0.018);
        addBox(mount, 0.007, 0.024, 0.01, dark, -0.022, 0, -0.012 - i * 0.018);
      }
      muzzle.position.set(0, config.barrelY, config.baseTipZ - 0.082);
    } else if (kind === 'choke') {
      addCyl(mount, 0.025, 0.07, metal, 0, 0, -0.03, 'z');
      addCyl(mount, 0.031, 0.026, accent, 0, 0, -0.07, 'z', 0.026);
      addCyl(mount, 0.026, 0.008, accent, 0, 0, -0.008, 'z');
      muzzle.position.set(0, config.barrelY, config.baseTipZ - 0.09);
    }
  }

  // -------------------------------------------------------------------------
  // Underbarrel
  // -------------------------------------------------------------------------
  const underDef = getAttachment(equipped.underbarrel);
  if (underDef && underDef.category === 'underbarrel' && underDef.visual.model) {
    const mount = new THREE.Group();
    mount.position.set(0, config.underY, config.underZ);
    group.add(mount);
    const kind = underDef.visual.model;
    if (kind === 'grip') {
      addBox(mount, 0.052, 0.026, 0.06, metal, 0, -0.004, 0);
      addBox(mount, 0.036, 0.115, 0.044, dark, 0, -0.07, 0.004, 0.1);
      addBox(mount, 0.04, 0.012, 0.05, accent, 0, -0.128, 0.012, 0.1);
      for (let i = 0; i < 3; i++) {
        addBox(mount, 0.038, 0.006, 0.046, accent, 0, -0.04 - i * 0.03, 0.002 + i * 0.003, 0.1);
      }
    } else if (kind === 'angled') {
      addBox(mount, 0.05, 0.024, 0.06, metal, 0, -0.004, 0);
      addBox(mount, 0.036, 0.1, 0.046, dark, 0, -0.05, -0.012, 0.44);
      addBox(mount, 0.04, 0.012, 0.05, accent, 0, -0.094, -0.034, 0.44);
    } else if (kind === 'laser') {
      addBox(mount, 0.042, 0.034, 0.085, dark, 0, -0.02, 0);
      addSphere(mount, 0.009, laserRed, 0, -0.02, -0.045);
      addBox(mount, 0.046, 0.01, 0.02, accent, 0, -0.002, 0.015);
      addBox(mount, 0.012, 0.014, 0.02, metal, 0.03, -0.01, 0.01);
      laserEmitter = new THREE.Object3D();
      laserEmitter.position.set(0, config.underY - 0.02, config.underZ - 0.052);
      group.add(laserEmitter);
    }
  }

  // -------------------------------------------------------------------------
  // Magazine
  // -------------------------------------------------------------------------
  const magazineDef = getAttachment(equipped.magazine);
  if (magazineDef && magazineDef.category === 'magazine' && magazineDef.visual.model) {
    const kind = magazineDef.visual.model;
    if (kind === 'extmag') {
      if (config.magazine) {
        config.magazine.scale.y = config.magExtendScale;
      } else if (config.shellTube) {
        addCyl(group, 0.017, 0.115, metal, 0, 0.012, -0.735, 'z');
        addCyl(group, 0.02, 0.018, accent, 0, 0.012, -0.796, 'z');
        addBox(group, 0.054, 0.074, 0.02, dark, 0, 0.035, -0.72);
      }
    } else if (kind === 'fastmag') {
      if (config.magazine) {
        if (weaponId === 'k54') {
          addBox(config.magazine, 0.03, 0.018, 0.046, accent, 0, -0.112, 0.036, 0.26);
          addBox(config.magazine, 0.01, 0.05, 0.03, accent, 0.02, -0.13, 0.04, 0.26);
        } else {
          addBox(config.magazine, 0.038, 0.024, 0.058, accent, 0, -0.12, -0.085, -0.3);
          addBox(config.magazine, 0.014, 0.05, 0.04, accent, 0.024, -0.13, -0.08, -0.3);
        }
      } else if (config.isShotgun) {
        addBox(group, 0.024, 0.085, 0.125, dark, -0.046, 0.002, -0.025);
        for (let i = 0; i < 4; i++) {
          addCyl(group, 0.009, 0.052, brass, -0.06, 0.004, -0.07 + i * 0.03, 'y');
          addCyl(group, 0.0098, 0.01, accent, -0.06, 0.032, -0.07 + i * 0.03, 'y');
        }
      }
    } else if (kind === 'drum' && config.drum) {
      if (config.magazine) config.magazine.visible = false;
      const [dx, dy, dz] = config.drum;
      addCyl(group, 0.078, 0.056, dark, dx, dy, dz, 'x');
      addCyl(group, 0.04, 0.062, accent, dx, dy, dz, 'x');
      addCyl(group, 0.018, 0.068, metal, dx, dy, dz, 'x');
      addCyl(group, 0.04, 0.024, primary, dx, dy + 0.055, dz + 0.02, 'y');
    }
  }

  const modelDispose = (): void => {
    group.removeFromParent();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    geometries.length = 0;
    materials.length = 0;
    group.clear();
  };

  return {
    weaponId,
    group,
    muzzle,
    ejectionPort,
    sightAnchor,
    slide,
    pump,
    magazine: config.magazine,
    laserEmitter,
    dispose: modelDispose,
  };
}

/** Wooden display crate / turntable stand used behind the gunsmith preview. */
export function buildGunsmithStand(): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const material = new THREE.MeshStandardMaterial({
    color: 0x182128,
    metalness: 0.75,
    roughness: 0.36,
    envMapIntensity: 1.1,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: 0x2fd4b8,
    emissive: new THREE.Color(0x1fae97),
    emissiveIntensity: 1.6,
    metalness: 0.3,
    roughness: 0.4,
  });
  materials.push(material, accent);
  const base = new THREE.CylinderGeometry(1.9, 2.05, 0.18, 48);
  geometries.push(base);
  const baseMesh = new THREE.Mesh(base, material);
  baseMesh.position.y = -0.09;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);
  const ring = new THREE.TorusGeometry(1.72, 0.022, 8, 64);
  geometries.push(ring);
  const ringMesh = new THREE.Mesh(ring, accent);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.012;
  group.add(ringMesh);
  const inner = new THREE.CylinderGeometry(1.55, 1.55, 0.012, 48);
  geometries.push(inner);
  const innerMesh = new THREE.Mesh(inner, new THREE.MeshStandardMaterial({ color: 0x0b1116, metalness: 0.5, roughness: 0.28 }));
  materials.push(innerMesh.material as THREE.Material);
  innerMesh.position.y = 0.005;
  group.add(innerMesh);
  return {
    group,
    dispose: () => {
      group.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      for (const mat of materials) mat.dispose();
      group.clear();
    },
  };
}
