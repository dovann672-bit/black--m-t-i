import * as THREE from 'three';

export type VehicleKind = 'motorbike' | 'sedan' | 'ambulance';

export interface VehicleModel {
  group: THREE.Group;
  bodyTilt: THREE.Group;
  wheels: THREE.Object3D[];
  steerPivots: THREE.Object3D[];
  steering: THREE.Object3D | null;
  headlights: THREE.SpotLight[];
  headlampMats: THREE.MeshBasicMaterial[];
  brakeMats: THREE.MeshBasicMaterial[];
  beaconMats: THREE.MeshBasicMaterial[];
  beaconLights: THREE.PointLight[];
  wheelRadius: number;
  dispose(): void;
}

interface Kit {
  root: THREE.Group;
  box: THREE.BoxGeometry;
  sphere: THREE.SphereGeometry;
  cyl: THREE.CylinderGeometry;
  torus: THREE.TorusGeometry;
  mats: THREE.Material[];
  boxMesh(mat: THREE.Material, px: number, py: number, pz: number, sx: number, sy: number, sz: number, parent: THREE.Object3D, rx?: number, ry?: number, rz?: number): THREE.Mesh;
  cylMesh(mat: THREE.Material, px: number, py: number, pz: number, r: number, len: number, parent: THREE.Object3D, rx?: number, ry?: number, rz?: number): THREE.Mesh;
  sphereMesh(mat: THREE.Material, px: number, py: number, pz: number, rx: number, ry: number, rz: number, parent: THREE.Object3D): THREE.Mesh;
  material(mat: THREE.Material): THREE.Material;
}

function makeKit(root: THREE.Group): Kit {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
  const torus = new THREE.TorusGeometry(0.72, 0.28, 10, 24);
  const mats: THREE.Material[] = [];
  const track = (mat: THREE.Material): THREE.Material => {
    mats.push(mat);
    return mat;
  };
  const add = (mesh: THREE.Mesh, parent: THREE.Object3D): THREE.Mesh => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  return {
    root,
    box,
    sphere,
    cyl,
    torus,
    mats,
    material: track,
    boxMesh(mat, px, py, pz, sx, sy, sz, parent, rx = 0, ry = 0, rz = 0) {
      const m = new THREE.Mesh(box, mat);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      return add(m, parent);
    },
    cylMesh(mat, px, py, pz, r, len, parent, rx = 0, ry = 0, rz = 0) {
      const m = new THREE.Mesh(cyl, mat);
      m.position.set(px, py, pz);
      m.scale.set(r, len, r);
      m.rotation.set(rx, ry, rz);
      return add(m, parent);
    },
    sphereMesh(mat, px, py, pz, rx, ry, rz, parent) {
      const m = new THREE.Mesh(sphere, mat);
      m.position.set(px, py, pz);
      m.scale.set(rx, ry, rz);
      return add(m, parent);
    },
  };
}

interface Wheel {
  spinner: THREE.Group;
  radius: number;
}

function addWheel(
  kit: Kit,
  rubber: THREE.Material,
  chrome: THREE.Material,
  dark: THREE.Material,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  spokes = 5,
): Wheel {
  const spinner = new THREE.Group();
  spinner.position.set(x, y, z);
  parent.add(spinner);
  const tire = new THREE.Mesh(kit.torus, rubber);
  tire.scale.set(radius, radius, (width * 0.5) / 0.28);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  spinner.add(tire);
  const rim = new THREE.Mesh(kit.cyl, chrome);
  rim.scale.set(radius * 0.56, width * 0.9, radius * 0.56);
  rim.rotation.z = Math.PI / 2;
  rim.castShadow = true;
  spinner.add(rim);
  const hub = new THREE.Mesh(kit.cyl, dark);
  hub.scale.set(radius * 0.22, width * 1.04, radius * 0.22);
  hub.rotation.z = Math.PI / 2;
  spinner.add(hub);
  for (let i = 0; i < spokes; i++) {
    const spoke = new THREE.Mesh(kit.box, dark);
    const angle = (i / spokes) * Math.PI;
    spoke.scale.set(width * 0.94, radius * 0.92, radius * 0.11);
    spoke.rotation.x = angle;
    spinner.add(spoke);
  }
  return { spinner, radius };
}

export function buildVehicleModel(kind: VehicleKind, color: number): VehicleModel {
  const group = new THREE.Group();
  group.name = `VEHICLE_${kind.toUpperCase()}`;
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);
  const kit = makeKit(group);
  const paint = kit.material(
    new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.55,
      roughness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.45,
    }),
  ) as THREE.MeshPhysicalMaterial;
  const rubber = kit.material(new THREE.MeshStandardMaterial({ color: 0x0b0d10, metalness: 0.05, roughness: 0.86 }));
  const dark = kit.material(new THREE.MeshStandardMaterial({ color: 0x14181d, metalness: 0.62, roughness: 0.42 }));
  const chrome = kit.material(new THREE.MeshStandardMaterial({ color: 0xc2ced6, metalness: 0.96, roughness: 0.2, envMapIntensity: 1.6 }));
  const glass = kit.material(
    new THREE.MeshPhysicalMaterial({
      color: 0x8ec7e6,
      metalness: 0.92,
      roughness: 0.05,
      transparent: true,
      opacity: 0.34,
      envMapIntensity: 2.6,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const white = kit.material(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8dee3,
      metalness: 0.22,
      roughness: 0.38,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.2,
    }),
  );
  const redPaint = kit.material(
    new THREE.MeshPhysicalMaterial({
      color: 0xa81c20,
      metalness: 0.3,
      roughness: 0.36,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );
  const seatMat = kit.material(new THREE.MeshStandardMaterial({ color: 0x121316, metalness: 0.1, roughness: 0.82 }));
  const headlampMat = kit.material(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.9, 2.2), toneMapped: false })) as THREE.MeshBasicMaterial;
  const brakeMat = kit.material(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.08, 0.05), toneMapped: false })) as THREE.MeshBasicMaterial;
  const beaconMats: THREE.MeshBasicMaterial[] = [];
  const beaconLights: THREE.PointLight[] = [];
  const headlights: THREE.SpotLight[] = [];
  const wheels: THREE.Object3D[] = [];
  const steerPivots: THREE.Object3D[] = [];
  let steering: THREE.Object3D | null = null;
  let wheelRadius = 0.31;

  const addHeadlamp = (parent: THREE.Object3D, px: number, py: number, pz: number, tx: number, ty: number, tz: number, intensity: number, angle: number): void => {
    const light = new THREE.SpotLight(0xfff1d6, intensity, 36, angle, 0.62, 1.35);
    light.position.set(px, py, pz);
    const target = new THREE.Object3D();
    target.position.set(tx, ty, tz);
    parent.add(light);
    parent.add(target);
    light.target = target;
    headlights.push(light);
  };

  if (kind === 'motorbike') {
    wheelRadius = 0.31;
    // Rear wheel + rear fender under the tilting frame.
    const rear = addWheel(kit, rubber, chrome, dark, bodyTilt, 0, wheelRadius, 0.66, wheelRadius, 0.13, 4);
    wheels.push(rear.spinner);
    kit.boxMesh(paint, 0, 0.7, 0.72, 0.22, 0.08, 0.5, bodyTilt, -0.18);
    kit.boxMesh(dark, 0, 0.44, 0.66, 0.3, 0.05, 0.46, bodyTilt);
    // Engine, frame, tank, seat, exhaust.
    kit.boxMesh(dark, 0, 0.5, 0.06, 0.3, 0.34, 0.52, bodyTilt);
    kit.cylMesh(chrome, 0, 0.55, -0.12, 0.11, 0.62, bodyTilt, Math.PI / 2, 0, 0);
    kit.boxMesh(dark, 0, 0.36, 0.1, 0.34, 0.05, 0.88, bodyTilt);
    kit.boxMesh(paint, 0, 0.84, -0.12, 0.34, 0.24, 0.6, bodyTilt, -0.06);
    kit.boxMesh(paint, 0, 0.86, 0.4, 0.3, 0.13, 0.64, bodyTilt);
    kit.boxMesh(seatMat, 0, 0.94, 0.42, 0.29, 0.08, 0.6, bodyTilt);
    kit.boxMesh(paint, 0, 0.92, 0.74, 0.25, 0.15, 0.24, bodyTilt);
    kit.cylMesh(chrome, 0.17, 0.36, 0.36, 0.045, 0.95, bodyTilt, Math.PI / 2, 0, 0);
    kit.cylMesh(dark, 0.17, 0.38, 0.88, 0.06, 0.22, bodyTilt, Math.PI / 2, 0, 0);
    kit.sphereMesh(chrome, -0.17, 0.62, -0.36, 0.06, 0.07, 0.11, bodyTilt);
    kit.boxMesh(glass, 0, 1.05, -0.45, 0.34, 0.24, 0.03, bodyTilt, -0.42);
    // Tail light.
    kit.boxMesh(brakeMat, 0, 0.92, 0.87, 0.16, 0.07, 0.03, bodyTilt);

    // Steering head: fork, handlebar, front fender, front wheel & headlight.
    const head = new THREE.Group();
    head.position.set(0, wheelRadius, -0.66);
    bodyTilt.add(head);
    steerPivots.push(head);
    steering = head;
    const front = addWheel(kit, rubber, chrome, dark, head, 0, 0, 0, wheelRadius, 0.13, 4);
    wheels.push(front.spinner);
    for (const side of [-1, 1]) {
      kit.cylMesh(chrome, side * 0.09, 0.36, 0.09, 0.03, 0.78, head, -0.22, 0, 0);
      kit.cylMesh(dark, side * 0.09, 0.62, 0.15, 0.04, 0.34, head, -0.22, 0, 0);
    }
    kit.boxMesh(paint, 0, 0.4, 0.0, 0.2, 0.07, 0.56, head, -0.06);
    kit.cylMesh(dark, 0, 0.84, 0.2, 0.025, 0.7, head, 0, 0, Math.PI / 2);
    for (const side of [-1, 1]) {
      kit.cylMesh(rubber, side * 0.33, 0.84, 0.2, 0.036, 0.14, head, 0, 0, Math.PI / 2);
      kit.boxMesh(dark, side * 0.26, 0.94, 0.18, 0.02, 0.16, 0.03, head, 0, 0, side * 0.35);
      kit.boxMesh(chrome, side * 0.3, 1.04, 0.16, 0.09, 0.06, 0.02, head);
    }
    kit.cylMesh(chrome, 0, 0.7, 0.08, 0.105, 0.14, head, Math.PI / 2, 0, 0);
    kit.sphereMesh(headlampMat, 0, 0.7, 0.015, 0.095, 0.095, 0.04, head);
    addHeadlamp(head, 0, 0.7, 0.0, 0, 0.2, -16, 68, 0.5);
  } else if (kind === 'sedan') {
    wheelRadius = 0.34;
    // Four wheels (FL / FR steer).
    for (const side of [-1, 1]) {
      for (const z of [-1.36, 1.36]) {
        const front = z < 0;
        if (front) {
          const pivot = new THREE.Group();
          pivot.position.set(side * 0.84, wheelRadius, z);
          group.add(pivot);
          const w = addWheel(kit, rubber, chrome, dark, pivot, 0, 0, 0, wheelRadius, 0.23, 5);
          steerPivots.push(pivot);
          wheels.push(w.spinner);
        } else {
          const w = addWheel(kit, rubber, chrome, dark, group, side * 0.84, wheelRadius, z, wheelRadius, 0.23, 5);
          wheels.push(w.spinner);
        }
      }
    }
    // Lower body, hood, trunk, glass cabin, roof, pillars.
    kit.boxMesh(paint, 0, 0.66, 0, 1.82, 0.52, 4.32, bodyTilt);
    kit.boxMesh(paint, 0, 0.9, -1.48, 1.74, 0.16, 1.34, bodyTilt, -0.045);
    kit.boxMesh(paint, 0, 0.92, 1.62, 1.74, 0.15, 1.06, bodyTilt, 0.03);
    kit.boxMesh(glass, 0, 1.17, 0.12, 1.6, 0.45, 2.2, bodyTilt);
    kit.boxMesh(paint, 0, 1.42, 0.2, 1.5, 0.075, 1.62, bodyTilt);
    for (const side of [-1, 1]) {
      kit.boxMesh(paint, side * 0.72, 1.16, -0.72, 0.07, 0.5, 0.09, bodyTilt, -0.5);
      kit.boxMesh(paint, side * 0.72, 1.16, 0.98, 0.07, 0.5, 0.09, bodyTilt, 0.55);
      kit.boxMesh(paint, side * 0.78, 1.16, 0.14, 0.06, 0.48, 0.12, bodyTilt);
      kit.boxMesh(seatMat, side * 0.36, 0.94, 0.1, 0.48, 0.16, 0.55, bodyTilt);
      kit.boxMesh(paint, side * 0.95, 1.04, -0.62, 0.2, 0.11, 0.12, bodyTilt);
      kit.boxMesh(dark, side * 0.92, 0.5, 0, 0.05, 0.1, 2.3, bodyTilt);
    }
    kit.boxMesh(dark, 0, 0.9, -0.78, 1.44, 0.14, 0.36, bodyTilt);
    kit.boxMesh(dark, 0, 0.43, -2.14, 1.86, 0.25, 0.2, bodyTilt);
    kit.boxMesh(dark, 0, 0.43, 2.14, 1.86, 0.25, 0.2, bodyTilt);
    kit.boxMesh(dark, 0, 0.74, -2.15, 0.95, 0.16, 0.08, bodyTilt);
    kit.boxMesh(dark, 0, 0.7, 2.16, 0.6, 0.14, 0.05, bodyTilt);
    kit.boxMesh(chrome, 0, 0.7, -2.18, 1.86, 0.04, 0.04, bodyTilt);
    for (const side of [-1, 1]) {
      kit.boxMesh(headlampMat, side * 0.61, 0.76, -2.15, 0.4, 0.13, 0.07, bodyTilt);
      kit.boxMesh(brakeMat, side * 0.62, 0.82, 2.17, 0.46, 0.11, 0.05, bodyTilt);
    }
    addHeadlamp(bodyTilt, -0.6, 0.78, -2.12, -0.5, 0.1, -18, 72, 0.52);
    addHeadlamp(bodyTilt, 0.6, 0.78, -2.12, 0.5, 0.1, -18, 72, 0.52);
    // Steering wheel (left-hand drive).
    const column = new THREE.Group();
    column.position.set(-0.38, 1.05, -0.42);
    column.rotation.x = -0.36;
    bodyTilt.add(column);
    const wheelRim = new THREE.Mesh(kit.torus, seatMat);
    wheelRim.scale.set(0.15, 0.15, 0.15);
    wheelRim.rotation.z = 0;
    column.add(wheelRim);
    const wheelGrip = new THREE.Group();
    column.add(wheelGrip);
    const rim2 = new THREE.Mesh(kit.torus, seatMat);
    rim2.scale.set(0.15, 0.15, 0.15);
    wheelGrip.add(rim2);
    wheelRim.visible = false;
    kit.boxMesh(chrome, 0, 0, 0, 0.27, 0.028, 0.028, wheelGrip);
    kit.boxMesh(chrome, 0, 0, 0, 0.028, 0.27, 0.028, wheelGrip);
    kit.cylMesh(dark, 0, 0, 0.04, 0.04, 0.06, wheelGrip, Math.PI / 2, 0, 0);
    steering = wheelGrip;
  } else {
    wheelRadius = 0.4;
    for (const side of [-1, 1]) {
      for (const z of [-1.55, 1.55]) {
        if (z < 0) {
          const pivot = new THREE.Group();
          pivot.position.set(side * 1.0, wheelRadius, z);
          group.add(pivot);
          const w = addWheel(kit, rubber, chrome, dark, pivot, 0, 0, 0, wheelRadius, 0.28, 6);
          steerPivots.push(pivot);
          wheels.push(w.spinner);
        } else {
          const w = addWheel(kit, rubber, chrome, dark, group, side * 1.0, wheelRadius, z, wheelRadius, 0.28, 6);
          wheels.push(w.spinner);
        }
      }
    }
    // Chassis, cab, box body, hood.
    kit.boxMesh(dark, 0, 0.62, 0, 2.16, 0.34, 5.0, bodyTilt);
    kit.boxMesh(white, 0, 1.6, 0.62, 2.28, 1.82, 3.6, bodyTilt);
    kit.boxMesh(white, 0, 1.34, -1.56, 2.14, 1.28, 1.5, bodyTilt);
    kit.boxMesh(white, 0, 0.94, -2.34, 2.04, 0.5, 0.72, bodyTilt);
    kit.boxMesh(glass, 0, 1.68, -2.3, 1.9, 0.62, 0.07, bodyTilt, -0.2);
    for (const side of [-1, 1]) {
      kit.boxMesh(glass, side * 1.075, 1.68, -1.62, 0.05, 0.54, 0.78, bodyTilt);
      kit.boxMesh(redPaint, side * 1.145, 1.24, 0.62, 0.03, 0.3, 3.62, bodyTilt);
      kit.boxMesh(redPaint, side * 1.15, 1.72, 0.22, 0.025, 0.62, 0.17, bodyTilt);
      kit.boxMesh(redPaint, side * 1.15, 1.72, 0.62, 0.025, 0.17, 0.55, bodyTilt);
      kit.boxMesh(dark, side * 1.23, 1.66, -2.08, 0.2, 0.2, 0.1, bodyTilt);
      kit.boxMesh(dark, side * 1.08, 0.9, -0.35, 0.06, 0.1, 2.6, bodyTilt);
      kit.boxMesh(headlampMat, side * 0.74, 0.9, -2.69, 0.36, 0.2, 0.06, bodyTilt);
      kit.boxMesh(brakeMat, side * 0.86, 1.02, 2.43, 0.26, 0.34, 0.06, bodyTilt);
    }
    kit.boxMesh(dark, 0, 0.88, -2.71, 1.03, 0.18, 0.06, bodyTilt);
    kit.boxMesh(dark, 0, 0.46, -2.66, 2.22, 0.28, 0.22, bodyTilt);
    kit.boxMesh(dark, 0, 0.46, 2.48, 2.22, 0.26, 0.2, bodyTilt);
    kit.boxMesh(redPaint, 0, 1.36, 2.435, 0.2, 0.72, 0.03, bodyTilt);
    kit.boxMesh(redPaint, 0, 1.36, 2.435, 0.72, 0.2, 0.03, bodyTilt);
    kit.boxMesh(dark, 0, 1.05, 2.43, 0.05, 1.5, 0.03, bodyTilt);
    kit.boxMesh(glass, 0, 1.68, 2.42, 1.0, 0.5, 0.04, bodyTilt);
    // Roof light bar: red pair on the left, blue pair on the right.
    kit.boxMesh(dark, 0, 2.57, -1.02, 1.66, 0.1, 0.36, bodyTilt);
    const colors: Array<[number, number, number, number]> = [
      [-0.6, 3.4, 0.16, 0.08],
      [-0.24, 3.4, 0.16, 0.08],
      [0.24, 0.22, 0.62, 4.0],
      [0.6, 0.22, 0.62, 4.0],
    ];
    for (let i = 0; i < colors.length; i++) {
      const [px, r, g, b] = colors[i];
      const mat = kit.material(new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false })) as THREE.MeshBasicMaterial;
      kit.boxMesh(mat, px, 2.7, -1.02, 0.3, 0.18, 0.32, bodyTilt);
      beaconMats.push(mat);
    }
    for (const [px, c] of [[-0.6, 0xff2a1a], [0.6, 0x2a5cff]] as Array<[number, number]>) {
      const light = new THREE.PointLight(c, 0, 11, 1.8);
      light.position.set(px, 2.85, -1.0);
      bodyTilt.add(light);
      beaconLights.push(light);
    }
    addHeadlamp(bodyTilt, -0.72, 0.92, -2.68, -0.6, 0.1, -18, 74, 0.54);
    addHeadlamp(bodyTilt, 0.72, 0.92, -2.68, 0.6, 0.1, -18, 74, 0.54);
    const column = new THREE.Group();
    column.position.set(-0.42, 1.42, -1.48);
    column.rotation.x = -0.42;
    bodyTilt.add(column);
    const wheelGrip = new THREE.Group();
    column.add(wheelGrip);
    const rim = new THREE.Mesh(kit.torus, seatMat);
    rim.scale.set(0.19, 0.19, 0.19);
    wheelGrip.add(rim);
    kit.boxMesh(chrome, 0, 0, 0, 0.34, 0.03, 0.03, wheelGrip);
    kit.boxMesh(chrome, 0, 0, 0, 0.03, 0.34, 0.03, wheelGrip);
    steering = wheelGrip;
  }

  return {
    group,
    bodyTilt,
    wheels,
    steerPivots,
    steering,
    headlights,
    headlampMats: [headlampMat],
    brakeMats: [brakeMat],
    beaconMats,
    beaconLights,
    wheelRadius,
    dispose() {
      kit.box.dispose();
      kit.sphere.dispose();
      kit.cyl.dispose();
      kit.torus.dispose();
      for (const mat of kit.mats) mat.dispose();
      for (const light of headlights) light.dispose();
      for (const light of beaconLights) light.dispose();
    },
  };
}
