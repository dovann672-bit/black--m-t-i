import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { buildUthPropGeometries, type UthPropKind, type UthRect } from './UthProps';
import type { Engine } from './Engine';
import type { PBRTextureSet, SignTextures } from './TextureFactory';
import type { VehicleKind } from './VehicleModels';

export const MAP_HALF = 90;

export type ZoneId = 'oldquarter' | 'apartment' | 'market' | 'crossroads' | 'outpost' | 'outer';

export interface ZoneInfo {
  id: ZoneId;
  name: string;
  subtitle: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  danger: string;
  description: string;
  color: string;
}

export const ZONES: ZoneInfo[] = [
  {
    id: 'oldquarter',
    name: 'NGÕ PHỐ CỔ',
    subtitle: 'OLD QUARTER ALLEYS',
    minX: -90,
    maxX: -28,
    minZ: -84,
    maxZ: 18,
    danger: 'TRUNG BÌNH',
    description:
      'Mạng nhện dây điện, quán ăn đóng cửa và những con hẻm hẹp phản chiếu đèn vàng. Tiếng bước chân dội lại rất xa.',
    color: '#d8b25a',
  },
  {
    id: 'apartment',
    name: 'SÂN KHU TẬP THỂ',
    subtitle: 'SOVIET COURTYARD',
    minX: -28,
    maxX: 34,
    minZ: -86,
    maxZ: -14,
    danger: 'CAO',
    description:
      'Khối nhà vàng mốc, chuồng cọp sắt và hành lang tầng hai có thể đi lên bằng cầu thang bê tông. Địa hình cao rất có lợi.',
    color: '#e0c064',
  },
  {
    id: 'market',
    name: 'CHỢ ĐÊM BỎ HOANG',
    subtitle: 'ABANDONED WET MARKET',
    minX: -32,
    maxX: 36,
    minZ: -14,
    maxZ: 44,
    danger: 'TRUNG BÌNH',
    description:
      'Sạp tôn, bạt dứa xanh trắng và xe hủ tiếu bỏ lại. Nhiều vật phẩm tiếp tế nhưng tầm nhìn bị chia cắt.',
    color: '#c9a64a',
  },
  {
    id: 'crossroads',
    name: 'NGÃ TƯ CÁCH LY',
    subtitle: 'QUARANTINE CROSSROADS',
    minX: 36,
    maxX: 90,
    minZ: -26,
    maxZ: 58,
    danger: 'NGUY HIỂM',
    description:
      'Đại lộ ngập nước, chốt bao cát và xe quân y bỏ lại. Đèn báo động đỏ-vàng quét qua mặt nước đen.',
    color: '#c76b52',
  },
  {
    id: 'outpost',
    name: 'TRẠM QUÂN Y & TIẾP TẾ',
    subtitle: 'SAFE SUPPLY OUTPOST',
    minX: -44,
    maxX: 20,
    minZ: 44,
    maxZ: 90,
    danger: 'AN TOÀN',
    description:
      'Khu vực được bảo vệ bởi bao cát, lều quân y và đèn pha trắng lạnh. Trạm trang bị nằm ở trung tâm.',
    color: '#65bca0',
  },
  {
    id: 'outer',
    name: 'VÀNH ĐAI',
    subtitle: 'DISTRICT PERIMETER',
    minX: -130,
    maxX: 130,
    minZ: -130,
    maxZ: 130,
    danger: 'KHÔNG XÁC ĐỊNH',
    description: 'Vành đai cách ly.',
    color: '#6f7d88',
  },
];

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  tag: string;
}

export interface Platform {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
}

export interface Ramp {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y0: number;
  y1: number;
  axis: 'x' | 'z';
}

export interface Interactable {
  id: string;
  type: 'armory' | 'generator' | 'crate' | 'helipad' | 'vehicle';
  label: string;
  position: THREE.Vector3;
  radius: number;
  active: boolean;
  data: Record<string, string | number | boolean>;
  object?: THREE.Object3D;
  highlight?: THREE.Mesh;
  light?: THREE.PointLight;
  dynamic?: boolean;
}

export interface VehicleSpawn {
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
  color: number;
}

export interface CircleHit {
  hit: boolean;
  nx: number;
  nz: number;
  depth: number;
}

export interface MapRayHit {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
  tag: string;
}

export interface BuildingFootprint {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  kind: 'building' | 'stall' | 'vehicle' | 'cover';
}

export interface MinimapData {
  buildings: BuildingFootprint[];
  zones: ZoneInfo[];
  roads: BuildingFootprint[];
}

interface MapMaterials {
  asphalt: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  wallDark: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  tile: THREE.MeshStandardMaterial;
  shutter: THREE.MeshStandardMaterial;
  tarp: THREE.MeshStandardMaterial;
  tarpRed: THREE.MeshStandardMaterial;
  sandbag: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  crate: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  cage: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  tent: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  amber: THREE.MeshStandardMaterial;
  green: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  bulb: THREE.MeshBasicMaterial;
  greenBulb: THREE.MeshBasicMaterial;
  redBulb: THREE.MeshBasicMaterial;
  amberBulb: THREE.MeshBasicMaterial;
  warning: THREE.MeshStandardMaterial;
  silhouette: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  helipad: THREE.MeshBasicMaterial;
}

interface SignEntry {
  material: THREE.MeshStandardMaterial;
  base: number;
  phase: number;
  speed: number;
  light?: THREE.PointLight;
  lightBase: number;
}

interface LampEntry {
  light?: THREE.PointLight;
  bulb: THREE.MeshBasicMaterial;
  bulbBase: THREE.Color;
  cone: THREE.ShaderMaterial;
  coneBase: number;
  pool?: THREE.Mesh;
  phase: number;
  flicker: boolean;
}

interface WireEntry {
  geometry: THREE.BufferGeometry;
  base: Float32Array;
  phase: number;
  amplitude: number;
}

interface BeaconEntry {
  light: THREE.SpotLight;
  target: THREE.Object3D;
  dome: THREE.MeshBasicMaterial;
  origin: THREE.Vector3;
  angle: number;
  speed: number;
  phase: number;
}

interface UthMetaLight {
  kind: string;
  pos: [number, number, number];
  color: string;
  intensity: number;
  distance: number;
}

interface UthMeta {
  name: string;
  origin: [number, number, number];
  bounds_local: { min: [number, number, number]; max: [number, number, number] };
  palette_b: Record<string, [number, number, number, number]>;
  lights: UthMetaLight[];
  gates: Record<string, [number, number]>;
  lanes_x: number[];
}

interface UthPropPlacement {
  x: number;
  z: number;
  rot?: number;
  scale?: number;
}

const UTH_PROP_Y = 0.07;
const UTH_HALF_PI = Math.PI / 2;

// Local UTH campus coordinates (origin = meta.origin). Vehicles keep Gate 2,
// the forecourt axis, both lanes (|x| 8.2..12.5), the open yard and the pool
// corridor clear of every prop; colliders mirror these footprints.
const UTH_PROPS: Record<UthPropKind, UthPropPlacement[]> = {
  barrier: [
    // along the front wall, clear of Gates 1/2/3 and the vehicle lanes
    { x: -14.6, z: 0.78 },
    { x: -7.0, z: 0.78 },
    { x: 6.2, z: 0.78 },
    { x: 14.2, z: 0.78 },
    { x: 20.6, z: 0.78 },
    { x: 23.8, z: 0.78 },
    // forecourt, flanking the Hall A steps
    { x: -6.95, z: 11.65 },
    { x: 6.95, z: 11.65 },
    // around the flagpole
    { x: 19.9, z: 12.6, rot: 0.4 },
    { x: 23.3, z: 12.6, rot: -0.4 },
    { x: 21.6, z: 13.65 },
    // west flank of the helipad
    { x: 2.3, z: 27.3, rot: UTH_HALF_PI },
    { x: 2.3, z: 34.7, rot: UTH_HALF_PI },
    // equipment station / generator (kept west of the yard driving corridor)
    { x: -6.8, z: 38.35 },
    { x: -3.5, z: 38.35 },
    // south ends of the arcades
    { x: -13.9, z: 43.05 },
    { x: 13.9, z: 43.05 },
    // back stage by the Khu F stair ramp
    { x: -13.1, z: 44.2 },
    // pool guard rail along the south deck
    { x: 14.8, z: 53.35 },
    { x: 16.8, z: 53.35 },
    { x: 18.8, z: 53.35 },
    { x: 20.8, z: 53.35 },
    { x: 22.8, z: 53.35 },
  ],
  // Canteen: 6 tables in two rows leaving the counter lane (x~-5.4), the
  // central aisle (x~-2.1), the colonnade mouth and the Gate 4 doorway pocket
  // clear + 3 tables under the vaulted canopy + 1 on the open pool terrace.
  table: [
    { x: -3.8, z: 44.95 },
    { x: -0.4, z: 45.05 },
    { x: 2.55, z: 45.05 },
    { x: -3.8, z: 49.9 },
    { x: -0.4, z: 49.9 },
    { x: 2.55, z: 49.9 },
    { x: -5.2, z: 53.15 },
    { x: -2.2, z: 53.15 },
    { x: 1.0, z: 53.15 },
    { x: 4.8, z: 53.15 },
  ],
  planter: [
    { x: -13.2, z: 6.2 },
    { x: 13.2, z: 5.4 },
    { x: -7.4, z: 10.55 },
    { x: 7.4, z: 10.55 },
    { x: -14.15, z: 19.2 },
    { x: 14.15, z: 19.2 },
    { x: -14.15, z: 41.0 },
    { x: 14.15, z: 41.0 },
    { x: -11.0, z: 55.0 },
    { x: -5.6, z: 55.0 },
  ],
  lamp: [
    { x: -13.6, z: 10.6 },
    { x: 13.6, z: 10.6 },
    { x: -14.2, z: 20.6 },
    { x: 14.2, z: 20.6 },
    { x: -14.2, z: 39.2 },
    { x: 14.2, z: 39.2 },
    { x: 12.95, z: 43.9 },
    { x: 12.9, z: 53.4 },
  ],
  bench: [
    { x: -7.1, z: 8.0 },
    { x: 7.1, z: 8.0 },
    { x: 17.2, z: 9.6 },
    { x: -14.45, z: 25.2, rot: UTH_HALF_PI },
    { x: 14.45, z: 25.2, rot: UTH_HALF_PI },
    { x: -14.45, z: 31.0, rot: UTH_HALF_PI },
    { x: 14.45, z: 31.0, rot: UTH_HALF_PI },
    { x: -14.45, z: 37.0, rot: UTH_HALF_PI },
    { x: 14.45, z: 37.0, rot: UTH_HALF_PI },
    { x: 13.9, z: 44.6 },
    { x: 16.8, z: 54.2 },
    { x: 21.2, z: 54.2 },
  ],
  bike: [
    // row of 10 parked bikes in the main painted bay (x -11.5..-3.5, z 40..42.2)
    { x: -10.65, z: 41.1 },
    { x: -9.95, z: 41.08 },
    { x: -9.25, z: 41.12 },
    { x: -8.55, z: 41.09 },
    { x: -7.85, z: 41.11 },
    { x: -7.15, z: 41.08 },
    { x: -6.45, z: 41.12 },
    { x: -5.75, z: 41.1 },
    { x: -5.05, z: 41.08 },
    { x: -4.35, z: 41.11 },
    // 4 bikes nose-in along the west bay (x -12.15..-10.35, z 32.6..36.2)
    { x: -11.25, z: 32.95, rot: UTH_HALF_PI, scale: 0.88 },
    { x: -11.25, z: 33.85, rot: UTH_HALF_PI, scale: 0.88 },
    { x: -11.25, z: 34.75, rot: UTH_HALF_PI, scale: 0.88 },
    { x: -11.25, z: 35.65, rot: UTH_HALF_PI, scale: 0.88 },
  ],
};

/** [halfX, halfZ, height] of each prop's footprint at scale 1. */
const UTH_PROP_HALF: Record<UthPropKind, [number, number, number]> = {
  barrier: [0.98, 0.34, 1.05],
  table: [0.92, 0.8, 0.84],
  planter: [0.53, 0.53, 1.3],
  lamp: [0.26, 0.26, 5.0],
  bench: [0.88, 0.26, 0.57],
  bike: [0.37, 0.87, 1.32],
};

type Face = 'north' | 'south' | 'east' | 'west';

const LAMP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const LAMP_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float facing = abs(dot(normalize(vNormalW), viewDir));
    // Soft Fresnel roll-off removes hard cylinder silhouettes from any viewing angle.
    float fresnel = pow(smoothstep(0.0, 0.95, facing), 1.85);
    // Brightest near the fixture head, fading smoothly toward the wet road.
    float vertical = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
    float mist = 0.88 + 0.12 * sin(uTime * 1.8 + vUv.y * 12.0 + vWorldPos.x * 0.45 + vWorldPos.z * 0.35);
    float flicker = 0.94 + 0.06 * sin(uTime * 6.5 + vUv.y * 3.5);
    // Subtle hot core near the bulb softens into the colored cone tint below.
    vec3 tint = mix(uColor, vec3(1.0, 0.88, 0.68), smoothstep(0.62, 1.0, vUv.y) * 0.42);
    float alpha = fresnel * vertical * uIntensity * mist * flicker;
    gl_FragColor = vec4(tint, alpha);
  }
`;

/**
 * Builds the complete 180m x 180m quarantined district. Every visible prop,
 * sign, cable and puddle is procedural. The same data powers collision, the
 * minimap and the tactical map, so the world and UI never disagree.
 */
export class OpenMapBuilder {
  readonly root = new THREE.Group();
  readonly colliders: BoxCollider[] = [];
  readonly interactables: Interactable[] = [];
  readonly vehicleSpawns: VehicleSpawn[] = [];
  readonly zones = ZONES;
  readonly playerStart = new THREE.Vector3(0, 0, 76);
  readonly bossSpawn = new THREE.Vector3(62, 0, 18);
  readonly helipadPosition = new THREE.Vector3(12, 0, -44);

  private readonly engine: Engine;
  private readonly tex: Engine['textures'];
  private readonly mats: MapMaterials;
  private readonly hash = new Map<string, BoxCollider[]>();
  private readonly platforms: Platform[] = [];
  private readonly ramps: Ramp[] = [];
  private readonly raycastExtras: BoxCollider[] = [];
  private readonly buildings: BuildingFootprint[] = [];
  private readonly roads: BuildingFootprint[] = [];
  private readonly signs: SignEntry[] = [];
  private readonly lamps: LampEntry[] = [];
  private readonly wires: WireEntry[] = [];
  private readonly beacons: BeaconEntry[] = [];
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly asphaltTime: { value: number };
  /** Meshes allowed to receive screen-space reflections (wet asphalt road + puddles). */
  readonly reflectiveMeshes: THREE.Mesh[] = [];
  private readonly puddleAreas: Array<{ x: number; z: number; rx: number; rz: number }> = [];
  private readonly coverRegions: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  private readonly spawnPoints: Record<ZoneId, THREE.Vector3[]> = {
    oldquarter: [],
    apartment: [],
    market: [],
    crossroads: [],
    outpost: [],
    outer: [],
  };
  private readonly patrolRoutes: Record<ZoneId, THREE.Vector3[]> = {
    oldquarter: [],
    apartment: [],
    market: [],
    crossroads: [],
    outpost: [],
    outer: [],
  };
  private readonly windowMatrices: THREE.Matrix4[] = [];
  private readonly windowFrameMatrices: THREE.Matrix4[] = [];
  private readonly cageMatrices: THREE.Matrix4[] = [];
  private readonly acMatrices: THREE.Matrix4[] = [];
  private readonly laundryMatrices: THREE.Matrix4[] = [];
  private readonly laundryColors: THREE.Color[] = [];
  private readonly stoolMatrices: THREE.Matrix4[] = [];
  private readonly stoolColors: THREE.Color[] = [];
  private readonly crateMatrices: THREE.Matrix4[] = [];
  private readonly sandbagMatrices: THREE.Matrix4[] = [];
  private readonly unitBox = new THREE.BoxGeometry(1, 1, 1);
  private readonly unitPlane = new THREE.PlaneGeometry(1, 1);
  private readonly unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
  private readonly unitSphere = new THREE.SphereGeometry(1, 12, 8);
  private readonly wheelGeometry = new THREE.TorusGeometry(0.3, 0.075, 8, 20);
  private readonly glowTexture: THREE.Texture;
  private readonly signFrameMaterial: THREE.MeshStandardMaterial;
  private readonly wireMaterial: THREE.LineBasicMaterial;
  private readonly bulbGeometry = new THREE.SphereGeometry(0.16, 10, 8);
  private readonly supplyBeaconMaterial: THREE.MeshBasicMaterial;
  private uthGroup: THREE.Group | null = null;
  private readonly uthTextures = new Set<THREE.Texture>();
  private readonly uthLights: THREE.PointLight[] = [];
  private disposed = false;

  constructor(engine: Engine) {
    this.engine = engine;
    this.tex = engine.textures;
    this.root.name = 'OPEN_DISTRICT';
    this.engine.scene.add(this.root);
    this.asphaltTime = { value: 0 };
    this.glowTexture = this.tex.createGlow();
    this.signFrameMaterial = new THREE.MeshStandardMaterial({ color: 0x161b1d, metalness: 0.55, roughness: 0.55 });
    this.wireMaterial = new THREE.LineBasicMaterial({ color: 0x07090b, transparent: true, opacity: 0.9 });
    this.supplyBeaconMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.4, 0.65), toneMapped: false });
    this.mats = this.createMaterials();
    this.buildGround();
    this.buildOldQuarter();
    this.buildApartment();
    this.buildMarket();
    this.buildCrossroads();
    this.buildOutpost();
    this.buildHelipad();
    this.buildOuterSilhouettes();
    this.buildBoundary();
    this.finalizeInstances();
    this.populateSpawnData();
    void this.buildUthCampus();
  }

  private createMaterials(): MapMaterials {
    const asphaltSet = this.tex.createAsphalt();
    const wallSet = this.tex.createYellowWall();
    const roofSet = this.tex.createCorrugatedIron();
    const tileSet = this.tex.createTiles();
    const shutterSet = this.tex.createShutter();
    const tarpSet = this.tex.createTarp();
    const sandbagSet = this.tex.createSandbag();
    const concreteSet = this.tex.createConcrete();
    const woodSet = this.tex.createWoodCrate();
    const metalSet = this.tex.createBrushedMetal();

    // Wet road: MeshPhysicalMaterial with a clearcoat sheen (UE5 cinematic wet-look).
    const asphalt = new THREE.MeshPhysicalMaterial({
      map: asphaltSet.map,
      normalMap: asphaltSet.normalMap,
      roughnessMap: asphaltSet.roughnessMap,
      metalness: 0.08,
      roughness: 1,
      envMapIntensity: 1.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const puddleMask = asphaltSet.puddleMask;
    if (puddleMask) {
      const uniforms = {
        uTime: this.asphaltTime,
        uPuddleMask: { value: puddleMask },
      };
      asphalt.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uniforms.uTime;
        shader.uniforms.uPuddleMask = uniforms.uPuddleMask;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          /* glsl */ `#include <common>
          uniform float uTime;
          uniform sampler2D uPuddleMask;
          float rainHash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }`,
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `#include <normal_fragment_maps>
          {
            float puddle = texture2D(uPuddleMask, vMapUv).r;
            vec2 ruv = vMapUv * 170.0;
            vec2 cell = floor(ruv);
            vec2 f = fract(ruv) - 0.5;
            float rnd = rainHash(cell);
            float phase = fract(uTime * 0.62 + rnd * 7.0);
            vec2 center = (vec2(fract(rnd * 13.7), fract(rnd * 5.3)) - 0.5) * 0.55;
            vec2 delta = f - center;
            float dist = length(delta);
            float ring = smoothstep(0.065, 0.0, abs(dist - phase * 0.46)) * (1.0 - phase) * puddle;
            // Map the ripple direction from the ground tangent plane (world X/Z) into view
            // space, then perturb the view-space normal so puddles shimmer correctly at any yaw.
            vec2 waveDir = normalize(delta + 0.0001) * ring * 0.55;
            vec3 waveWorld = vec3(waveDir.x, 0.0, waveDir.y);
            vec3 waveView = (viewMatrix * vec4(waveWorld, 0.0)).xyz;
            normal = normalize(normal + waveView);
            totalEmissiveRadiance += vec3(0.022, 0.035, 0.05) * ring;
          }`,
        );
      };
      asphalt.customProgramCacheKey = () => 'black-rain-wet-asphalt';
    }

    const wall = new THREE.MeshStandardMaterial({
      map: wallSet.map,
      normalMap: wallSet.normalMap,
      roughnessMap: wallSet.roughnessMap,
      roughness: 1,
      metalness: 0.02,
      envMapIntensity: 0.55,
    });
    const wallDark = wall.clone();
    wallDark.color = new THREE.Color(0x6d6f68);

    const roof = new THREE.MeshPhysicalMaterial({
      map: roofSet.map,
      normalMap: roofSet.normalMap,
      roughnessMap: roofSet.roughnessMap,
      roughness: 0.75,
      metalness: 0.65,
      envMapIntensity: 1.25,
      // Wet clearcoat (UE5 cinematic wet-look) on roofs.
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const tile = new THREE.MeshStandardMaterial({
      map: tileSet.map,
      normalMap: tileSet.normalMap,
      roughnessMap: tileSet.roughnessMap,
      roughness: 0.85,
      metalness: 0.05,
      envMapIntensity: 0.9,
    });
    const shutter = new THREE.MeshStandardMaterial({
      map: shutterSet.map,
      normalMap: shutterSet.normalMap,
      roughnessMap: shutterSet.roughnessMap,
      roughness: 0.75,
      metalness: 0.6,
      envMapIntensity: 1.1,
    });
    const tarp = new THREE.MeshStandardMaterial({
      map: tarpSet.map,
      normalMap: tarpSet.normalMap,
      roughnessMap: tarpSet.roughnessMap,
      roughness: 0.65,
      metalness: 0.02,
      side: THREE.DoubleSide,
      envMapIntensity: 0.7,
    });
    const tarpRed = tarp.clone();
    tarpRed.color = new THREE.Color(0xb68b7f);
    const sandbag = new THREE.MeshStandardMaterial({
      map: sandbagSet.map,
      normalMap: sandbagSet.normalMap,
      roughnessMap: sandbagSet.roughnessMap,
      roughness: 1,
      metalness: 0,
    });
    const concrete = new THREE.MeshStandardMaterial({
      map: concreteSet.map,
      normalMap: concreteSet.normalMap,
      roughnessMap: concreteSet.roughnessMap,
      roughness: 0.92,
      metalness: 0.03,
      envMapIntensity: 0.65,
    });
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a452f, roughness: 0.88, metalness: 0 });
    const crate = new THREE.MeshStandardMaterial({
      map: woodSet.map,
      normalMap: woodSet.normalMap,
      roughnessMap: woodSet.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
    });
    const metal = new THREE.MeshStandardMaterial({
      map: metalSet.map,
      normalMap: metalSet.normalMap,
      roughnessMap: metalSet.roughnessMap,
      metalness: 0.82,
      roughness: 0.42,
      envMapIntensity: 1.35,
    });
    const cage = new THREE.MeshStandardMaterial({ color: 0x26312c, metalness: 0.55, roughness: 0.7 });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x071016,
      metalness: 0.25,
      roughness: 0.08,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 1.5,
    });
    const tent = new THREE.MeshStandardMaterial({ color: 0x4c5440, roughness: 0.94, metalness: 0, side: THREE.DoubleSide });
    const white = new THREE.MeshStandardMaterial({ color: 0xc6c9bd, roughness: 0.8, metalness: 0.05 });
    const red = new THREE.MeshStandardMaterial({ color: 0x6d1e1e, roughness: 0.7, metalness: 0.08 });
    const amber = new THREE.MeshStandardMaterial({ color: 0xa76a21, roughness: 0.55, metalness: 0.3 });
    const green = new THREE.MeshStandardMaterial({ color: 0x2f5a43, roughness: 0.8, metalness: 0.1 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x151a1d, roughness: 0.62, metalness: 0.45 });
    const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.4, 0.85), toneMapped: false });
    const greenBulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 4.0, 1.4), toneMapped: false });
    const redBulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 0.18, 0.12), toneMapped: false });
    const amberBulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 1.35, 0.15), toneMapped: false });
    const warning = new THREE.MeshStandardMaterial({ map: this.tex.createWarningStripes(), roughness: 0.75, metalness: 0.2 });
    const silhouette = new THREE.MeshStandardMaterial({ color: 0x0d1319, roughness: 1, metalness: 0 });
    const glow = new THREE.MeshBasicMaterial({
      map: this.glowTexture,
      color: 0xffb05a,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const helipad = new THREE.MeshBasicMaterial({ map: this.tex.createHelipad(), transparent: false });

    return {
      asphalt,
      wall,
      wallDark,
      roof,
      tile,
      shutter,
      tarp,
      tarpRed,
      sandbag,
      concrete,
      wood,
      crate,
      metal,
      cage,
      glass,
      tent,
      white,
      red,
      amber,
      green,
      dark,
      bulb,
      greenBulb,
      redBulb,
      amberBulb,
      warning,
      silhouette,
      glow,
      helipad,
    };
  }

  // ---------------------------------------------------------------------------
  // Geometry helpers
  // ---------------------------------------------------------------------------

  private box(
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    cast = true,
    receive = true,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.unitBox, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    this.root.add(mesh);
    return mesh;
  }

  private plane(
    w: number,
    h: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotX = 0,
    rotY = 0,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.unitPlane, material);
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rotX, rotY, 0);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    return mesh;
  }

  private cylinder(
    radius: number,
    height: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotX = 0,
    rotZ = 0,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.unitCylinder, material);
    mesh.scale.set(radius, height, radius);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotX;
    mesh.rotation.z = rotZ;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.root.add(mesh);
    return mesh;
  }

  private sphere(radius: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
    const mesh = new THREE.Mesh(this.unitSphere, material);
    mesh.scale.setScalar(radius);
    mesh.position.set(x, y, z);
    this.root.add(mesh);
    return mesh;
  }

  private tiledPlane(
    w: number,
    d: number,
    material: THREE.Material,
    x: number,
    z: number,
    tileSize: number,
    textureRepeat: number,
    y = 0.04,
  ): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(w, d);
    const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (uv.getX(i) * w) / (tileSize * textureRepeat), (uv.getY(i) * d) / (tileSize * textureRepeat));
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.ownedGeometries.push(geometry);
    return mesh;
  }

  private registerHash(collider: BoxCollider): void {
    const x0 = Math.floor(collider.minX / 8);
    const z0 = Math.floor(collider.minZ / 8);
    const x1 = Math.floor(collider.maxX / 8);
    const z1 = Math.floor(collider.maxZ / 8);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const key = `${x},${z}`;
        let bucket = this.hash.get(key);
        if (!bucket) {
          bucket = [];
          this.hash.set(key, bucket);
        }
        if (!bucket.includes(collider)) bucket.push(collider);
      }
    }
  }

  private unregisterHash(collider: BoxCollider): void {
    const x0 = Math.floor(collider.minX / 8);
    const z0 = Math.floor(collider.minZ / 8);
    const x1 = Math.floor(collider.maxX / 8);
    const z1 = Math.floor(collider.maxZ / 8);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const key = `${x},${z}`;
        const bucket = this.hash.get(key);
        if (!bucket) continue;
        const index = bucket.indexOf(collider);
        if (index >= 0) bucket.splice(index, 1);
        if (bucket.length === 0) this.hash.delete(key);
      }
    }
  }

  private addCollider(
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
    minY: number,
    maxY: number,
    tag: string,
  ): BoxCollider {
    const collider: BoxCollider = { minX, minZ, maxX, maxZ, minY, maxY, tag };
    this.colliders.push(collider);
    this.registerHash(collider);
    return collider;
  }

  /** Registers a collider whose AABB will be moved every frame by moving vehicles. */
  createDynamicCollider(tag: string): BoxCollider {
    const collider: BoxCollider = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, minY: 0, maxY: 1.4, tag };
    this.colliders.push(collider);
    return collider;
  }

  updateDynamicCollider(collider: BoxCollider, minX: number, minZ: number, maxX: number, maxZ: number, minY: number, maxY: number): void {
    if (
      collider.minX === minX &&
      collider.maxX === maxX &&
      collider.minZ === minZ &&
      collider.maxZ === maxZ &&
      collider.minY === minY &&
      collider.maxY === maxY
    ) {
      return;
    }
    this.unregisterHash(collider);
    collider.minX = minX;
    collider.maxX = maxX;
    collider.minZ = minZ;
    collider.maxZ = maxZ;
    collider.minY = minY;
    collider.maxY = maxY;
    this.registerHash(collider);
  }

  removeDynamicCollider(collider: BoxCollider): void {
    this.unregisterHash(collider);
    const index = this.colliders.indexOf(collider);
    if (index >= 0) this.colliders.splice(index, 1);
  }

  addInteractable(item: Interactable): void {
    this.interactables.push(item);
  }

  private addPlatform(minX: number, minZ: number, maxX: number, maxZ: number, y: number): void {
    this.platforms.push({ minX, maxX, minZ, maxZ, y });
    this.raycastExtras.push({ minX, maxX, minZ, maxZ, minY: y - 0.14, maxY: y, tag: 'platform' });
  }

  private addRamp(minX: number, minZ: number, maxX: number, maxZ: number, y0: number, y1: number, axis: 'x' | 'z'): void {
    this.ramps.push({ minX, maxX, minZ, maxZ, y0, y1, axis });
  }

  private addBuildingFootprint(x0: number, z0: number, x1: number, z1: number, kind: BuildingFootprint['kind'] = 'building'): void {
    this.buildings.push({ x0, z0, x1, z1, kind });
  }

  private addRoad(x0: number, z0: number, x1: number, z1: number): void {
    this.roads.push({ x0, z0, x1, z1, kind: 'cover' });
  }

  private faceNormal(face: Face): THREE.Vector3 {
    if (face === 'north') return new THREE.Vector3(0, 0, -1);
    if (face === 'south') return new THREE.Vector3(0, 0, 1);
    if (face === 'east') return new THREE.Vector3(1, 0, 0);
    return new THREE.Vector3(-1, 0, 0);
  }

  private faceRotY(face: Face): number {
    if (face === 'north') return Math.PI;
    if (face === 'east') return Math.PI / 2;
    if (face === 'west') return -Math.PI / 2;
    return 0;
  }

  private addCover(minX: number, minZ: number, maxX: number, maxZ: number): void {
    this.coverRegions.push({ minX, maxX, minZ, maxZ });
  }

  private addPuddle(x: number, z: number, rx: number, rz: number): void {
    this.puddleAreas.push({ x, z, rx, rz });
    const geometry = new THREE.CircleGeometry(1, 36);
    const material = new THREE.MeshStandardMaterial({
      color: 0x050b13,
      roughness: 0.05,
      metalness: 0.2,
      envMapIntensity: 1.75,
      transparent: true,
      opacity: 0.88,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(rx, rz, 1);
    mesh.position.set(x, 0.018, z);
    mesh.receiveShadow = false;
    this.root.add(mesh);
    this.ownedGeometries.push(geometry);
    this.reflectiveMeshes.push(mesh);
  }

  private addSign(
    text: string,
    x: number,
    y: number,
    z: number,
    rotY: number,
    w: number,
    h: number,
    style: 'neon' | 'lightbox' | 'stencil' | 'military',
    options: { background?: string; foreground?: string; glow?: string; subtext?: string } = {},
    addLight = false,
    lightColor = 0xffaa44,
  ): SignEntry {
    const sign: SignTextures = this.tex.createSign(text, {
      style,
      background: options.background,
      foreground: options.foreground,
      glow: options.glow,
      subtext: options.subtext,
    });
    const base = style === 'neon' ? 3.1 : style === 'lightbox' ? 1.85 : 1.15;
    const material = new THREE.MeshStandardMaterial({
      map: sign.map,
      emissiveMap: sign.emissiveMap,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: base,
      roughness: 0.55,
      metalness: 0.05,
      envMapIntensity: 0.5,
    });
    const nx = Math.sin(rotY);
    const nz = Math.cos(rotY);
    this.box(w + 0.22, h + 0.22, 0.14, this.signFrameMaterial, x, y, z, rotY, false, false);
    const mesh = new THREE.Mesh(this.unitPlane, material);
    mesh.scale.set(w, h, 1);
    mesh.position.set(x + nx * 0.09, y, z + nz * 0.09);
    mesh.rotation.y = rotY;
    this.root.add(mesh);
    let light: THREE.PointLight | undefined;
    if (addLight) {
      light = new THREE.PointLight(lightColor, 9, 9, 2);
      light.position.set(x + nx * 1.15, y - 0.35, z + nz * 1.15);
      this.root.add(light);
    }
    const entry: SignEntry = {
      material,
      base,
      phase: Math.random() * Math.PI * 2,
      speed: style === 'neon' ? 2.2 : 0.7,
      light,
      lightBase: light?.intensity ?? 0,
    };
    this.signs.push(entry);
    return entry;
  }

  private addStorefront(
    x: number,
    z: number,
    rotY: number,
    width: number,
    signText: string,
    style: 'neon' | 'lightbox' | 'stencil' = 'lightbox',
    addWarmLight = false,
  ): void {
    const nx = Math.sin(rotY);
    const nz = Math.cos(rotY);
    const ux = Math.cos(rotY);
    const uz = -Math.sin(rotY);
    this.box(width, 2.7, 0.1, this.mats.shutter, x + nx * 0.07, 1.4, z + nz * 0.07, rotY);
    for (const side of [-1, 1]) {
      const px = x + ux * side * (width / 2 + 0.12);
      const pz = z + uz * side * (width / 2 + 0.12);
      this.box(0.16, 2.9, 0.18, this.signFrameMaterial, px, 1.45, pz, rotY);
    }
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.root.add(group);
    const awning = new THREE.Mesh(this.unitBox, this.mats.tarp);
    awning.scale.set(width + 0.5, 0.08, 1.75);
    awning.position.set(0, 3.05, 0.82);
    awning.rotation.x = -0.16;
    awning.castShadow = true;
    awning.receiveShadow = true;
    group.add(awning);
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(this.unitCylinder, this.mats.dark);
      pole.scale.set(0.045, 2.9, 0.045);
      pole.position.set(side * (width / 2 + 0.1), 1.45, 1.58);
      pole.castShadow = true;
      group.add(pole);
    }
    this.addSign(
      signText,
      x + nx * 0.12,
      3.72,
      z + nz * 0.12,
      rotY,
      width * 0.92,
      1.02,
      style,
      style === 'neon'
        ? { background: '#080b0e', foreground: '#ffd0a0', glow: '#ff7b3d' }
        : { background: '#e6dcc5', foreground: '#8d1e18' },
      addWarmLight,
      0xffb066,
    );
    if (addWarmLight) {
      const light = new THREE.PointLight(0xffa860, 7, 7, 2);
      light.position.set(x + nx * 1.0, 2.35, z + nz * 1.0);
      this.root.add(light);
    }
    this.addCover(
      Math.min(x, x + nx * 1.8) - Math.abs(ux) * width * 0.6,
      Math.min(z, z + nz * 1.8) - Math.abs(uz) * width * 0.6,
      Math.max(x, x + nx * 1.8) + Math.abs(ux) * width * 0.6,
      Math.max(z, z + nz * 1.8) + Math.abs(uz) * width * 0.6,
    );
    for (let i = 0; i < 3; i++) {
      this.addStool(
        x + nx * (1.0 + i * 0.45) + ux * (i % 2 === 0 ? -0.75 : 0.55),
        z + nz * (1.0 + i * 0.45) + uz * (i % 2 === 0 ? -0.75 : 0.55),
        i % 2 === 0 ? 0xb92f2c : 0x2a4f9a,
        rotY + i * 0.7,
      );
    }
  }

  private addStreetLamp(x: number, z: number, rotY: number, withLight: boolean, flicker: boolean): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.root.add(group);
    const pole = new THREE.Mesh(this.unitCylinder, this.mats.concrete);
    pole.scale.set(0.13, 6.5, 0.13);
    pole.position.y = 3.25;
    pole.castShadow = true;
    group.add(pole);
    const arm = new THREE.Mesh(this.unitBox, this.mats.dark);
    arm.scale.set(0.08, 0.08, 1.55);
    arm.position.set(0, 6.35, 0.72);
    arm.castShadow = true;
    group.add(arm);
    const head = new THREE.Mesh(this.unitBox, this.mats.dark);
    head.scale.set(0.42, 0.18, 0.6);
    head.position.set(0, 6.25, 1.42);
    group.add(head);
    const bulbMaterial = this.mats.bulb.clone();
    const bulb = new THREE.Mesh(this.bulbGeometry, bulbMaterial);
    bulb.position.set(0, 6.13, 1.42);
    group.add(bulb);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xffb05a,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    sprite.position.set(0, 6.13, 1.42);
    sprite.scale.set(2.4, 2.4, 1);
    group.add(sprite);
    group.updateWorldMatrix(true, false);
    const headWorld = group.localToWorld(new THREE.Vector3(0, 6.1, 1.42));
    let light: THREE.PointLight | undefined;
    if (withLight) {
      light = new THREE.PointLight(0xffa84a, 42, 24, 2);
      light.position.copy(headWorld);
      this.root.add(light);
    }
    const cone = this.createLightCone(0xffa84a, 0.22, 6.4, 2.9);
    cone.mesh.position.set(headWorld.x, headWorld.y - 3.2, headWorld.z);
    this.root.add(cone.mesh);
    const poolMaterial = new THREE.MeshBasicMaterial({
      map: this.glowTexture,
      color: 0xff9b42,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const pool = new THREE.Mesh(this.unitPlane, poolMaterial);
    pool.scale.set(8.5, 8.5, 1);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(headWorld.x, 0.035, headWorld.z);
    this.root.add(pool);
    this.addCollider(x - 0.24, z - 0.24, x + 0.24, z + 0.24, 0, 6.5, 'lamp');
    this.lamps.push({
      light,
      bulb: bulbMaterial,
      bulbBase: new THREE.Color(4.5, 2.4, 0.85),
      cone: cone.material,
      coneBase: 0.22,
      pool,
      phase: Math.random() * Math.PI * 2,
      flicker,
    });
  }

  private createLightCone(
    color: number,
    intensity: number,
    height: number,
    radius: number,
  ): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
    const geometry = new THREE.CylinderGeometry(0.08, radius, height, 24, 1, true);
    this.ownedGeometries.push(geometry);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uIntensity: { value: intensity },
        uTime: { value: 0 },
      },
      vertexShader: LAMP_VERTEX,
      fragmentShader: LAMP_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geometry, material);
    return { mesh, material };
  }

  private addPole(x: number, z: number, height = 8.6): void {
    this.cylinder(0.14, height, this.mats.concrete, x, height / 2, z);
    this.box(1.55, 0.12, 0.12, this.mats.dark, x, height - 0.75, z);
    this.box(1.15, 0.1, 0.1, this.mats.dark, x, height - 1.2, z);
    for (const side of [-1, 1]) {
      this.cylinder(0.05, 0.18, this.mats.white, x + side * 0.62, height - 0.6, z);
    }
    this.box(0.35, 0.55, 0.28, this.mats.dark, x + 0.18, height - 2.1, z + 0.05);
    this.addCollider(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, height, 'utility-pole');
  }

  private addWire(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    sag: number,
    phase: number,
  ): void {
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz) || 1;
    const px = -dz / length;
    const pz = dx / length;
    for (const offset of [-0.075, 0, 0.075]) {
      const points = 14;
      const array = new Float32Array(points * 3);
      const base = new Float32Array(points * 3);
      for (let i = 0; i < points; i++) {
        const t = i / (points - 1);
        const x = ax + dx * t + px * offset;
        const z = az + dz * t + pz * offset;
        const y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
        array[i * 3] = x;
        array[i * 3 + 1] = y;
        array[i * 3 + 2] = z;
        base[i * 3] = x;
        base[i * 3 + 1] = y;
        base[i * 3 + 2] = z;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(array, 3));
      const line = new THREE.Line(geometry, this.wireMaterial);
      line.frustumCulled = false;
      this.root.add(line);
      this.ownedGeometries.push(geometry);
      this.wires.push({ geometry, base, phase: phase + offset * 20, amplitude: 0.035 });
    }
  }

  private matrixAt(x: number, y: number, z: number, rotY: number, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
    const position = new THREE.Vector3(x, y, z);
    const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0));
    const scale = new THREE.Vector3(sx, sy, sz);
    return new THREE.Matrix4().compose(position, quaternion, scale);
  }

  private addWindow(x: number, y: number, z: number, rotY: number, cage: boolean, ac: boolean): void {
    const nx = Math.sin(rotY);
    const nz = Math.cos(rotY);
    const ux = Math.cos(rotY);
    const uz = -Math.sin(rotY);
    this.windowMatrices.push(this.matrixAt(x + nx * 0.055, y, z + nz * 0.055, rotY, 0.88, 1.1, 1));
    this.windowFrameMatrices.push(this.matrixAt(x + nx * 0.04, y, z + nz * 0.04, rotY));
    if (cage) {
      this.cageMatrices.push(this.matrixAt(x + nx * 0.14, y, z + nz * 0.14, rotY, 1.02, 1.02, 1));
    }
    if (ac) {
      this.acMatrices.push(
        this.matrixAt(x + nx * 0.28 + ux * 0.72, y - 0.92, z + nz * 0.28 + uz * 0.72, rotY),
      );
    }
  }

  private addLaundry(x: number, y: number, z: number, rotY: number, w: number, h: number, color: number): void {
    this.laundryMatrices.push(this.matrixAt(x, y, z, rotY, w, h, 1));
    this.laundryColors.push(new THREE.Color(color));
  }

  private addStool(x: number, z: number, color: number, rotY: number, stackY = 0): void {
    this.stoolMatrices.push(this.matrixAt(x, stackY, z, rotY));
    this.stoolColors.push(new THREE.Color(color));
  }

  private addCrateInstance(x: number, y: number, z: number, rotY: number, scale: number, solid = false): void {
    this.crateMatrices.push(this.matrixAt(x, y, z, rotY, scale, scale, scale));
    if (solid) {
      const half = scale * 0.5;
      this.addCollider(x - half, z - half, x + half, z + half, y - half, y + half, 'crate');
    }
  }

  private addSandbag(x: number, y: number, z: number, rotY: number): void {
    this.sandbagMatrices.push(this.matrixAt(x, y, z, rotY, 0.38, 0.17, 0.28));
  }

  private merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!merged) throw new Error('Unable to merge procedural map geometry.');
    this.ownedGeometries.push(merged);
    return merged;
  }

  private makeWindowFrameGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(new THREE.BoxGeometry(1.1, 0.07, 0.08).translate(0, 0.68, 0));
    parts.push(new THREE.BoxGeometry(1.1, 0.07, 0.08).translate(0, -0.68, 0));
    parts.push(new THREE.BoxGeometry(0.07, 1.42, 0.08).translate(-0.53, 0, 0));
    parts.push(new THREE.BoxGeometry(0.07, 1.42, 0.08).translate(0.53, 0, 0));
    parts.push(new THREE.BoxGeometry(0.98, 0.045, 0.06).translate(0, 0, 0.02));
    parts.push(new THREE.BoxGeometry(0.045, 1.3, 0.06).translate(0, 0, 0.02));
    return this.merge(parts);
  }

  private makeCageGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const x = -0.54 + i * 0.154;
      parts.push(new THREE.BoxGeometry(0.026, 1.55, 0.026).translate(x, 0, 0.16));
    }
    for (let i = 0; i < 4; i++) {
      const y = -0.6 + i * 0.4;
      parts.push(new THREE.BoxGeometry(1.14, 0.026, 0.026).translate(0, y, 0.16));
    }
    parts.push(new THREE.BoxGeometry(1.14, 0.04, 0.04).translate(0, 0.76, 0.16));
    parts.push(new THREE.BoxGeometry(1.14, 0.04, 0.04).translate(0, -0.76, 0.16));
    return this.merge(parts);
  }

  private makeAcGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(new THREE.BoxGeometry(0.72, 0.48, 0.28).translate(0, 0, 0));
    parts.push(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 12).rotateX(Math.PI / 2).translate(0, 0, 0.16));
    parts.push(new THREE.BoxGeometry(0.76, 0.04, 0.32).translate(0, 0.25, 0));
    return this.merge(parts);
  }

  private makeStoolGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(new THREE.BoxGeometry(0.38, 0.055, 0.38).translate(0, 0.43, 0));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.push(new THREE.BoxGeometry(0.05, 0.42, 0.05).translate(sx * 0.145, 0.21, sz * 0.145));
      }
    }
    parts.push(new THREE.BoxGeometry(0.32, 0.04, 0.04).translate(0, 0.18, 0.145));
    parts.push(new THREE.BoxGeometry(0.32, 0.04, 0.04).translate(0, 0.18, -0.145));
    return this.merge(parts);
  }

  private finalizeInstances(): void {
    if (this.windowMatrices.length > 0) {
      const glass = new THREE.InstancedMesh(this.unitPlane, this.mats.glass, this.windowMatrices.length);
      this.windowMatrices.forEach((matrix, index) => glass.setMatrixAt(index, matrix));
      glass.instanceMatrix.needsUpdate = true;
      glass.computeBoundingSphere();
      glass.castShadow = false;
      glass.receiveShadow = false;
      this.root.add(glass);
    }
    if (this.windowFrameMatrices.length > 0) {
      const frames = new THREE.InstancedMesh(
        this.makeWindowFrameGeometry(),
        this.mats.dark,
        this.windowFrameMatrices.length,
      );
      this.windowFrameMatrices.forEach((matrix, index) => frames.setMatrixAt(index, matrix));
      frames.instanceMatrix.needsUpdate = true;
      frames.computeBoundingSphere();
      frames.castShadow = false;
      this.root.add(frames);
    }
    if (this.cageMatrices.length > 0) {
      const cages = new THREE.InstancedMesh(this.makeCageGeometry(), this.mats.cage, this.cageMatrices.length);
      this.cageMatrices.forEach((matrix, index) => cages.setMatrixAt(index, matrix));
      cages.instanceMatrix.needsUpdate = true;
      cages.computeBoundingSphere();
      cages.castShadow = false;
      this.root.add(cages);
    }
    if (this.acMatrices.length > 0) {
      const acs = new THREE.InstancedMesh(this.makeAcGeometry(), this.mats.metal, this.acMatrices.length);
      this.acMatrices.forEach((matrix, index) => acs.setMatrixAt(index, matrix));
      acs.instanceMatrix.needsUpdate = true;
      acs.computeBoundingSphere();
      acs.castShadow = true;
      this.root.add(acs);
    }
    if (this.laundryMatrices.length > 0) {
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      const laundry = new THREE.InstancedMesh(this.unitPlane, material, this.laundryMatrices.length);
      this.laundryMatrices.forEach((matrix, index) => {
        laundry.setMatrixAt(index, matrix);
        laundry.setColorAt(index, this.laundryColors[index]);
      });
      laundry.instanceMatrix.needsUpdate = true;
      if (laundry.instanceColor) laundry.instanceColor.needsUpdate = true;
      laundry.computeBoundingSphere();
      laundry.castShadow = false;
      this.root.add(laundry);
    }
    if (this.stoolMatrices.length > 0) {
      const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58, metalness: 0.02 });
      const stools = new THREE.InstancedMesh(this.makeStoolGeometry(), material, this.stoolMatrices.length);
      this.stoolMatrices.forEach((matrix, index) => {
        stools.setMatrixAt(index, matrix);
        stools.setColorAt(index, this.stoolColors[index]);
      });
      stools.instanceMatrix.needsUpdate = true;
      if (stools.instanceColor) stools.instanceColor.needsUpdate = true;
      stools.computeBoundingSphere();
      stools.castShadow = true;
      stools.receiveShadow = true;
      this.root.add(stools);
    }
    if (this.crateMatrices.length > 0) {
      const crates = new THREE.InstancedMesh(this.unitBox, this.mats.wood, this.crateMatrices.length);
      this.crateMatrices.forEach((matrix, index) => crates.setMatrixAt(index, matrix));
      crates.instanceMatrix.needsUpdate = true;
      crates.computeBoundingSphere();
      crates.castShadow = true;
      crates.receiveShadow = true;
      this.root.add(crates);
    }
    if (this.sandbagMatrices.length > 0) {
      const sandbags = new THREE.InstancedMesh(this.unitSphere, this.mats.sandbag, this.sandbagMatrices.length);
      this.sandbagMatrices.forEach((matrix, index) => sandbags.setMatrixAt(index, matrix));
      sandbags.instanceMatrix.needsUpdate = true;
      sandbags.computeBoundingSphere();
      sandbags.castShadow = true;
      sandbags.receiveShadow = true;
      this.root.add(sandbags);
    }
  }

  private addOpenShop(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    face: Face,
    signText: string,
  ): void {
    const width = x1 - x0;
    const depth = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    this.tiledPlane(width - 0.4, depth - 0.4, this.mats.tile, cx, cz, 1.8, 6, 0.07);
    this.box(width, 0.3, depth, this.mats.concrete, cx, -0.1, cz, 0, false, true);
    const wallHeight = 3.05;
    const upperHeight = 6.2;
    this.box(width, upperHeight, depth, this.mats.wall, cx, wallHeight + upperHeight / 2, cz);
    this.addCollider(x0, z0, x1, z1, wallHeight, wallHeight + upperHeight, 'shop-upper');
    this.box(width - 0.3, 0.18, depth - 0.3, this.mats.concrete, cx, wallHeight, cz);
    if (face === 'north' || face === 'south') {
      const backZ = face === 'north' ? z1 : z0;
      const frontZ = face === 'north' ? z0 : z1;
      this.box(0.28, wallHeight, depth, this.mats.wall, x0 + 0.14, wallHeight / 2, cz);
      this.box(0.28, wallHeight, depth, this.mats.wall, x1 - 0.14, wallHeight / 2, cz);
      this.box(width, wallHeight, 0.28, this.mats.wall, cx, wallHeight / 2, backZ + (face === 'north' ? -0.14 : 0.14));
      this.addCollider(x0, z0, x0 + 0.28, z1, 0, wallHeight, 'shop-wall');
      this.addCollider(x1 - 0.28, z0, x1, z1, 0, wallHeight, 'shop-wall');
      if (face === 'north') this.addCollider(x0, z1 - 0.28, x1, z1, 0, wallHeight, 'shop-wall');
      else this.addCollider(x0, z0, x1, z0 + 0.28, 0, wallHeight, 'shop-wall');
      const counterZ = backZ + (face === 'north' ? -1.0 : 1.0);
      this.box(width * 0.55, 0.9, 0.65, this.mats.wood, cx, 0.45, counterZ);
      this.addCollider(cx - width * 0.28, counterZ - 0.34, cx + width * 0.28, counterZ + 0.34, 0, 0.9, 'counter');
      const signRot = face === 'north' ? Math.PI : 0;
      this.addSign(signText, cx, 3.62, frontZ + (face === 'north' ? -0.12 : 0.12), signRot, Math.min(3.3, width * 0.8), 1.0, 'lightbox', {
        background: '#e5d8bc',
        foreground: '#8c1a17',
      }, true, 0xffb066);
      this.addCover(x0, Math.min(z0, z0 - 1.8), x1, z1);
    } else {
      const backX = face === 'east' ? x0 : x1;
      const frontX = face === 'east' ? x1 : x0;
      this.box(width, wallHeight, 0.28, this.mats.wall, cx, wallHeight / 2, z0 + 0.14);
      this.box(width, wallHeight, 0.28, this.mats.wall, cx, wallHeight / 2, z1 - 0.14);
      this.box(0.28, wallHeight, depth, this.mats.wall, backX + (face === 'east' ? 0.14 : -0.14), wallHeight / 2, cz);
      this.addCollider(x0, z0, x1, z0 + 0.28, 0, wallHeight, 'shop-wall');
      this.addCollider(x0, z1 - 0.28, x1, z1, 0, wallHeight, 'shop-wall');
      if (face === 'east') this.addCollider(x0, z0, x0 + 0.28, z1, 0, wallHeight, 'shop-wall');
      else this.addCollider(x1 - 0.28, z0, x1, z1, 0, wallHeight, 'shop-wall');
      const counterX = backX + (face === 'east' ? 1.0 : -1.0);
      this.box(0.65, 0.9, depth * 0.55, this.mats.wood, counterX, 0.45, cz);
      this.addCollider(counterX - 0.34, cz - depth * 0.28, counterX + 0.34, cz + depth * 0.28, 0, 0.9, 'counter');
      const signRot = face === 'east' ? Math.PI / 2 : -Math.PI / 2;
      this.addSign(signText, frontX + (face === 'east' ? 0.12 : -0.12), 3.62, cz, signRot, Math.min(3.3, depth * 0.8), 1.0, 'lightbox', {
        background: '#e5d8bc',
        foreground: '#8c1a17',
      }, true, 0xffb066);
      this.addCover(Math.min(x0, x0 - 1.8), z0, x1, z1);
    }
    const light = new THREE.PointLight(0xffb274, 8, 7, 2);
    light.position.set(cx, 2.35, cz);
    this.root.add(light);
    for (let i = 0; i < 3; i++) {
      const sx = x0 + 0.9 + i * 0.8;
      this.addCrateInstance(sx, 0.32, z0 + 0.9, i * 0.4, 0.55, false);
    }
    this.addBuildingFootprint(x0, z0, x1, z1);
  }

  private addSandbagWall(x0: number, z0: number, x1: number, z1: number, rows = 3): void {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const nx = (x1 - x0) / (length || 1);
    const nz = (z1 - z0) / (length || 1);
    const perRow = Math.max(1, Math.round(length / 0.72));
    for (let row = 0; row < rows; row++) {
      const stagger = row % 2 === 0 ? 0 : 0.36;
      for (let i = 0; i < perRow; i++) {
        const t = (i + 0.5) / perRow;
        const x = x0 + (x1 - x0) * t + nx * stagger;
        const z = z0 + (z1 - z0) * t + nz * stagger;
        this.addSandbag(
          x + Math.sin(i * 9.7 + row) * 0.035,
          0.16 + row * 0.265,
          z + Math.cos(i * 7.3 + row) * 0.035,
          Math.atan2(nx, nz) + (row % 2 === 0 ? 0 : Math.PI / 2) + Math.sin(i) * 0.08,
        );
      }
    }
    this.addCollider(
      Math.min(x0, x1) - 0.45,
      Math.min(z0, z1) - 0.45,
      Math.max(x0, x1) + 0.45,
      Math.max(z0, z1) + 0.45,
      0,
      rows * 0.3,
      'sandbags',
    );
  }

  private addBeacon(x: number, y: number, z: number, color: number, phase: number, speed: number): void {
    this.cylinder(0.11, 0.24, this.mats.dark, x, y, z);
    const dome = this.mats.amberBulb.clone();
    dome.color.set(color === 0xff2a1a ? new THREE.Color(5, 0.15, 0.08) : new THREE.Color(5, 1.4, 0.12));
    const domeMesh = new THREE.Mesh(this.unitSphere, dome);
    domeMesh.scale.set(0.16, 0.13, 0.16);
    domeMesh.position.set(x, y + 0.19, z);
    this.root.add(domeMesh);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    glow.position.set(x, y + 0.2, z);
    glow.scale.set(1.4, 1.4, 1);
    this.root.add(glow);
    const target = new THREE.Object3D();
    target.position.set(x + 8, y - 4, z);
    this.root.add(target);
    const light = new THREE.SpotLight(color, 65, 28, 0.34, 0.55, 1.4);
    light.position.set(x, y + 0.25, z);
    light.target = target;
    light.castShadow = false;
    this.root.add(light);
    this.beacons.push({
      light,
      target,
      dome,
      origin: new THREE.Vector3(x, y, z),
      angle: phase,
      speed,
      phase,
    });
  }

  private addSupplyCrate(
    x: number,
    z: number,
    id: string,
    label: string,
    dynamic = false,
    data: Record<string, string | number | boolean> = { kind: 'supply' },
  ): Interactable {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    this.root.add(group);
    const crate = new THREE.Mesh(this.unitBox, this.mats.crate);
    crate.scale.set(1.15, 0.85, 0.9);
    crate.position.y = 0.46;
    crate.castShadow = true;
    crate.receiveShadow = true;
    group.add(crate);
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(this.unitBox, this.mats.dark);
      band.scale.set(0.08, 0.88, 0.94);
      band.position.set(side * 0.47, 0.46, 0);
      group.add(band);
    }
    const signTextures = this.tex.createSign('HÒM TIẾP TẾ', {
      style: 'military',
      width: 512,
      height: 256,
    });
    const signMaterial = new THREE.MeshStandardMaterial({
      map: signTextures.map,
      emissiveMap: signTextures.emissiveMap,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.55,
      roughness: 0.8,
      metalness: 0.02,
    });
    const sign = new THREE.Mesh(this.unitPlane, signMaterial);
    sign.scale.set(0.78, 0.38, 1);
    sign.position.set(0, 0.56, 0.456);
    group.add(sign);
    const base = new THREE.Mesh(this.unitCylinder, this.mats.dark);
    base.scale.set(0.18, 0.12, 0.18);
    base.position.set(0, 0.95, 0);
    group.add(base);
    const beacon = new THREE.Mesh(this.unitSphere, this.supplyBeaconMaterial);
    beacon.scale.set(0.13, 0.16, 0.13);
    beacon.position.set(0, 1.12, 0);
    group.add(beacon);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xffb040,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    glow.position.set(0, 1.12, 0);
    glow.scale.set(1.7, 1.7, 1);
    group.add(glow);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.4, 4.4, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffa030,
        transparent: true,
        opacity: 0.05,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    shaft.position.y = 3.2;
    group.add(shaft);
    const ringGeometry = new THREE.RingGeometry(1.02, 1.2, 40);
    this.ownedGeometries.push(ringGeometry);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xffae42,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.035;
    this.root.add(ring);
    ring.position.x = x;
    ring.position.z = z;
    const light = new THREE.PointLight(0xffa43a, 17, 9, 2);
    light.position.set(x, 1.55, z);
    this.root.add(light);
    const interactable: Interactable = {
      id,
      type: 'crate',
      label,
      position: new THREE.Vector3(x, 0, z),
      radius: 2.1,
      active: true,
      data,
      object: group,
      highlight: ring,
      light,
      dynamic,
    };
    this.interactables.push(interactable);
    if (!dynamic) this.addCollider(x - 0.62, z - 0.5, x + 0.62, z + 0.5, 0, 0.95, 'supply-crate');
    return interactable;
  }

  private addGenerator(id: string, x: number, z: number, rotY: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.root.add(group);
    const body = new THREE.Mesh(this.unitBox, this.mats.green);
    body.scale.set(1.5, 0.9, 0.78);
    body.position.y = 0.55;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    const stripe = new THREE.Mesh(this.unitPlane, this.mats.warning);
    stripe.scale.set(1.2, 0.35, 1);
    stripe.position.set(0, 0.55, 0.4);
    group.add(stripe);
    const exhaust = new THREE.Mesh(this.unitCylinder, this.mats.dark);
    exhaust.scale.set(0.09, 0.9, 0.09);
    exhaust.position.set(0.45, 1.18, -0.12);
    group.add(exhaust);
    const handle = new THREE.Mesh(this.unitBox, this.mats.dark);
    handle.scale.set(1.1, 0.08, 0.08);
    handle.position.set(0, 1.05, 0.3);
    group.add(handle);
    const indicatorMaterial = this.mats.redBulb.clone();
    const indicator = new THREE.Mesh(this.unitSphere, indicatorMaterial);
    indicator.scale.setScalar(0.07);
    indicator.position.set(-0.48, 0.86, 0.4);
    group.add(indicator);
    const light = new THREE.PointLight(0xffb066, 0, 9, 2);
    light.position.set(0, 1.0, 0.3);
    group.add(light);
    const ringGeometry = new THREE.RingGeometry(1.1, 1.3, 36);
    this.ownedGeometries.push(ringGeometry);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xe2b447,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.035, z);
    this.root.add(ring);
    group.userData.indicatorMaterial = indicatorMaterial;
    group.userData.powerLight = light;
    const interactable: Interactable = {
      id,
      type: 'generator',
      label: 'KHỞI ĐỘNG MÁY PHÁT ĐIỆN',
      position: new THREE.Vector3(x, 0, z),
      radius: 2.2,
      active: true,
      data: { generator: id },
      object: group,
      highlight: ring,
      light,
    };
    this.interactables.push(interactable);
    this.addCollider(x - 0.8, z - 0.48, x + 0.8, z + 0.48, 0, 1.1, 'generator');
  }

  private addArmoryTerminal(): void {
    const x = -4;
    const z = 64;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    this.root.add(group);
    const desk = new THREE.Mesh(this.unitBox, this.mats.dark);
    desk.scale.set(1.9, 0.82, 0.78);
    desk.position.y = 0.5;
    desk.castShadow = true;
    group.add(desk);
    const top = new THREE.Mesh(this.unitBox, this.mats.metal);
    top.scale.set(2.0, 0.07, 0.86);
    top.position.y = 0.93;
    group.add(top);
    const screenMaterial = new THREE.MeshStandardMaterial({
      color: 0x061012,
      emissive: new THREE.Color(0x2ad9b0),
      emissiveIntensity: 2.4,
      roughness: 0.3,
      metalness: 0.1,
    });
    const screen = new THREE.Mesh(this.unitPlane, screenMaterial);
    screen.scale.set(1.25, 0.56, 1);
    screen.position.set(0, 1.36, -0.3);
    screen.rotation.x = -0.16;
    group.add(screen);
    const screenSign = this.tex.createSign('TRẠM TRANG BỊ', {
      style: 'neon',
      background: '#040b0b',
      foreground: '#6dffe1',
      glow: '#22d9b8',
      width: 768,
      height: 384,
    });
    const screenSignMaterial = new THREE.MeshStandardMaterial({
      map: screenSign.map,
      emissiveMap: screenSign.emissiveMap,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.8,
      roughness: 0.4,
    });
    const screenText = new THREE.Mesh(this.unitPlane, screenSignMaterial);
    screenText.scale.set(1.12, 0.5, 1);
    screenText.position.set(0, 1.38, -0.27);
    screenText.rotation.x = -0.16;
    group.add(screenText);
    const keyboard = new THREE.Mesh(this.unitBox, this.mats.dark);
    keyboard.scale.set(0.85, 0.05, 0.3);
    keyboard.position.set(0, 0.98, 0.16);
    group.add(keyboard);
    const antenna = new THREE.Mesh(this.unitCylinder, this.mats.dark);
    antenna.scale.set(0.02, 1.0, 0.02);
    antenna.position.set(0.78, 1.45, -0.25);
    group.add(antenna);
    const antennaTip = new THREE.Mesh(this.unitSphere, this.mats.greenBulb);
    antennaTip.scale.setScalar(0.045);
    antennaTip.position.set(0.78, 1.96, -0.25);
    group.add(antennaTip);
    const light = new THREE.PointLight(0x4bffd8, 18, 8, 2);
    light.position.set(x, 1.8, z + 1.0);
    this.root.add(light);
    this.addSign('TRẠM TRANG BỊ', x, 3.05, z + 0.6, 0, 3.4, 1.0, 'neon', {
      background: '#030a0b',
      foreground: '#8dffe8',
      glow: '#22e1c1',
      subtext: '[E] TIẾP CẬN',
    }, false);
    const ringGeometry = new THREE.RingGeometry(1.45, 1.68, 40);
    this.ownedGeometries.push(ringGeometry);
    const ring = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({
        color: 0x59ffd9,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.04, z);
    this.root.add(ring);
    this.interactables.push({
      id: 'armory',
      type: 'armory',
      label: 'TRẠM TRANG BỊ',
      position: new THREE.Vector3(x, 0, z),
      radius: 2.7,
      active: true,
      data: { station: 'armory' },
      object: group,
      highlight: ring,
      light,
    });
    this.addCollider(x - 1.0, z - 0.45, x + 1.0, z + 0.45, 0, 1.0, 'armory-terminal');
    this.addCover(x - 2.0, z - 1.2, x + 2.0, z + 1.2);
  }

  private addMotorbike(x: number, z: number, rotY: number, bodyColor: number): void {
    this.vehicleSpawns.push({ kind: 'motorbike', x, z, yaw: rotY + Math.PI, color: bodyColor });
  }

  private addSedan(x: number, z: number, rotY: number, bodyColor: number): void {
    this.vehicleSpawns.push({ kind: 'sedan', x, z, yaw: rotY + Math.PI, color: bodyColor });
  }

  private addTent(x: number, z: number, w: number, d: number, rotY: number, medical: boolean): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.root.add(group);
    const roofLeft = new THREE.Mesh(this.unitBox, this.mats.tent);
    roofLeft.scale.set(w * 0.58, 0.06, d);
    roofLeft.position.set(-w * 0.24, 1.62, 0);
    roofLeft.rotation.z = -0.58;
    roofLeft.castShadow = true;
    group.add(roofLeft);
    const roofRight = new THREE.Mesh(this.unitBox, this.mats.tent);
    roofRight.scale.set(w * 0.58, 0.06, d);
    roofRight.position.set(w * 0.24, 1.62, 0);
    roofRight.rotation.z = 0.58;
    roofRight.castShadow = true;
    group.add(roofRight);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(0, 2.15);
    shape.closePath();
    const endGeometry = new THREE.ShapeGeometry(shape);
    this.ownedGeometries.push(endGeometry);
    for (const side of [-1, 1]) {
      const end = new THREE.Mesh(endGeometry, this.mats.tent);
      end.position.set(0, 0, side * d * 0.5);
      if (side < 0) end.rotation.y = Math.PI;
      group.add(end);
    }
    const floor = new THREE.Mesh(this.unitBox, this.mats.concrete);
    floor.scale.set(w, 0.06, d);
    floor.position.y = 0.03;
    floor.receiveShadow = true;
    group.add(floor);
    if (medical) {
      const crossMaterial = new THREE.MeshBasicMaterial({ color: 0xa51d1d, toneMapped: false });
      const crossA = new THREE.Mesh(this.unitBox, crossMaterial);
      crossA.scale.set(0.75, 0.18, 0.02);
      crossA.position.set(0, 1.35, d * 0.5 + 0.04);
      group.add(crossA);
      const crossB = new THREE.Mesh(this.unitBox, crossMaterial);
      crossB.scale.set(0.18, 0.75, 0.02);
      crossB.position.set(0, 1.35, d * 0.5 + 0.04);
      group.add(crossB);
    }
    this.addCollider(x - w * 0.42, z - d * 0.42, x + w * 0.42, z + d * 0.42, 0, 2.2, 'tent');
    this.addCover(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
    this.addBuildingFootprint(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 'cover');
  }

  private addStall(x: number, z: number, rotY: number, index: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.root.add(group);
    const addLocal = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      px: number,
      py: number,
      pz: number,
      sx: number,
      sy: number,
      sz: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocal(this.unitCylinder, this.mats.dark, sx * 1.7, 1.3, sz * 1.15, 0.035, 2.6, 0.035);
      }
    }
    addLocal(this.unitBox, this.mats.roof, 0, 2.65, 0, 3.85, 0.08, 2.7, -0.1, 0, 0);
    addLocal(this.unitBox, this.mats.tarp, -1.82, 1.65, 0, 0.04, 1.9, 2.4);
    const table = addLocal(this.unitBox, this.mats.wood, 0, 0.88, 0, 3.0, 0.1, 1.15);
    addLocal(this.unitBox, this.mats.dark, 0, 0.45, 0.42, 2.7, 0.78, 0.08);
    addLocal(this.unitBox, this.mats.dark, 0, 0.45, -0.42, 2.7, 0.78, 0.08);
    if (index % 2 === 0) {
      addLocal(this.unitCylinder, this.mats.metal, 0.35, 0.8, 0.05, 0.28, 0.16, 0.28);
      addLocal(this.unitCylinder, this.mats.metal, -0.4, 0.76, -0.1, 0.2, 0.1, 0.2);
    }
    if (index % 3 === 0) {
      const light = new THREE.PointLight(0xffbe7a, 9, 7, 2);
      light.position.set(0, 2.2, 0.2);
      group.add(light);
      const bulb = new THREE.Mesh(this.bulbGeometry, this.mats.bulb);
      bulb.scale.set(0.65, 0.65, 0.65);
      bulb.position.set(0, 2.35, 0.2);
      group.add(bulb);
    }
    if (index === 2 || index === 5) {
      const meatMaterial = new THREE.MeshStandardMaterial({ color: 0x6e2220, roughness: 0.6, metalness: 0.05 });
      for (let i = 0; i < 3; i++) {
        const meat = new THREE.Mesh(this.unitSphere, meatMaterial);
        meat.scale.set(0.16, 0.3, 0.14);
        meat.position.set(-0.9 + i * 0.35, 1.9, 0.35);
        group.add(meat);
        const hook = new THREE.Mesh(this.unitCylinder, this.mats.metal);
        hook.scale.set(0.01, 0.35, 0.01);
        hook.position.set(-0.9 + i * 0.35, 2.25, 0.35);
        group.add(hook);
      }
    }
    for (let i = 0; i < 2; i++) {
      const crate = new THREE.Mesh(this.unitBox, this.mats.crate);
      crate.scale.set(0.55, 0.55, 0.55);
      crate.position.set(-1.0 + i * 2.0, 0.3, -0.1);
      crate.rotation.y = i * 0.4;
      crate.castShadow = true;
      group.add(crate);
    }
    table.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(table);
    this.addCollider(box.min.x, box.min.z, box.max.x, box.max.z, 0, 0.95, 'stall-table');
    this.addCover(x - 1.9, z - 1.4, x + 1.9, z + 1.4);
    this.addBuildingFootprint(x - 1.9, z - 1.4, x + 1.9, z + 1.4, 'stall');
    this.addCrateInstance(x + 2.1, 0.3, z + 1.2, index * 0.3, 0.55, false);
  }

  private addVendorCart(x: number, z: number, rotY: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.root.add(group);
    const body = new THREE.Mesh(this.unitBox, this.mats.metal);
    body.scale.set(1.4, 0.7, 2.0);
    body.position.y = 0.72;
    body.castShadow = true;
    group.add(body);
    const top = new THREE.Mesh(this.unitBox, this.mats.wood);
    top.scale.set(1.5, 0.08, 2.1);
    top.position.y = 1.1;
    group.add(top);
    for (const sx of [-1, 1]) {
      const wheel = new THREE.Mesh(this.wheelGeometry, this.mats.dark);
      wheel.scale.set(0.7, 0.7, 0.7);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(sx * 0.72, 0.27, 0.3);
      group.add(wheel);
    }
    const pot = new THREE.Mesh(this.unitCylinder, this.mats.metal);
    pot.scale.set(0.28, 0.22, 0.28);
    pot.position.set(0.25, 1.22, -0.4);
    group.add(pot);
    const pot2 = new THREE.Mesh(this.unitCylinder, this.mats.metal);
    pot2.scale.set(0.22, 0.18, 0.22);
    pot2.position.set(-0.35, 1.2, 0.35);
    group.add(pot2);
    const handle = new THREE.Mesh(this.unitCylinder, this.mats.dark);
    handle.scale.set(0.03, 1.2, 0.03);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.85, 1.15);
    group.add(handle);
    group.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(group);
    this.addCollider(box.min.x, box.min.z, box.max.x, box.max.z, 0, 1.3, 'vendor-cart');
    this.addBuildingFootprint(box.min.x, box.min.z, box.max.x, box.max.z, 'cover');
  }

  private addTruck(x: number, z: number, rotY: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.root.add(group);
    const addLocal = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      px: number,
      py: number,
      pz: number,
      sx: number,
      sy: number,
      sz: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    addLocal(this.unitBox, this.mats.dark, 0, 0.75, 0, 2.35, 0.28, 5.2);
    addLocal(this.unitBox, this.mats.green, 0, 1.65, 1.45, 2.25, 1.65, 1.95);
    addLocal(this.unitBox, this.mats.green, 0, 1.25, 2.55, 2.1, 0.95, 1.1);
    addLocal(this.unitBox, this.mats.green, 0, 1.38, -0.85, 2.4, 1.15, 2.9);
    addLocal(this.unitBox, this.mats.tent, 0, 2.45, -0.85, 2.45, 1.3, 2.85, 0, 0, 0);
    addLocal(this.unitBox, this.mats.dark, 0, 0.62, 2.9, 2.3, 0.2, 0.2);
    addLocal(this.unitBox, this.mats.dark, 0, 0.62, -2.55, 2.3, 0.2, 0.2);
    for (const sx of [-1, 1]) {
      for (const pz of [1.75, 0.55, -1.65]) {
        addLocal(this.unitCylinder, this.mats.dark, sx * 1.18, 0.42, pz, 0.42, 0.3, 0.42, 0, 0, Math.PI / 2);
      }
      addLocal(this.unitBox, this.mats.glass, sx * 1.13, 1.8, 1.6, 0.04, 0.55, 0.9);
    }
    addLocal(this.unitSphere, this.mats.bulb, -0.7, 1.25, 2.95, 0.1, 0.1, 0.1);
    addLocal(this.unitSphere, this.mats.bulb, 0.7, 1.25, 2.95, 0.1, 0.1, 0.1);
    group.updateWorldMatrix(true, true);
    const beaconWorld = group.localToWorld(new THREE.Vector3(0, 2.62, 1.45));
    this.addBeacon(beaconWorld.x, beaconWorld.y, beaconWorld.z, 0xff2a1a, 0.4, 2.4);
    const box = new THREE.Box3().setFromObject(group);
    this.addCollider(box.min.x, box.min.z, box.max.x, box.max.z, 0, 3.2, 'military-truck');
    this.addBuildingFootprint(box.min.x, box.min.z, box.max.x, box.max.z, 'vehicle');
  }

  private addAmbulance(x: number, z: number, rotY: number): void {
    this.vehicleSpawns.push({ kind: 'ambulance', x, z, yaw: rotY + Math.PI, color: 0xdfe6ea });
  }

  // ---------------------------------------------------------------------------
  // Zone construction
  // ---------------------------------------------------------------------------

  private buildGround(): void {
    const ground = this.tiledPlane(260, 260, this.mats.asphalt, 0, 0, 8, 22, 0);
    ground.castShadow = false;
    ground.receiveShadow = true;
    this.reflectiveMeshes.push(ground);

    this.addRoad(-90, -86, -28, 20);
    this.addRoad(-28, -86, 36, -14);
    this.addRoad(-32, -14, 36, 44);
    this.addRoad(36, -26, 90, 58);
    this.addRoad(-44, 44, 20, 90);
    this.addRoad(-90, -86, 90, -84);

    const sidewalk = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      color = 0x6b6c64,
    ): void => {
      const material = new THREE.MeshStandardMaterial({
        color,
        map: this.tex.createConcrete().map,
        roughness: 0.94,
        metalness: 0.02,
      });
      const width = x1 - x0;
      const depth = z1 - z0;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), material);
      mesh.position.set((x0 + x1) / 2, 0.06, (z0 + z1) / 2);
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.ownedGeometries.push(mesh.geometry);
    };

    sidewalk(-90, -84, -67, -62);
    sidewalk(-54, -84, -34, -62);
    sidewalk(-90, 8, -67, 18);
    sidewalk(-54, 8, -34, 18);
    sidewalk(40, -26, 44, 58);
    sidewalk(68, -26, 72, 58);
    sidewalk(-44, 44, 20, 48);
    sidewalk(-44, 84, 20, 90);
    sidewalk(-30, 40, 36, 44);

    const markingMaterial = new THREE.MeshBasicMaterial({
      color: 0xb9b28d,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    for (let i = 0; i < 16; i++) {
      const stripe = new THREE.Mesh(this.unitPlane, markingMaterial);
      stripe.scale.set(0.28, 3.1, 1);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(54, 0.012, -22 + i * 4.6);
      this.root.add(stripe);
    }
    for (let i = 0; i < 11; i++) {
      const stripe = new THREE.Mesh(this.unitPlane, markingMaterial);
      stripe.scale.set(2.8, 0.24, 1);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(-42 + i * 6.6, 0.012, 30);
      this.root.add(stripe);
    }
    const drainMaterial = new THREE.MeshStandardMaterial({
      color: 0x191d1d,
      roughness: 0.55,
      metalness: 0.7,
    });
    for (const [x, z] of [
      [-58, -66],
      [-58, -20],
      [-58, 12],
      [-12, -34],
      [16, -36],
      [4, 10],
      [58, 2],
      [58, 36],
      [-20, 62],
      [8, 58],
    ]) {
      const drain = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.5), drainMaterial);
      drain.position.set(x, 0.02, z);
      this.root.add(drain);
      this.ownedGeometries.push(drain.geometry);
    }

    this.addPuddle(-60, -54, 4.6, 2.4);
    this.addPuddle(-52, -8, 3.1, 1.7);
    this.addPuddle(-16, -44, 5.2, 3.1);
    this.addPuddle(10, -22, 4.4, 2.2);
    this.addPuddle(-6, 6, 3.6, 2.8);
    this.addPuddle(24, 22, 4.8, 2.6);
    this.addPuddle(54, 14, 6.2, 3.6);
    this.addPuddle(64, 40, 4.1, 2.4);
    this.addPuddle(-14, 66, 4.4, 2.5);
    this.addPuddle(6, 80, 3.2, 2.1);
    this.addPuddle(30, -52, 4.2, 2.6);

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const x = Math.cos(angle) * 24 + 4;
      const z = Math.sin(angle) * 18 + 16;
      this.addCrateInstance(x, 0.26, z, angle, 0.5, false);
    }
  }

  private facadeAnchor(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    face: Face,
  ): { x: number; z: number; rotY: number; nx: number; nz: number; ux: number; uz: number; length: number } {
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    if (face === 'north') {
      return { x: cx, z: z0, rotY: Math.PI, nx: 0, nz: -1, ux: 1, uz: 0, length: x1 - x0 };
    }
    if (face === 'south') {
      return { x: cx, z: z1, rotY: 0, nx: 0, nz: 1, ux: 1, uz: 0, length: x1 - x0 };
    }
    if (face === 'east') {
      return { x: x1, z: cz, rotY: Math.PI / 2, nx: 1, nz: 0, ux: 0, uz: -1, length: z1 - z0 };
    }
    return { x: x0, z: cz, rotY: -Math.PI / 2, nx: -1, nz: 0, ux: 0, uz: 1, length: z1 - z0 };
  }

  private addShophouse(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    height: number,
    face: Face,
    signText: string,
    options: {
      signStyle?: 'neon' | 'lightbox' | 'stencil';
      storefront?: boolean;
      shopWidth?: number;
      roofTank?: boolean;
      balcony?: boolean;
      accent?: number;
    } = {},
  ): void {
    const width = x1 - x0;
    const depth = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const wallMaterial = options.accent ? this.mats.wallDark : this.mats.wall;
    this.box(width, height, depth, wallMaterial, cx, height / 2, cz);
    this.addCollider(x0, z0, x1, z1, 0, height, 'building');
    this.addBuildingFootprint(x0, z0, x1, z1);
    this.addCover(x0 - 0.6, z0 - 0.6, x1 + 0.6, z1 + 0.6);

    const roofSlab = this.box(width + 0.5, 0.3, depth + 0.5, this.mats.concrete, cx, height + 0.15, cz);
    roofSlab.castShadow = true;
    for (const [px, pz, sx, sz] of [
      [cx, z0 + 0.16, width + 0.5, 0.3],
      [cx, z1 - 0.16, width + 0.5, 0.3],
      [x0 + 0.16, cz, 0.3, depth + 0.5],
      [x1 - 0.16, cz, 0.3, depth + 0.5],
    ] as const) {
      this.box(sx, 0.75, sz, this.mats.concrete, px, height + 0.68, pz);
    }

    const anchor = this.facadeAnchor(x0, z0, x1, z1, face);
    const floors = Math.max(1, Math.floor((height - 3.6) / 2.75));
    const columns = Math.max(1, Math.floor(anchor.length / 3.1));
    for (let floor = 0; floor < floors; floor++) {
      const y = 5.05 + floor * 2.75;
      for (let column = 0; column < columns; column++) {
        const t = (column + 0.5) / columns - 0.5;
        const wx = anchor.x + anchor.ux * t * anchor.length * 0.82 + anchor.nx * 0.02;
        const wz = anchor.z + anchor.uz * t * anchor.length * 0.82 + anchor.nz * 0.02;
        const cage = floor < 2 && (column + floor) % 3 !== 0;
        const ac = (column + floor * 2) % 5 === 0;
        this.addWindow(wx, y, wz, anchor.rotY, cage, ac);
      }
    }

    if (options.balcony) {
      const bx = anchor.x + anchor.nx * 0.62;
      const bz = anchor.z + anchor.nz * 0.62;
      const rail = this.box(
        Math.abs(anchor.ux) * anchor.length * 0.72 + Math.abs(anchor.nx) * 1.2 + 0.1,
        0.08,
        Math.abs(anchor.uz) * anchor.length * 0.72 + Math.abs(anchor.nz) * 1.2 + 0.1,
        this.mats.concrete,
        bx,
        4.15,
        bz,
        anchor.rotY,
      );
      rail.receiveShadow = true;
      const railBar = this.box(
        Math.abs(anchor.ux) * anchor.length * 0.72 + Math.abs(anchor.nx) * 1.2,
        0.06,
        0.06,
        this.mats.cage,
        bx + anchor.nx * 0.58,
        4.95,
        bz + anchor.nz * 0.58,
        anchor.rotY,
        false,
        false,
      );
      railBar.visible = true;
      for (const side of [-1, 1]) {
        const px = bx + anchor.ux * side * anchor.length * 0.36 + anchor.nx * 0.58;
        const pz = bz + anchor.uz * side * anchor.length * 0.36 + anchor.nz * 0.58;
        this.box(0.06, 0.9, 0.06, this.mats.cage, px, 4.6, pz);
      }
      const clothColors = [0x9e4038, 0x2f4d72, 0xb7a36a, 0x3d6b52];
      for (let i = 0; i < 3; i++) {
        this.addLaundry(
          bx + anchor.ux * (i - 1) * 1.5,
          3.6,
          bz + anchor.uz * (i - 1) * 1.5,
          anchor.rotY,
          0.7,
          1.1,
          clothColors[i % clothColors.length],
        );
      }
    }

    if (options.storefront !== false) {
      const shopWidth = Math.min(options.shopWidth ?? anchor.length * 0.62, anchor.length - 1.2);
      const sx = anchor.x + anchor.nx * 0.02;
      const sz = anchor.z + anchor.nz * 0.02;
      this.addStorefront(
        sx,
        sz,
        anchor.rotY,
        Math.max(1.8, shopWidth),
        signText,
        options.signStyle ?? 'lightbox',
        options.signStyle === 'neon',
      );
    } else {
      this.addSign(
        signText,
        anchor.x + anchor.nx * 0.14,
        3.5,
        anchor.z + anchor.nz * 0.14,
        anchor.rotY,
        Math.min(anchor.length * 0.72, 5.2),
        1.05,
        options.signStyle ?? 'lightbox',
        { background: '#ded2b4', foreground: '#7d1d19' },
        true,
        0xffb066,
      );
    }

    if (options.roofTank) {
      const tankX = cx + width * 0.2;
      const tankZ = cz - depth * 0.18;
      this.cylinder(0.95, 1.9, this.mats.metal, tankX, height + 1.45, tankZ);
      for (const [lx, lz] of [
        [-0.55, -0.55],
        [0.55, -0.55],
        [-0.55, 0.55],
        [0.55, 0.55],
      ] as const) {
        this.box(0.09, 0.65, 0.09, this.mats.dark, tankX + lx, height + 0.65, tankZ + lz);
      }
      this.box(0.08, 1.6, 0.08, this.mats.dark, cx - width * 0.24, height + 1.2, cz);
      this.sphere(0.08, this.mats.redBulb, cx - width * 0.24, height + 2.0, cz);
    }
    if (Math.random() > 0.55) {
      this.box(0.1, 2.6, 0.1, this.mats.dark, x0 + 1.1, height + 1.5, z0 + 1.0);
      this.box(0.7, 0.06, 0.06, this.mats.dark, x0 + 1.1, height + 2.1, z0 + 1.0);
    }
  }

  private buildOldQuarter(): void {
    this.addShophouse(-88, -80, -68, -58, 8.6, 'east', 'TIỆM TẠP HÓA', {
      signStyle: 'lightbox',
      roofTank: true,
    });
    this.addShophouse(-88, -54, -68, -32, 10.4, 'east', 'SỬA XE MÁY', {
      signStyle: 'neon',
      balcony: true,
      roofTank: true,
    });
    this.addShophouse(-88, -28, -68, -6, 7.9, 'east', 'CẮT TÓC - GỘI ĐẦU', {
      signStyle: 'neon',
      accent: 1,
    });
    this.addOpenShop(-88, -2, -68, 16, 'east', 'PHỞ ĐÊM');

    this.addShophouse(-52, -80, -34, -58, 9.6, 'west', 'TIỆM VÀNG', {
      signStyle: 'lightbox',
      roofTank: true,
      balcony: true,
    });
    this.addShophouse(-52, -54, -34, -34, 8.2, 'west', 'CƠM TẤM', {
      signStyle: 'lightbox',
    });
    this.addShophouse(-52, -30, -34, -22, 7.1, 'west', 'TRÀ ĐÁ', {
      signStyle: 'neon',
      accent: 1,
    });

    this.addSign('NGÕ PHỐ CỔ', -60, 5.4, 17.6, Math.PI, 4.8, 0.9, 'stencil', {
      background: '#1b2a26',
      foreground: '#d8cfae',
    }, false);
    this.addSign('KHU VỰC CÁCH LY - CẤM VÀO', -58.5, 2.4, 17.4, Math.PI, 3.8, 1.15, 'military', {
      background: '#d8c487',
      foreground: '#8c1a16',
    }, false);

    this.addStreetLamp(-66.4, -70, Math.PI / 2, true, true);
    this.addStreetLamp(-53.6, -40, -Math.PI / 2, true, false);
    this.addStreetLamp(-66.4, -10, Math.PI / 2, true, true);
    this.addStreetLamp(-53.6, 6, -Math.PI / 2, false, false);

    this.addPole(-56.5, -66);
    this.addPole(-56.5, -38);
    this.addPole(-56.5, -6);
    this.addPole(-74, -46);
    this.addPole(-40, -14);

    this.addWire(-56.5, 7.6, -66, -56.5, 7.6, -38, 0.9, 0.3);
    this.addWire(-56.5, 7.4, -38, -56.5, 7.3, -6, 1.1, 1.4);
    this.addWire(-74, 7.2, -46, -56.5, 7.6, -66, 0.8, 2.1);
    this.addWire(-74, 6.4, -46, -68.3, 5.1, -40, 0.55, 3.3);
    this.addWire(-40, 7.0, -14, -53.8, 5.2, -12, 0.6, 4.1);
    this.addWire(-56.5, 7.5, -6, -56.5, 6.6, 12, 0.4, 5.4);
    this.addWire(-68.2, 6.9, -20, -53.8, 6.6, -24, 0.5, 0.9);

    this.addMotorbike(-62.8, -50, 0.4, 0x24445e);
    this.addMotorbike(-63.5, -46.6, -0.2, 0x6f2222);
    this.addMotorbike(-56.8, -62.4, 1.3, 0x3c3c3c);
    this.addMotorbike(-49, 3.2, -1.1, 0x2f4f3f);

    this.addVendorCart(-63, -24, 0.15);
    this.addVendorCart(-47, -48, -1.4);

    for (let i = 0; i < 9; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side < 0 ? -64.5 + (i % 3) * 0.8 : -51.2 - (i % 3) * 0.7;
      const z = -76 + i * 9.4;
      this.addStool(x, z, i % 2 === 0 ? 0xa9322d : 0x274b8a, i * 0.6);
    }
    for (let i = 0; i < 6; i++) {
      this.addCrateInstance(-66.6 + (i % 2) * 0.9, 0.3, -34 + Math.floor(i / 2) * 0.8, i * 0.3, 0.6, false);
    }
    this.addCrateInstance(-44, 0.34, -68, 0.4, 0.68, true);
    this.addCrateInstance(-44.7, 0.34, -67.2, 1.1, 0.68, true);

    const awning = this.plane(5.4, 3.2, this.mats.tarp, -60, 2.9, 8.2, -Math.PI / 2 + 0.08, 0);
    awning.rotation.z = 0.05;
    this.addCollider(-62.8, 6.5, -57.2, 9.9, 2.8, 2.95, 'awning');

    this.addCover(-64, -80, -52, -70);
    this.addCover(-64, -4, -52, 8);

    this.spawnPoints.oldquarter.push(
      new THREE.Vector3(-61, 0, -74),
      new THREE.Vector3(-45, 0, -44),
      new THREE.Vector3(-72, 0, -16),
      new THREE.Vector3(-41, 0, -27),
      new THREE.Vector3(-60, 0, 2),
    );
    this.patrolRoutes.oldquarter.push(
      new THREE.Vector3(-60, 0, -76),
      new THREE.Vector3(-60, 0, -48),
      new THREE.Vector3(-60, 0, -20),
      new THREE.Vector3(-44, 0, -16),
      new THREE.Vector3(-44, 0, -58),
      new THREE.Vector3(-60, 0, -76),
    );
  }

  private addExteriorStairs(x0: number, z0: number, width: number, topY: number, stepCount: number): void {
    const run = 3.9;
    const stepDepth = run / stepCount;
    for (let i = 0; i < stepCount; i++) {
      const y = ((i + 1) / stepCount) * topY;
      const zA = z0 - (i + 1) * stepDepth;
      const zB = z0 - i * stepDepth;
      this.box(width, y, stepDepth, this.mats.concrete, x0 + width / 2, y / 2, (zA + zB) / 2, 0, true, true);
      this.addPlatform(x0, zA, x0 + width, zB, y);
    }
    this.box(0.07, 1.05, run, this.mats.cage, x0 + width + 0.05, topY * 0.5 + 0.75, z0 - run / 2, 0, false, false);
    this.addCollider(x0 + width, z0 - run, x0 + width + 0.1, z0, 0, topY + 1.2, 'stair-rail');
  }

  private buildApartment(): void {
    this.tiledPlane(50, 52, this.mats.concrete, 10, -38, 3, 3, 0.03);
    this.tiledPlane(18, 20, this.mats.tile, 24, -50, 1.8, 6, 0.035);

    // North apartment slab (six storeys).
    const northX0 = -28;
    const northX1 = 30;
    const northZ0 = -86;
    const northZ1 = -64;
    const northHeight = 17.6;
    this.box(
      northX1 - northX0,
      northHeight,
      northZ1 - northZ0,
      this.mats.wall,
      (northX0 + northX1) / 2,
      northHeight / 2,
      (northZ0 + northZ1) / 2,
    );
    this.addCollider(northX0, northZ0, northX1, northZ1, 0, northHeight, 'apartment');
    this.addBuildingFootprint(northX0, northZ0, northX1, northZ1);
    this.addCover(northX0, northZ0, northX1, northZ1);
    this.box(northX1 - northX0 + 0.5, 0.3, northZ1 - northZ0 + 0.5, this.mats.concrete, 1, northHeight + 0.15, -75);
    for (const [px, pz, sx, sz] of [
      [1, northZ0 + 0.16, northX1 - northX0 + 0.5, 0.3],
      [1, northZ1 - 0.16, northX1 - northX0 + 0.5, 0.3],
      [northX0 + 0.16, -75, 0.3, northZ1 - northZ0 + 0.5],
      [northX1 - 0.16, -75, 0.3, northZ1 - northZ0 + 0.5],
    ] as const) {
      this.box(sx, 0.8, sz, this.mats.concrete, px, northHeight + 0.7, pz);
    }
    for (let floor = 0; floor < 5; floor++) {
      const y = 5.0 + floor * 2.7;
      for (let column = 0; column < 13; column++) {
        const x = -25 + column * 4.35;
        this.addWindow(x, y, northZ1, 0, floor < 3, (column + floor) % 4 === 0);
      }
    }
    this.cylinder(1.1, 2.2, this.mats.metal, 20, northHeight + 1.55, -78);
    for (const [lx, lz] of [
      [-0.65, -0.65],
      [0.65, -0.65],
      [-0.65, 0.65],
      [0.65, 0.65],
    ] as const) {
      this.box(0.1, 0.7, 0.1, this.mats.dark, 20 + lx, northHeight + 0.65, -78 + lz);
    }
    this.box(0.09, 2.8, 0.09, this.mats.dark, -20, northHeight + 1.7, -80);
    this.box(0.9, 0.07, 0.07, this.mats.dark, -20, northHeight + 2.8, -80);

    // West apartment wing.
    const westX0 = -28;
    const westX1 = -16;
    const westZ0 = -64;
    const westZ1 = -30;
    const westHeight = 15.4;
    this.box(
      westX1 - westX0,
      westHeight,
      westZ1 - westZ0,
      this.mats.wall,
      (westX0 + westX1) / 2,
      westHeight / 2,
      (westZ0 + westZ1) / 2,
    );
    this.addCollider(westX0, westZ0, westX1, westZ1, 0, westHeight, 'apartment');
    this.addBuildingFootprint(westX0, westZ0, westX1, westZ1);
    this.box(westX1 - westX0 + 0.4, 0.26, westZ1 - westZ0 + 0.4, this.mats.concrete, -22, westHeight + 0.13, -47);
    for (let floor = 0; floor < 4; floor++) {
      const y = 5.0 + floor * 2.7;
      for (let column = 0; column < 8; column++) {
        const z = -61 + column * 4.0;
        this.addWindow(westX1, y, z, Math.PI / 2, floor < 2, (column + floor) % 5 === 0);
      }
    }
    this.cylinder(0.85, 1.7, this.mats.metal, -20, westHeight + 1.3, -36);

    // Low south-west block that frames the courtyard entrance.
    const southX0 = -28;
    const southX1 = -8;
    const southZ0 = -30;
    const southZ1 = -16;
    const southHeight = 11.2;
    this.box(
      southX1 - southX0,
      southHeight,
      southZ1 - southZ0,
      this.mats.wallDark,
      (southX0 + southX1) / 2,
      southHeight / 2,
      (southZ0 + southZ1) / 2,
    );
    this.addCollider(southX0, southZ0, southX1, southZ1, 0, southHeight, 'apartment');
    this.addBuildingFootprint(southX0, southZ0, southX1, southZ1);
    this.box(southX1 - southX0 + 0.4, 0.24, southZ1 - southZ0 + 0.4, this.mats.concrete, -18, southHeight + 0.12, -23);
    for (let floor = 0; floor < 3; floor++) {
      const y = 4.9 + floor * 2.7;
      for (let column = 0; column < 5; column++) {
        this.addWindow(-18 + column * 3.9, y, southZ0, Math.PI, floor < 1, column === 2);
        this.addWindow(-7.95, y, -26 + column * 2.2, Math.PI / 2, false, (column + floor) % 4 === 0);
      }
    }

    // Walkable second-floor balcony and exterior stairs.
    const walkY = 3.2;
    const walkZ0 = -64;
    const walkZ1 = -61.6;
    const walkX0 = -25;
    const walkX1 = 33.5;
    this.box(walkX1 - walkX0, 0.18, walkZ1 - walkZ0, this.mats.concrete, (walkX0 + walkX1) / 2, walkY - 0.09, (walkZ0 + walkZ1) / 2, 0, false, true);
    this.addPlatform(walkX0, walkZ0, walkX1, walkZ1, walkY);
    for (let i = 0; i < 10; i++) {
      const x = walkX0 + 2 + i * 5.4;
      this.box(0.16, walkY - 0.15, 0.16, this.mats.concrete, x, (walkY - 0.15) / 2, walkZ1 - 0.25);
    }
    this.box(walkX1 - walkX0, 0.06, 0.06, this.mats.cage, (walkX0 + walkX1) / 2, walkY + 1.02, walkZ1 + 0.02, 0, false, false);
    this.box(walkX1 - walkX0, 0.05, 0.05, this.mats.cage, (walkX0 + walkX1) / 2, walkY + 0.52, walkZ1 + 0.02, 0, false, false);
    for (let i = 0; i < 29; i++) {
      const x = walkX0 + i * 2.05;
      this.box(0.05, 1.0, 0.05, this.mats.cage, x, walkY + 0.52, walkZ1 + 0.02, 0, false, false);
    }
    this.addCollider(walkX0, walkZ1 - 0.06, 29.9, walkZ1 + 0.08, walkY, walkY + 1.15, 'balcony-rail');
    this.addExteriorStairs(30.1, -57.7, 3.3, walkY, 16);

    // Gate arch + zone sign.
    for (const px of [-2, 8]) {
      this.box(0.7, 4.9, 0.7, this.mats.concrete, px, 2.45, -14);
      this.addCollider(px - 0.35, -14.35, px + 0.35, -13.65, 0, 4.9, 'gate-pillar');
    }
    this.box(11.4, 0.7, 0.8, this.mats.concrete, 3, 4.9, -14);
    this.addSign('KHU TẬP THỂ', 3, 4.92, -13.52, 0, 7.0, 1.35, 'stencil', {
      background: '#1d2b2c',
      foreground: '#dcd7bb',
    }, true, 0x8fd7c4);

    // Courtyard dressing: clotheslines, benches, playground frame.
    for (const [x, z, rotY] of [
      [-6, -52, 0.2],
      [14, -26, -0.3],
      [24, -60, 0.9],
    ] as const) {
      this.addMotorbike(x, z, rotY, x % 2 === 0 ? 0x333b46 : 0x5b2626);
    }
    const benchMaterial = this.mats.wood;
    for (const [x, z, rotY] of [
      [-8, -44, 0],
      [18, -32, Math.PI],
      [26, -44, Math.PI / 2],
    ] as const) {
      this.box(2.1, 0.12, 0.55, benchMaterial, x, 0.48, z, rotY);
      this.box(2.1, 0.7, 0.1, benchMaterial, x - Math.sin(rotY) * 0.28, 0.86, z - Math.cos(rotY) * 0.28, rotY);
      for (const side of [-1, 1]) {
        this.box(0.12, 0.46, 0.5, this.mats.dark, x + Math.cos(rotY) * side * 0.85, 0.24, z - Math.sin(rotY) * side * 0.85);
      }
      this.addCollider(x - 1.1, z - 0.6, x + 1.1, z + 0.6, 0, 0.9, 'bench');
    }
    const swingMaterial = this.mats.metal;
    this.box(0.14, 2.6, 0.14, swingMaterial, -4, 1.3, -56);
    this.box(0.14, 2.6, 0.14, swingMaterial, 2, 1.3, -56);
    this.box(6.3, 0.14, 0.14, swingMaterial, -1, 2.55, -56);
    this.addCollider(-4.2, -56.3, -3.8, -55.7, 0, 2.6, 'swing');
    this.addCollider(1.8, -56.3, 2.2, -55.7, 0, 2.6, 'swing');
    for (let i = 0; i < 2; i++) {
      const rope = this.box(0.03, 1.9, 0.03, this.mats.dark, -2.2 + i * 2.4, 1.55, -56);
      rope.castShadow = false;
      this.box(0.55, 0.06, 0.28, this.mats.wood, -2.2 + i * 2.4, 0.62, -56);
    }

    const linePole = this.mats.dark;
    for (const [x, z] of [
      [-10, -60],
      [12, -58],
      [28, -54],
      [-10, -32],
    ] as const) {
      this.box(0.09, 5.2, 0.09, linePole, x, 2.6, z);
    }
    const clothColors = [0xb04a3e, 0x355a86, 0xc4b071, 0x3d6b52, 0x7b4a78];
    for (let i = 0; i < 8; i++) {
      const x = -8 + i * 3.1;
      this.addLaundry(x, 3.5, -59.4, 0, 1.1, 1.5, clothColors[i % clothColors.length]);
      this.addLaundry(x + 1.2, 2.9, -33.6, Math.PI, 0.9, 1.2, clothColors[(i + 2) % clothColors.length]);
    }
    this.addCrateInstance(28, 0.32, -20, 0.3, 0.64, true);
    this.addCrateInstance(27.1, 0.32, -19.4, 1.0, 0.64, true);
    this.addCrateInstance(-12, 0.3, -58, 0.7, 0.6, false);

    this.addPuddle(4, -48, 3.6, 2.2);
    this.addPuddle(22, -36, 2.8, 1.8);
    this.addPuddle(-6, -26, 2.4, 1.5);

    this.spawnPoints.apartment.push(
      new THREE.Vector3(-8, 0, -34),
      new THREE.Vector3(12, 0, -58),
      new THREE.Vector3(26, 0, -28),
      new THREE.Vector3(-2, 0, -62),
      new THREE.Vector3(20, 0, -46),
    );
    this.patrolRoutes.apartment.push(
      new THREE.Vector3(-6, 0, -28),
      new THREE.Vector3(24, 0, -28),
      new THREE.Vector3(30, 0, -48),
      new THREE.Vector3(18, 0, -60),
      new THREE.Vector3(-8, 0, -58),
      new THREE.Vector3(-10, 0, -36),
      new THREE.Vector3(-6, 0, -28),
    );
  }

  private buildHelipad(): void {
    const x = this.helipadPosition.x;
    const z = this.helipadPosition.z;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(5.6, 56), this.mats.helipad);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.045, z);
    pad.receiveShadow = true;
    this.root.add(pad);
    this.ownedGeometries.push(pad.geometry);
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 5.85, 56),
      new THREE.MeshBasicMaterial({
        color: 0xe8c96b,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(x, 0.05, z);
    this.root.add(rim);
    this.ownedGeometries.push(rim.geometry);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const lx = x + Math.cos(angle) * 5.15;
      const lz = z + Math.sin(angle) * 5.15;
      const material = i % 2 === 0 ? this.mats.greenBulb : this.mats.redBulb;
      this.sphere(0.085, material, lx, 0.11, lz);
    }
    const windsockPole = this.cylinder(0.07, 5.4, this.mats.metal, x + 5.9, 2.7, z + 5.9);
    windsockPole.castShadow = false;
    const sock = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 1.5, 10, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xd2602a,
        roughness: 0.8,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    );
    sock.position.set(x + 6.4, 5.2, z + 5.9);
    sock.rotation.z = -Math.PI / 2;
    this.root.add(sock);
    this.ownedGeometries.push(sock.geometry);

    const ringGeometry = new THREE.RingGeometry(2.6, 3.0, 44);
    this.ownedGeometries.push(ringGeometry);
    const ring = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({
        color: 0x8fffd0,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.055, z);
    this.root.add(ring);
    this.interactables.push({
      id: 'helipad',
      type: 'helipad',
      label: 'GỌI TRỰC THĂNG TÁC CHIẾN',
      position: new THREE.Vector3(x, 0, z),
      radius: 4.2,
      active: false,
      data: { station: 'helipad' },
      highlight: ring,
      dynamic: false,
    });
    this.addBuildingFootprint(x - 5.8, z - 5.8, x + 5.8, z + 5.8, 'cover');
    this.addSign('BÃI ĐÁP KHẨN CẤP', x, 3.2, z + 7.6, Math.PI, 3.6, 0.9, 'military', {
      background: '#22352f',
      foreground: '#d8e6cf',
    }, false);
  }

  private buildMarket(): void {
    this.tiledPlane(66, 56, this.mats.tile, 2, 15, 2.4, 6, 0.028);

    const roofY = 5.0;
    for (const centerX of [-18, 2, 22]) {
      const panel = this.box(18, 0.1, 30, this.mats.roof, centerX, roofY, 12, 0, true, true);
      panel.rotation.z = 0.028;
    }
    for (const x of [-27.5, -8.5, 12.5, 32]) {
      for (const z of [-2.6, 26.6]) {
        this.cylinder(0.09, roofY, this.mats.dark, x, roofY / 2, z);
        this.addCollider(x - 0.16, z - 0.16, x + 0.16, z + 0.16, 0, roofY, 'market-pole');
      }
    }
    for (const z of [-2.9, 26.9]) {
      this.box(60, 0.55, 0.05, this.mats.tarp, 2, roofY - 0.45, z, 0, false, false);
    }
    for (const x of [-14, 4, 22]) {
      const cable = this.box(0.02, 0.8, 0.02, this.mats.dark, x, roofY - 0.5, 12, 0, false, false);
      cable.visible = true;
      this.sphere(0.09, this.mats.bulb, x, roofY - 0.95, 12);
      const light = new THREE.PointLight(0xffb878, 8, 9, 2);
      light.position.set(x, roofY - 1.05, 12);
      this.root.add(light);
    }

    for (let i = 0; i < 7; i++) {
      const x = -24 + i * 8;
      this.addStall(x, 1.6, 0, i);
      this.addStall(x, 21.6, Math.PI, i + 1);
    }
    for (let i = 0; i < 4; i++) {
      this.addStall(-18 + i * 11, 37.4, Math.PI, i + 6);
    }

    this.addVendorCart(-13, 11.4, 0.2);
    this.addVendorCart(19, 11.6, Math.PI + 0.1);
    this.addMotorbike(-29, 31, 1.1, 0x2e4658);
    this.addMotorbike(31, 34, -0.8, 0x632525);
    this.addSedan(7.6, 16.6, Math.PI / 2, 0x8a2027);

    for (let i = 0; i < 10; i++) {
      this.addCrateInstance(-27 + i * 6.4, 0.28, 30 + (i % 3) * 0.7, i * 0.4, 0.55, false);
    }
    this.addCrateInstance(-30, 0.4, -8, 0.2, 0.8, true);
    this.addCrateInstance(30, 0.4, -10, 1.0, 0.8, true);
    this.addCrateInstance(30.8, 0.4, -9.2, 0.5, 0.8, true);

    this.addPuddle(-8, 12, 4.6, 2.4);
    this.addPuddle(16, 11, 3.2, 1.8);
    this.addPuddle(2, 34, 4.2, 2.5);
    this.addPuddle(-24, -4, 2.8, 1.7);

    this.addSign('CHỢ ĐÊM BỎ HOANG', 2, 4.0, 43.7, 0, 10.5, 1.35, 'stencil', {
      background: '#202b28',
      foreground: '#e0d7b8',
    }, true, 0xffb066);
    this.addSign('KHU TẬP THỂ', 33.4, 3.4, 22, Math.PI / 2, 4.2, 0.9, 'stencil', {
      background: '#25302c',
      foreground: '#d8d3ba',
    }, false);

    this.addSupplyCrate(4, 31, 'market-supply', 'HÒM TIẾP TẾ', false, { kind: 'ammo', amount: 30 });
    this.addSupplyCrate(-22, 34.4, 'market-medical', 'HÒM Y TẾ', false, { kind: 'medkit', amount: 1 });
    this.addGenerator('market-generator', 31.4, 2.4, -Math.PI / 2);

    this.addCover(-30, 30, 32, 40);
    this.addCover(-30, -12, 32, -2);

    this.spawnPoints.market.push(
      new THREE.Vector3(-25, 0, 6),
      new THREE.Vector3(8, 0, -6),
      new THREE.Vector3(27, 0, 12),
      new THREE.Vector3(-16, 0, 34),
      new THREE.Vector3(12, 0, 40),
    );
    this.patrolRoutes.market.push(
      new THREE.Vector3(-25, 0, 12),
      new THREE.Vector3(0, 0, 12),
      new THREE.Vector3(27, 0, 12),
      new THREE.Vector3(27, 0, 34),
      new THREE.Vector3(-18, 0, 36),
      new THREE.Vector3(-25, 0, 12),
    );
  }

  private buildCrossroads(): void {
    const gantryZ = 12;
    for (const x of [42.8, 69.2]) {
      this.cylinder(0.18, 7.2, this.mats.dark, x, 3.6, gantryZ);
      this.addCollider(x - 0.28, gantryZ - 0.28, x + 0.28, gantryZ + 0.28, 0, 7.2, 'gantry');
    }
    this.box(27.5, 0.3, 0.34, this.mats.dark, 56, 7.0, gantryZ);
    this.addSign('KHU VỰC CÁCH LY - CẤM VÀO', 56, 6.5, gantryZ + 0.2, 0, 16.5, 1.55, 'military', {
      background: '#d9c486',
      foreground: '#8b1815',
      subtext: 'KIỂM DỊCH Y TẾ BẮT BUỘC',
    }, true, 0xff6a4a);
    this.addSign('KHU VỰC CÁCH LY - CẤM VÀO', 42.2, 4.1, 6.4, -Math.PI / 2, 7.4, 1.25, 'military', {
      background: '#d9c486',
      foreground: '#8b1815',
    }, true, 0xff6a4a);
    this.box(0.22, 3.9, 0.22, this.mats.dark, 42.6, 1.95, 2.0);
    this.box(0.22, 3.9, 0.22, this.mats.dark, 42.6, 1.95, 10.8);

    this.addSandbagWall(44, 30, 54, 30, 4);
    this.addSandbagWall(58, 30, 68, 30, 4);
    this.addSandbagWall(44, -6, 52, -6, 3);
    this.addSandbagWall(56, -6, 68, -6, 3);
    this.addSandbagWall(40.4, 34, 40.4, 50, 3);
    this.addSandbagWall(70.6, 34, 70.6, 50, 3);
    this.addSandbagWall(40.4, -22, 40.4, -10, 2);

    for (let i = 0; i < 6; i++) {
      const x = 44 + i * 4.4;
      const barrier = this.box(2.3, 1.05, 0.7, this.mats.warning, x, 0.52, 24.5, 0.04 * i);
      barrier.receiveShadow = true;
      this.addCollider(x - 1.15, 24.1, x + 1.15, 24.9, 0, 1.05, 'barrier');
      if (i === 2) {
        this.addCollider(x - 1.15, 24.1, x + 1.15, 24.9, 1.05, 1.7, 'barrier');
      }
    }
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.8;
      const cone = new THREE.Mesh(this.unitCylinder, this.mats.amber);
      cone.scale.set(0.17, 0.34, 0.17);
      cone.position.set(46 + Math.sin(angle) * 5, 0.17, 4 + Math.cos(angle) * 6);
      cone.castShadow = true;
      this.root.add(cone);
      this.box(0.36, 0.06, 0.36, this.mats.dark, cone.position.x, 0.03, cone.position.z, 0, false, false);
    }

    this.addTruck(58, 36, 0.18);
    this.addAmbulance(48, -14, -0.32);
    this.addMotorbike(72, 6, 0.8, 0x3d3d3d);
    this.addMotorbike(73.4, 4.8, 1.2, 0x6c2b22);
    this.addSedan(61.5, 15.5, -Math.PI, 0x2b3f55);
    this.addSedan(62, -15.5, 0, 0x4b5157);

    const boothX = 72.5;
    const boothZ = 26;
    this.box(4.2, 3.0, 3.2, this.mats.concrete, boothX, 1.5, boothZ);
    this.box(4.6, 0.18, 3.6, this.mats.roof, boothX, 3.1, boothZ);
    this.box(1.7, 0.85, 0.08, this.mats.glass, boothX, 1.9, boothZ - 1.62, 0, false, false);
    this.box(4.5, 0.5, 3.5, this.mats.warning, boothX, 3.35, boothZ);
    this.addCollider(boothX - 2.1, boothZ - 1.6, boothX + 2.1, boothZ + 1.6, 0, 3.4, 'checkpoint-booth');
    this.addBuildingFootprint(boothX - 2.3, boothZ - 1.8, boothX + 2.3, boothZ + 1.8, 'cover');
    this.addSign('KIỂM DỊCH', boothX, 2.55, boothZ - 1.66, 0, 2.4, 0.62, 'military', {
      background: '#d6c58c',
      foreground: '#7d1a16',
    }, false);

    this.addShophouse(74, -24, 89, 0, 8.6, 'west', 'QUÂN Y', {
      signStyle: 'stencil',
      storefront: false,
      roofTank: true,
    });
    this.addShophouse(74, 6, 89, 30, 9.4, 'west', 'KIỂM DỊCH', {
      signStyle: 'lightbox',
      storefront: true,
      shopWidth: 4.4,
    });
    this.addShophouse(74, 36, 89, 54, 7.8, 'west', 'TIỆM TẠP HÓA', {
      signStyle: 'lightbox',
      storefront: true,
      shopWidth: 4.6,
    });

    this.addStreetLamp(43.4, -18, -Math.PI / 2, true, false);
    this.addStreetLamp(68.6, 2, Math.PI / 2, true, true);
    this.addStreetLamp(43.4, 42, -Math.PI / 2, true, false);
    this.addStreetLamp(68.6, 54, Math.PI / 2, false, false);

    this.addPuddle(56, 20, 6.4, 3.4);
    this.addPuddle(50, 44, 4.2, 2.6);
    this.addPuddle(62, -18, 3.8, 2.2);

    this.addSupplyCrate(44.8, 48.6, 'crossroads-supply', 'HÒM TIẾP TẾ', false, {
      kind: 'ammo',
      amount: 45,
    });
    this.addCover(44, 22, 68, 28);
    this.addCover(46, -18, 70, -10);

    this.spawnPoints.crossroads.push(
      new THREE.Vector3(48, 0, 8),
      new THREE.Vector3(64, 0, -14),
      new THREE.Vector3(64, 0, 30),
      new THREE.Vector3(50, 0, 46),
      new THREE.Vector3(72, 0, 16),
    );
    this.patrolRoutes.crossroads.push(
      new THREE.Vector3(56, 0, -18),
      new THREE.Vector3(56, 0, 4),
      new THREE.Vector3(64, 0, 22),
      new THREE.Vector3(50, 0, 44),
      new THREE.Vector3(50, 0, 20),
      new THREE.Vector3(56, 0, -18),
    );
  }

  private addFloodlight(x: number, z: number, height: number, targetX: number, targetZ: number): void {
    this.cylinder(0.14, height, this.mats.concrete, x, height / 2, z);
    this.box(0.72, 0.32, 0.56, this.mats.dark, x, height, z);
    const lens = this.box(0.5, 0.2, 0.04, this.mats.white, x, height, z + 0.3, 0, false, false);
    lens.visible = true;
    const target = new THREE.Object3D();
    target.position.set(targetX, 0, targetZ);
    this.root.add(target);
    const light = new THREE.SpotLight(0xd6e6ff, 150, 36, 0.58, 0.55, 1.5);
    light.position.set(x, height - 0.1, z);
    light.target = target;
    this.root.add(light);
    const cone = this.createLightCone(0xa8ccff, 0.11, height * 0.82, 3.2);
    cone.mesh.position.set(x, height * 0.58, z);
    this.root.add(cone.mesh);
    this.sphere(0.13, this.mats.bulb, x, height - 0.16, z);
    this.addCollider(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, height, 'floodlight');
  }

  private addWatchtower(x: number, z: number, rotY: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.root.add(group);
    const addLocal = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      px: number,
      py: number,
      pz: number,
      sx: number,
      sy: number,
      sz: number,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocal(this.unitBox, this.mats.dark, sx * 1.35, 1.9, sz * 1.35, 0.14, 3.8, 0.14);
      }
    }
    for (const y of [1.4, 2.7]) {
      addLocal(this.unitBox, this.mats.dark, 0, y, 1.35, 2.8, 0.07, 0.07);
      addLocal(this.unitBox, this.mats.dark, 0, y, -1.35, 2.8, 0.07, 0.07);
      addLocal(this.unitBox, this.mats.dark, 1.35, y, 0, 0.07, 0.07, 2.8);
      addLocal(this.unitBox, this.mats.dark, -1.35, y, 0, 0.07, 0.07, 2.8);
    }
    addLocal(this.unitBox, this.mats.wood, 0, 3.85, 0, 3.4, 0.14, 3.4);
    addLocal(this.unitBox, this.mats.sandbag, 0, 4.2, 1.6, 3.3, 0.55, 0.34);
    addLocal(this.unitBox, this.mats.sandbag, 0, 4.2, -1.6, 3.3, 0.55, 0.34);
    addLocal(this.unitBox, this.mats.sandbag, 1.6, 4.2, 0, 0.34, 0.55, 3.3);
    addLocal(this.unitBox, this.mats.sandbag, -1.6, 4.2, 0, 0.34, 0.55, 3.3);
    addLocal(this.unitBox, this.mats.roof, 0, 5.75, 0, 4.1, 0.12, 4.1);
    for (const sx of [-1.7, 1.7]) {
      addLocal(this.unitBox, this.mats.dark, sx, 4.9, 0, 0.09, 1.7, 0.09);
    }
    addLocal(this.unitCylinder, this.mats.dark, 1.35, 3.1, 1.35, 0.04, 1.5, 0.04);
    const bulb = new THREE.Mesh(this.unitSphere, this.mats.redBulb);
    bulb.scale.setScalar(0.09);
    bulb.position.set(0, 5.95, 1.6);
    group.add(bulb);
    group.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(group);
    this.addCollider(box.min.x, box.min.z, box.max.x, box.max.z, 0, 5.9, 'watchtower');
    this.addBuildingFootprint(box.min.x, box.min.z, box.max.x, box.max.z, 'cover');
  }

  private buildOutpost(): void {
    this.tiledPlane(62, 44, this.mats.concrete, -12, 67, 3, 3, 0.032);

    this.addSandbagWall(-42, 47.5, -8, 47.5, 4);
    this.addSandbagWall(0, 47.5, 18, 47.5, 4);
    this.addSandbagWall(18.4, 47.5, 18.4, 84, 4);
    this.addSandbagWall(-42.4, 47.5, -42.4, 84, 4);
    this.addSandbagWall(-42, 84, -8, 84, 3);
    this.addSandbagWall(0, 84, 18, 84, 3);

    this.addTent(-26, 60, 9, 7, 0, true);
    this.addTent(7, 69, 10.5, 8, 0.08, false);
    this.addTent(-30, 80, 7.5, 6, -0.18, true);

    this.addSupplyCrate(-16, 78, 'outpost-ammo', 'HÒM TIẾP TẾ', false, { kind: 'ammo', amount: 60 });
    this.addSupplyCrate(4, 53.5, 'outpost-medical', 'HÒM Y TẾ', false, { kind: 'medkit', amount: 2 });
    this.addSupplyCrate(14, 80, 'outpost-salvage', 'HÒM PHẾ LIỆU', false, {
      kind: 'salvage',
      amount: 120,
    });

    this.addGenerator('outpost-generator', 13.5, 57.5, -0.5);

    this.addFloodlight(-36, 51, 8.4, -4, 66);
    this.addFloodlight(14.5, 51.5, 8.4, 0, 70);
    this.addFloodlight(-36, 82, 8.4, -8, 68);
    this.addFloodlight(13, 82.5, 8.4, 4, 72);

    this.addWatchtower(-38.4, 50.4, 0.4);
    this.addWatchtower(15.4, 81.2, -0.5);
    this.addTruck(-20, 72, -Math.PI / 2 + 0.12);
    this.addAmbulance(2, 59, Math.PI + 0.25);

    this.addSign('TRẠM QUÂN Y', -26, 3.2, 56.4, Math.PI, 4.2, 0.95, 'military', {
      background: '#c9c3a8',
      foreground: '#8c1d18',
    }, true, 0xdfe9ff);
    this.addSign('KHU TIẾP TẾ', 7, 3.5, 64.9, Math.PI, 4.8, 1.0, 'stencil', {
      background: '#233229',
      foreground: '#d9d6b8',
    }, false);
    this.addSign('TRẠM TRANG BỊ', -4, 3.2, 62.9, Math.PI, 4.0, 0.9, 'neon', {
      background: '#03100e',
      foreground: '#8bffe8',
      glow: '#22d9b8',
    }, false);

    for (let i = 0; i < 8; i++) {
      this.addCrateInstance(-40 + i * 1.0, 0.3, 63 + (i % 2) * 0.8, i * 0.2, 0.6, false);
    }
    for (let i = 0; i < 5; i++) {
      this.addStool(-2 + i * 1.4, 74, i % 2 === 0 ? 0x2a4f9a : 0xa9322d, i * 0.5);
    }
    for (const [x, z] of [
      [-40, 56],
      [16, 68],
      [-24, 50.8],
    ] as const) {
      this.addMotorbike(x, z, 0.4, 0x38434f);
    }
    this.addPuddle(-10, 60, 3.2, 2.0);
    this.addPuddle(6, 78, 2.4, 1.5);

    this.spawnPoints.outpost.push(
      new THREE.Vector3(-34, 0, 56),
      new THREE.Vector3(12, 0, 62),
      new THREE.Vector3(-16, 0, 82),
      new THREE.Vector3(6, 0, 50),
    );
    this.patrolRoutes.outpost.push(
      new THREE.Vector3(-32, 0, 56),
      new THREE.Vector3(12, 0, 56),
      new THREE.Vector3(12, 0, 80),
      new THREE.Vector3(-32, 0, 80),
      new THREE.Vector3(-32, 0, 56),
    );
  }

  private buildOuterSilhouettes(): void {
    const rng = (index: number): number => {
      const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    };
    const silhouetteMaterial = this.mats.silhouette;
    const windowMaterial = new THREE.MeshBasicMaterial({
      color: 0xd6a45e,
      transparent: true,
      opacity: 0.35,
      toneMapped: false,
    });
    for (let i = 0; i < 30; i++) {
      const angle = (i / 30) * Math.PI * 2 + rng(i) * 0.16;
      const radius = 102 + rng(i + 40) * 26;
      const x0 = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const width = 9 + rng(i + 80) * 15;
      const depth = 9 + rng(i + 120) * 16;
      const height = 9 + rng(i + 160) * 34;
      const rotY = rng(i + 200) * 0.6;
      // Keep the procedural skyline clear of the hand-built UTH campus
      // (world x 33.4..86.6, z -84..-28) so no silhouette block pierces it.
      const absC = Math.abs(Math.cos(rotY));
      const absS = Math.abs(Math.sin(rotY));
      const hx = 0.5 * (width * absC + depth * absS);
      const hz = 0.5 * (width * absS + depth * absC);
      let x = x0;
      if (x + hx > 32.5 && x - hx < 87.5 && z + hz > -85.0 && z - hz < -27.0) {
        x = 87.5 + hx + 0.6;
      }
      const building = new THREE.Mesh(this.unitBox, silhouetteMaterial);
      building.scale.set(width, height, depth);
      building.position.set(x, height / 2, z);
      building.rotation.y = rotY;
      this.root.add(building);
      if (rng(i + 240) > 0.45) {
        const rows = Math.max(1, Math.floor(height / 5));
        for (let row = 0; row < rows; row++) {
          if (rng(i * 10 + row) > 0.6) continue;
          const pane = new THREE.Mesh(this.unitPlane, windowMaterial);
          pane.scale.set(0.9, 1.2, 1);
          pane.position.set(
            x - Math.cos(angle) * (depth * 0.5 + 0.02),
            3 + row * 4.2,
            z - Math.sin(angle) * (depth * 0.5 + 0.02),
          );
          pane.lookAt(0, pane.position.y, 0);
          this.root.add(pane);
        }
      }
    }
    const towerMaterial = this.mats.dark;
    this.box(1.2, 42, 1.2, towerMaterial, -84, 21, -118, 0, false, false);
    for (const y of [16, 26, 36]) {
      this.box(6.5, 0.4, 0.4, towerMaterial, -84, y, -118, 0, false, false);
      this.box(0.4, 0.4, 6.5, towerMaterial, -84, y, -118, 0, false, false);
    }
    this.sphere(0.35, this.mats.redBulb, -84, 42.4, -118);
  }

  private buildBoundary(): void {
    const wallMaterial = this.mats.roof;
    const baseMaterial = this.mats.concrete;
    const segments: Array<[number, number, number, number, number]> = [
      [0, -90, 180, 1.2, 0],
      [0, 90, 180, 1.2, 0],
      [-90, 0, 1.2, 180, 0],
      [90, 0, 1.2, 180, 0],
    ];
    for (const [x, z, width, depth] of segments) {
      this.box(width, 1.1, depth, baseMaterial, x, 0.55, z, 0, false, true);
      this.box(width, 6.4, depth, wallMaterial, x, 4.3, z, 0, true, true);
      this.box(width + 0.3, 0.2, depth + 0.3, this.mats.dark, x, 7.55, z, 0, false, false);
      const horizontal = width > depth;
      const count = Math.floor((horizontal ? width : depth) / 15);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count - 0.5;
        const px = horizontal ? x + t * width : x;
        const pz = horizontal ? z : z + t * depth;
        const stripe = new THREE.Mesh(this.unitPlane, this.mats.warning);
        stripe.scale.set(3.2, 0.8, 1);
        stripe.position.set(
          px + (horizontal ? 0 : x > 0 ? -0.62 : 0.62),
          2.3,
          pz + (horizontal ? z > 0 ? -0.62 : 0.62 : 0),
        );
        stripe.rotation.y = horizontal ? (z > 0 ? Math.PI : 0) : x > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.root.add(stripe);
      }
    }
    this.addCollider(-90.6, -90.6, 90.6, -89.4, 0, 8, 'boundary');
    this.addCollider(-90.6, 89.4, 90.6, 90.6, 0, 8, 'boundary');
    this.addCollider(-90.6, -90.6, -89.4, 90.6, 0, 8, 'boundary');
    this.addCollider(89.4, -90.6, 90.6, 90.6, 0, 8, 'boundary');

    for (const [x, z] of [
      [-88.5, -88.5],
      [88.5, -88.5],
      [-88.5, 88.5],
      [88.5, 88.5],
    ] as const) {
      this.cylinder(0.22, 10.5, this.mats.dark, x, 5.25, z);
      this.box(1.4, 0.5, 1.4, this.mats.dark, x, 10.2, z);
      this.sphere(0.2, this.mats.redBulb, x, 10.7, z);
      this.addCollider(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 10.5, 'boundary-post');
    }
    this.addSign('KHU VỰC CÁCH LY', 0, 4.4, 89.2, Math.PI, 9.5, 1.3, 'military', {
      background: '#d6c28a',
      foreground: '#7d1714',
      subtext: 'KHÔNG VƯỢT RÀO - NGUY HIỂM SINH HỌC',
    }, true, 0xff5a3c);
    this.addSign('KHU VỰC CÁCH LY', 0, 4.4, -89.2, 0, 9.5, 1.3, 'military', {
      background: '#d6c28a',
      foreground: '#7d1714',
    }, false);
    this.addSign('KHU VỰC CÁCH LY', -89.2, 4.4, 0, Math.PI / 2, 9.5, 1.3, 'military', {
      background: '#d6c28a',
      foreground: '#7d1714',
    }, false);
    this.addSign('KHU VỰC CÁCH LY', 89.2, 4.4, 0, -Math.PI / 2, 9.5, 1.3, 'military', {
      background: '#d6c28a',
      foreground: '#7d1714',
    }, false);
  }

  // ---------------------------------------------------------------------------
  // Spawn data
  // ---------------------------------------------------------------------------

  private populateSpawnData(): void {
    this.spawnPoints.outer.push(
      new THREE.Vector3(-84, 0, -84),
      new THREE.Vector3(84, 0, -88),
      new THREE.Vector3(-84, 0, 84),
      new THREE.Vector3(84, 0, 84),
      new THREE.Vector3(0, 0, -86),
      new THREE.Vector3(-86, 0, 0),
      new THREE.Vector3(86, 0, 0),
    );
    this.patrolRoutes.outer.push(
      new THREE.Vector3(-84, 0, -84),
      new THREE.Vector3(-84, 0, 84),
      new THREE.Vector3(84, 0, 84),
      new THREE.Vector3(88, 0, 84),
      new THREE.Vector3(88, 0, -88),
      new THREE.Vector3(-84, 0, -88),
      new THREE.Vector3(-84, 0, -84),
    );
  }

  // ---------------------------------------------------------------------------
  // Public queries used by the player, weapons, enemies and UI
  // ---------------------------------------------------------------------------

  getZoneAt(x: number, z: number): ZoneInfo {
    for (const zone of this.zones) {
      if (zone.id === 'outer') continue;
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) return zone;
    }
    return this.zones[this.zones.length - 1];
  }

  getZoneById(id: ZoneId): ZoneInfo {
    return this.zones.find((zone) => zone.id === id) ?? this.zones[this.zones.length - 1];
  }

  getSpawnPoints(zone: ZoneId): THREE.Vector3[] {
    return this.spawnPoints[zone];
  }

  getPatrolRoute(zone: ZoneId): THREE.Vector3[] {
    return this.patrolRoutes[zone];
  }

  getRandomSpawnPoint(zone: ZoneId, rng: () => number = Math.random): THREE.Vector3 {
    const points = this.spawnPoints[zone];
    if (points.length === 0) return new THREE.Vector3(0, 0, 0);
    const base = points[Math.floor(rng() * points.length) % points.length];
    const candidate = new THREE.Vector3(
      base.x + (rng() - 0.5) * 2.4,
      0,
      base.z + (rng() - 0.5) * 2.4,
    );
    for (let attempt = 0; attempt < 6; attempt++) {
      const x = candidate.x + (rng() - 0.5) * 2.5;
      const z = candidate.z + (rng() - 0.5) * 2.5;
      if (!this.isCircleBlocked(x, z, 0.6, 0)) {
        candidate.set(x, 0, z);
        break;
      }
    }
    return candidate;
  }

  getCoverPoints(): THREE.Vector3[] {
    return this.coverRegions.map(
      (region) => new THREE.Vector3((region.minX + region.maxX) / 2, 0, (region.minZ + region.maxZ) / 2),
    );
  }

  getMinimapData(): MinimapData {
    return {
      buildings: this.buildings,
      zones: this.zones,
      roads: this.roads,
    };
  }

  getInteractable(id: string): Interactable | undefined {
    return this.interactables.find((item) => item.id === id);
  }

  getInteractables(): Interactable[] {
    return this.interactables;
  }

  findInteractable(position: THREE.Vector3, maxDistance = 1.2): Interactable | null {
    let best: Interactable | null = null;
    let bestDistance = Infinity;
    for (const item of this.interactables) {
      if (!item.active) continue;
      const dx = item.position.x - position.x;
      const dz = item.position.z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance <= item.radius + maxDistance && Math.abs(item.position.y - position.y) < 3.2 && distance < bestDistance) {
        best = item;
        bestDistance = distance;
      }
    }
    return best;
  }

  setInteractableActive(id: string, active: boolean): void {
    const item = this.getInteractable(id);
    if (!item) return;
    item.active = active;
    if (item.highlight) item.highlight.visible = active;
    if (item.light) {
      if (item.type === 'generator') {
        item.light.intensity = active ? 9 : 0;
      } else if (item.type === 'crate') {
        item.light.intensity = active ? 17 : 0;
      } else if (item.type === 'armory') {
        item.light.intensity = active ? 18 : 0;
      }
    }
    if (item.type === 'generator' && item.object) {
      const indicator = item.object.userData.indicatorMaterial as THREE.MeshBasicMaterial | undefined;
      if (indicator) {
        indicator.color.set(active ? new THREE.Color(0.35, 4.2, 1.2) : new THREE.Color(4.0, 0.18, 0.12));
      }
    }
  }

  spawnSupplyDrop(id: string, x: number, z: number, kind: string, amount: number): Interactable {
    const existing = this.getInteractable(id);
    if (existing) this.removeInteractable(id);
    return this.addSupplyCrate(
      x,
      z,
      id,
      kind === 'medkit' ? 'HÒM Y TẾ' : kind === 'salvage' ? 'HÒM PHẾ LIỆU' : 'HÒM TIẾP TẾ',
      true,
      { kind, amount },
    );
  }

  removeInteractable(id: string): void {
    const index = this.interactables.findIndex((item) => item.id === id);
    if (index < 0) return;
    const [item] = this.interactables.splice(index, 1);
    if (item.object) this.root.remove(item.object);
    if (item.highlight) this.root.remove(item.highlight);
    if (item.light) item.light.intensity = 0;
  }

  // ---------------------------------------------------------------------------
  // Collision and ray queries
  // ---------------------------------------------------------------------------

  private queryColliders(minX: number, minZ: number, maxX: number, maxZ: number): BoxCollider[] {
    const seen = new Set<BoxCollider>();
    const result: BoxCollider[] = [];
    const x0 = Math.floor(minX / 8);
    const z0 = Math.floor(minZ / 8);
    const x1 = Math.floor(maxX / 8);
    const z1 = Math.floor(maxZ / 8);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const bucket = this.hash.get(`${x},${z}`);
        if (!bucket) continue;
        for (const collider of bucket) {
          if (seen.has(collider)) continue;
          seen.add(collider);
          result.push(collider);
        }
      }
    }
    return result;
  }

  isCircleBlocked(x: number, z: number, radius: number, feetY: number): boolean {
    const near = this.queryColliders(x - radius, z - radius, x + radius, z + radius);
    for (const collider of near) {
      if (collider.maxY <= feetY + 0.5) continue;
      if (collider.minY >= feetY + 1.7) continue;
      const closestX = Math.max(collider.minX, Math.min(x, collider.maxX));
      const closestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  collideCircle(position: THREE.Vector3, radius: number, height = 1.75): void {
    const near = this.queryColliders(
      position.x - radius - 0.5,
      position.z - radius - 0.5,
      position.x + radius + 0.5,
      position.z + radius + 0.5,
    );
    for (const collider of near) {
      if (collider.maxY <= position.y + 0.5) continue;
      if (collider.minY >= position.y + height) continue;
      const closestX = Math.max(collider.minX, Math.min(position.x, collider.maxX));
      const closestZ = Math.max(collider.minZ, Math.min(position.z, collider.maxZ));
      const dx = position.x - closestX;
      const dz = position.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq >= radius * radius) continue;
      if (distSq > 1e-8) {
        const distance = Math.sqrt(distSq);
        const push = radius - distance;
        position.x += (dx / distance) * push;
        position.z += (dz / distance) * push;
      } else {
        const left = position.x - collider.minX;
        const right = collider.maxX - position.x;
        const back = position.z - collider.minZ;
        const front = collider.maxZ - position.z;
        const minimum = Math.min(left, right, back, front);
        if (minimum === left) position.x = collider.minX - radius;
        else if (minimum === right) position.x = collider.maxX + radius;
        else if (minimum === back) position.z = collider.minZ - radius;
        else position.z = collider.maxZ + radius;
      }
    }
  }

  /**
   * Pushes a circle out of every overlapping box collider and reports the
   * accumulated contact normal so moving vehicles can slide along walls,
   * lose speed on impact and never get stuck inside geometry.
   */
  collideCircleWithNormal(
    position: THREE.Vector3,
    radius: number,
    height = 1.6,
    ignoreTag = '',
  ): CircleHit {
    const near = this.queryColliders(
      position.x - radius - 0.5,
      position.z - radius - 0.5,
      position.x + radius + 0.5,
      position.z + radius + 0.5,
    );
    let nx = 0;
    let nz = 0;
    let depth = 0;
    for (const collider of near) {
      if (ignoreTag && collider.tag === ignoreTag) continue;
      if (collider.maxY <= position.y + 0.45) continue;
      if (collider.minY >= position.y + height) continue;
      const closestX = Math.max(collider.minX, Math.min(position.x, collider.maxX));
      const closestZ = Math.max(collider.minZ, Math.min(position.z, collider.maxZ));
      let dx = position.x - closestX;
      let dz = position.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq >= radius * radius) continue;
      let pushX = 0;
      let pushZ = 0;
      let push = 0;
      if (distSq > 1e-8) {
        const distance = Math.sqrt(distSq);
        push = radius - distance;
        pushX = dx / distance;
        pushZ = dz / distance;
      } else {
        const left = position.x - collider.minX;
        const right = collider.maxX - position.x;
        const back = position.z - collider.minZ;
        const front = collider.maxZ - position.z;
        const minimum = Math.min(left, right, back, front);
        if (minimum === left) {
          pushX = -1;
          pushZ = 0;
          push = left + radius;
        } else if (minimum === right) {
          pushX = 1;
          pushZ = 0;
          push = right + radius;
        } else if (minimum === back) {
          pushX = 0;
          pushZ = -1;
          push = back + radius;
        } else {
          pushX = 0;
          pushZ = 1;
          push = front + radius;
        }
      }
      position.x += pushX * push;
      position.z += pushZ * push;
      nx += pushX * push;
      nz += pushZ * push;
      depth += push;
    }
    const len = Math.hypot(nx, nz);
    if (len > 1e-6) {
      nx /= len;
      nz /= len;
      return { hit: true, nx, nz, depth };
    }
    return { hit: false, nx: 0, nz: 0, depth };
  }

  groundHeightAt(x: number, z: number, feetY: number, stepHeight = 0.55): number {
    let best = 0;
    for (const platform of this.platforms) {
      if (x < platform.minX - 0.18 || x > platform.maxX + 0.18) continue;
      if (z < platform.minZ - 0.18 || z > platform.maxZ + 0.18) continue;
      if (platform.y <= feetY + stepHeight && platform.y > best) best = platform.y;
    }
    for (const ramp of this.ramps) {
      if (x < ramp.minX || x > ramp.maxX || z < ramp.minZ || z > ramp.maxZ) continue;
      const t =
        ramp.axis === 'x'
          ? (x - ramp.minX) / Math.max(0.0001, ramp.maxX - ramp.minX)
          : (z - ramp.minZ) / Math.max(0.0001, ramp.maxZ - ramp.minZ);
      const y = ramp.y0 + (ramp.y1 - ramp.y0) * Math.max(0, Math.min(1, t));
      if (y <= feetY + stepHeight && y > best) best = y;
    }
    return best;
  }

  private intersectAabb(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    box: BoxCollider,
    maxDistance: number,
  ): { distance: number; normal: THREE.Vector3 } | null {
    let tmin = 0.0001;
    let tmax = maxDistance;
    let hitAxis = 1;
    let hitSign = 1;
    const axes: Array<[number, number, number, number]> = [
      [origin.x, direction.x, box.minX, box.maxX],
      [origin.y, direction.y, box.minY, box.maxY],
      [origin.z, direction.z, box.minZ, box.maxZ],
    ];
    for (let axis = 0; axis < 3; axis++) {
      const [o, d, min, max] = axes[axis];
      if (Math.abs(d) < 1e-8) {
        if (o < min || o > max) return null;
        continue;
      }
      let t1 = (min - o) / d;
      let t2 = (max - o) / d;
      if (t1 > t2) {
        const temp = t1;
        t1 = t2;
        t2 = temp;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitAxis = axis;
        hitSign = d > 0 ? -1 : 1;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    const normal = new THREE.Vector3();
    if (hitAxis === 0) normal.set(hitSign, 0, 0);
    else if (hitAxis === 1) normal.set(0, hitSign, 0);
    else normal.set(0, 0, hitSign);
    return { distance: tmin, normal };
  }

  raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number, ignoreTag = ''): MapRayHit | null {
    const dir = direction.clone().normalize();
    let bestDistance = maxDistance + 1;
    let best: MapRayHit | null = null;
    const test = (collider: BoxCollider): void => {
      if (ignoreTag && collider.tag === ignoreTag) return;
      const hit = this.intersectAabb(origin, dir, collider, maxDistance);
      if (!hit || hit.distance >= bestDistance) return;
      bestDistance = hit.distance;
      best = {
        point: origin.clone().addScaledVector(dir, hit.distance),
        normal: hit.normal,
        distance: hit.distance,
        tag: collider.tag,
      };
    };
    for (const collider of this.colliders) test(collider);
    for (const collider of this.raycastExtras) test(collider);
    if (dir.y < -0.0001) {
      const t = -origin.y / dir.y;
      if (t > 0.001 && t < bestDistance && t <= maxDistance) {
        bestDistance = t;
        best = {
          point: new THREE.Vector3(origin.x + dir.x * t, 0, origin.z + dir.z * t),
          normal: new THREE.Vector3(0, 1, 0),
          distance: t,
          tag: 'ground',
        };
      }
    }
    return best;
  }

  lineBlocked(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const delta = to.clone().sub(from);
    const distance = delta.length();
    if (distance < 0.001) return false;
    delta.divideScalar(distance);
    const hit = this.raycast(from, delta, distance);
    return hit !== null && hit.distance < distance - 0.12;
  }

  // ---------------------------------------------------------------------------
  // Per-frame ambience
  // ---------------------------------------------------------------------------

  update(delta: number, elapsed: number): void {
    if (this.disposed) return;
    this.asphaltTime.value = elapsed;

    for (const sign of this.signs) {
      const isNeon = sign.speed > 1.5;
      let value: number;
      if (isNeon) {
        const slow = 0.5 + 0.5 * Math.sin(elapsed * sign.speed + sign.phase);
        const buzz = 0.5 + 0.5 * Math.sin(elapsed * (sign.speed * 5.7) + sign.phase * 2.3);
        value = 0.84 + slow * 0.14 + buzz * 0.08;
        if (Math.random() < 0.008) value *= 0.62;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(elapsed * sign.speed + sign.phase);
        value = 0.9 + wave * 0.12;
        if (Math.random() < 0.002) value *= 0.72;
      }
      sign.material.emissiveIntensity = sign.base * value;
      if (sign.light) sign.light.intensity = sign.lightBase * (0.68 + 0.32 * value);
    }

    for (const lamp of this.lamps) {
      let value = 0.94 + 0.06 * Math.sin(elapsed * 2.1 + lamp.phase);
      if (lamp.flicker) {
        value = 0.78 + 0.22 * Math.sin(elapsed * 13 + lamp.phase);
        if (Math.random() < 0.035) value *= 0.25;
      }
      if (lamp.light) lamp.light.intensity = 42 * Math.max(0.08, value);
      lamp.bulb.color.copy(lamp.bulbBase).multiplyScalar(0.55 + 0.55 * value);
      lamp.cone.uniforms.uTime.value = elapsed;
      lamp.cone.uniforms.uIntensity.value = lamp.coneBase * (0.55 + 0.5 * value);
      if (lamp.pool) {
        const material = lamp.pool.material as THREE.MeshBasicMaterial;
        material.opacity = 0.06 + 0.1 * value;
      }
    }

    for (const wire of this.wires) {
      const attribute = wire.geometry.getAttribute('position') as THREE.BufferAttribute;
      const array = attribute.array as Float32Array;
      const count = attribute.count;
      for (let i = 0; i < count; i++) {
        const t = i / Math.max(1, count - 1);
        const bend = Math.sin(Math.PI * t);
        array[i * 3] = wire.base[i * 3] + Math.sin(elapsed * 1.25 + wire.phase + t * 3.1) * wire.amplitude * bend;
        array[i * 3 + 1] = wire.base[i * 3 + 1] + Math.cos(elapsed * 1.5 + wire.phase + t * 2.4) * wire.amplitude * 1.6 * bend;
        array[i * 3 + 2] = wire.base[i * 3 + 2] + Math.cos(elapsed * 1.1 + wire.phase + t * 2.8) * wire.amplitude * bend;
      }
      attribute.needsUpdate = true;
    }

    for (const beacon of this.beacons) {
      const angle = elapsed * beacon.speed + beacon.phase;
      beacon.target.position.set(
        beacon.origin.x + Math.cos(angle) * 13,
        beacon.origin.y - 5.5,
        beacon.origin.z + Math.sin(angle) * 13,
      );
      const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(angle * 4));
      beacon.light.intensity = 65 * pulse;
      if (beacon.dome.color.r > 2) {
        beacon.dome.color.setRGB(0.5 + 4.5 * pulse, 0.12 + 0.2 * pulse, 0.08 + 0.08 * pulse);
      } else {
        beacon.dome.color.setRGB(0.5 + 4.5 * pulse, 0.25 + 1.3 * pulse, 0.08 + 0.1 * pulse);
      }
    }

    const beaconPulse = 0.72 + 0.28 * Math.sin(elapsed * 3.4);
    this.supplyBeaconMaterial.color.setRGB(5 * beaconPulse, 2.4 * beaconPulse, 0.65 * beaconPulse);

    for (const item of this.interactables) {
      if (!item.highlight) continue;
      const material = item.highlight.material as THREE.MeshBasicMaterial;
      if (!item.active) {
        material.opacity = 0;
        continue;
      }
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.6 + item.position.x * 0.7 + item.position.z * 0.3);
      const boost = item.type === 'helipad' ? 0.5 : 1;
      material.opacity = (0.22 + 0.34 * pulse) * boost;
      const scale = 1 + 0.045 * pulse;
      item.highlight.scale.set(scale, scale, 1);
      if (item.light && item.type !== 'generator') {
        item.light.intensity = (item.type === 'crate' ? 17 : 18) * (0.78 + 0.22 * pulse);
      }
    }

    if (delta > 100) {
      // Guard against tab-switch spikes corrupting animated uniforms.
      this.asphaltTime.value = elapsed % 1000;
    }
  }

  // ---------------------------------------------------------------------------
  // UTH campus (02 Vo Oanh) — GLB landmark + instanced props, lights, colliders
  // ---------------------------------------------------------------------------

  private async buildUthCampus(): Promise<void> {
    if (this.disposed) return;
    const loader = new GLTFLoader();
    let gltf: GLTF | null = null;
    try {
      const [loaded, response] = await Promise.all([
        loader.loadAsync('./models/env/uth_campus_detail.glb'),
        fetch('./models/env/uth_campus_meta.json'),
      ]);
      gltf = loaded;
      if (!response.ok) throw new Error(`meta HTTP ${response.status}`);
      const meta = (await response.json()) as UthMeta;
      if (this.disposed) {
        this.disposeUthGltf(gltf.scene);
        return;
      }

      const group = new THREE.Group();
      group.name = 'UTH_Campus_02_Vo_Oanh';
      group.position.set(meta.origin[0], meta.origin[1], meta.origin[2]);
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      const aniso = Math.min(8, this.engine.renderer.capabilities.getMaxAnisotropy());
      let atlasB: THREE.MeshStandardMaterial | null = null;

      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const material = mesh.material as THREE.MeshStandardMaterial;
        switch (material.name) {
          case 'UTH_AtlasA':
            material.emissiveIntensity = 1.4;
            material.envMapIntensity = 0.72;
            break;
          case 'UTH_AtlasB':
            material.emissiveIntensity = 1.4;
            material.envMapIntensity = 0.72;
            atlasB = material;
            break;
          case 'UTH_RoofA': {
            const roof = material as THREE.MeshPhysicalMaterial;
            roof.clearcoat = 0.9;
            roof.clearcoatRoughness = 0.1;
            roof.envMapIntensity = 1.15;
            break;
          }
          case 'UTH_PoolWater': {
            const water = material as THREE.MeshPhysicalMaterial;
            water.roughness = 0.05;
            water.metalness = 0.25;
            water.clearcoat = 1;
            water.clearcoatRoughness = 0.04;
            water.envMapIntensity = 1.6;
            water.transparent = true;
            water.depthWrite = false;
            water.needsUpdate = true;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            mesh.renderOrder = 1;
            break;
          }
          case 'UTH_Glass':
            material.transparent = true;
            material.depthWrite = false;
            material.envMapIntensity = 1.2;
            mesh.castShadow = false;
            break;
          default:
            break;
        }
        material.needsUpdate = true;
        this.collectUthTextures(material, aniso);
      });

      group.add(scene);
      this.uthGroup = group;
      this.root.add(group);

      if (atlasB) this.createUthProps(group, meta, atlasB);
      for (const def of meta.lights.slice(0, 4)) {
        const light = new THREE.PointLight(new THREE.Color(def.color), def.intensity, def.distance, 2);
        light.name = `UTH_Light_${def.kind}`;
        light.position.set(def.pos[0], def.pos[1], def.pos[2]);
        group.add(light);
        this.uthLights.push(light);
      }
      this.registerUthCampus(meta);
    } catch (error) {
      if (gltf && this.uthGroup === null) this.disposeUthGltf(gltf.scene);
      if (!this.disposed) console.warn('[OpenMapBuilder] Unable to load UTH campus asset:', error);
    }
  }

  private collectUthTextures(material: THREE.MeshStandardMaterial, aniso: number): void {
    const physical = material as THREE.MeshPhysicalMaterial;
    const maps: Array<THREE.Texture | null | undefined> = [
      material.map,
      material.normalMap,
      material.roughnessMap,
      material.metalnessMap,
      material.emissiveMap,
      material.aoMap,
      physical.clearcoatMap,
      physical.clearcoatRoughnessMap,
      physical.clearcoatNormalMap,
    ];
    for (const map of maps) {
      if (!map || this.uthTextures.has(map)) continue;
      this.uthTextures.add(map);
      if (map.anisotropy !== aniso) {
        map.anisotropy = aniso;
        map.needsUpdate = true;
      }
    }
  }

  private disposeUthGltf(root: THREE.Object3D): void {
    const textures = new Set<THREE.Texture>();
    root.traverse((object) => {
      const holder = object as THREE.Mesh;
      if (holder.geometry) holder.geometry.dispose();
      const materials = Array.isArray(holder.material) ? holder.material : holder.material ? [holder.material] : [];
      for (const material of materials) {
        const std = material as THREE.MeshStandardMaterial;
        for (const map of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.emissiveMap, std.aoMap]) {
          if (map) textures.add(map);
        }
        material.dispose();
      }
    });
    for (const texture of textures) texture.dispose();
  }

  private createUthProps(group: THREE.Group, meta: UthMeta, material: THREE.MeshStandardMaterial): void {
    const palette = meta.palette_b as Record<string, UthRect>;
    const geometries = buildUthPropGeometries(palette);
    const kinds: UthPropKind[] = ['barrier', 'table', 'planter', 'lamp', 'bench', 'bike'];
    for (const kind of kinds) {
      const placements = UTH_PROPS[kind];
      const half = UTH_PROP_HALF[kind];
      const mesh = new THREE.InstancedMesh(geometries[kind], material, placements.length);
      mesh.name = `UTH_Props_${kind}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      placements.forEach((p, index) => {
        const scale = p.scale ?? 1;
        const rot = p.rot ?? 0;
        mesh.setMatrixAt(index, this.matrixAt(p.x, UTH_PROP_Y, p.z, rot, scale, scale, scale));
        // Yaw-aware AABB collider matching the prop's rotated footprint.
        const c = Math.abs(Math.cos(rot));
        const s = Math.abs(Math.sin(rot));
        const hx = (half[0] * c + half[1] * s) * scale;
        const hz = (half[0] * s + half[1] * c) * scale;
        const wx = meta.origin[0] + p.x;
        const wz = meta.origin[2] + p.z;
        const y0 = meta.origin[1];
        this.addCollider(wx - hx, wz - hz, wx + hx, wz + hz, y0, y0 + half[2] * scale, `uth-${kind}`);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }

  /** Colliders, walkable steps, minimap footprints/roads and ambient covers for UTH. */
  private registerUthCampus(meta: UthMeta): void {
    const ox = meta.origin[0];
    const oy = meta.origin[1];
    const oz = meta.origin[2];

    const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, tag: string): void => {
      this.addCollider(ox + Math.min(x0, x1), oz + Math.min(z0, z1), ox + Math.max(x0, x1), oz + Math.max(z0, z1), oy + y0, oy + y1, tag);
    };
    const platform = (x0: number, z0: number, x1: number, z1: number, y: number): void => {
      this.addPlatform(ox + Math.min(x0, x1), oz + Math.min(z0, z1), ox + Math.max(x0, x1), oz + Math.max(z0, z1), oy + y);
    };
    const footprint = (x0: number, z0: number, x1: number, z1: number, kind: BuildingFootprint['kind'] = 'building'): void => {
      this.addBuildingFootprint(ox + x0, oz + z0, ox + x1, oz + z1, kind);
    };
    const road = (x0: number, z0: number, x1: number, z1: number): void => {
      this.addRoad(ox + x0, oz + z0, ox + x1, oz + z1);
    };

    // ------------------------------------------------------------ perimeter wall + gates
    // Front wall segments (gaps at Gates 1, 2 and 3; pillars handled below).
    box(-26.4, 0.0, -19.69, 0.4, 0, 3.2, 'uth-wall');
    box(-16.09, 0.0, -3.825, 0.4, 0, 3.2, 'uth-wall');
    box(3.825, 0.0, 15.29, 0.4, 0, 3.2, 'uth-wall');
    box(19.51, 0.0, 26.4, 0.4, 0, 3.2, 'uth-wall');
    for (const gx of [-20.0, -16.4, 15.6, 19.2]) box(gx - 0.34, -0.09, gx + 0.34, 0.59, 0, 3.6, 'uth-gate-pillar');
    for (const gx of [-4.25, 4.25]) box(gx - 0.43, -0.13, gx + 0.43, 0.73, 0, 4.9, 'uth-gate-pillar');
    // Gate 2 bollards
    for (const gx of [-3.45, 3.45]) {
      for (const gz of [1.5, 3.1]) box(gx - 0.14, gz - 0.14, gx + 0.14, gz + 0.14, 0, 0.9, 'uth-bollard');
    }
    // West / east boundary walls
    box(-26.0, 0.35, -25.62, 16.5, 0, 2.4, 'uth-wall');
    box(-26.0, 43.5, -25.62, 56.0, 0, 2.4, 'uth-wall');
    box(25.62, 0.35, 26.0, 16.5, 0, 2.4, 'uth-wall');
    box(25.62, 43.5, 26.0, 56.0, 0, 2.4, 'uth-wall');
    // Back wall + Gate 4 pillars (clear opening x -9.59..-7.21)
    box(-26.4, 55.65, -9.9, 56.05, 0, 2.8, 'uth-wall');
    box(-6.9, 55.65, 26.4, 56.05, 0, 2.8, 'uth-wall');
    for (const gx of [-9.9, -6.9]) box(gx - 0.31, 55.51, gx + 0.31, 56.13, 0, 3.5, 'uth-gate-pillar');

    // ------------------------------------------------------------ front yard
    box(21.18, 10.98, 22.02, 11.82, 0, 3.0, 'uth-flagpole');
    box(-6.9, 1.15, -5.0, 2.85, 0, 3.0, 'uth-booth');
    // Motorbike shelter posts (roof is overhead, only the posts block)
    for (const px of [-24.85, -21.4, -17.6, -14.15]) {
      box(px - 0.18, 1.29, px + 0.18, 1.75, 0, 3.0, 'uth-shelter-post');
      box(px - 0.18, 7.57, px + 0.18, 8.03, 0, 2.7, 'uth-shelter-post');
    }
    box(-14.4, 8.92, -14.2, 9.16, 0, 2.4, 'uth-sign-post');
    // Nha 4
    box(19.5, 1.5, 25.5, 10.5, 0, 7.65, 'uth-nha4');
    // Stone kerb planters flanking the two lane mouths
    for (const sx of [-1, 1]) box(sx * 8.35 - 0.25, 12.6, sx * 8.35 + 0.25, 13.1, 0, 0.55, 'uth-planter');
    // Trash bins
    const bins: Array<[number, number]> = [
      [4.55, 12.3],
      [-5.2, 12.2],
      [14.35, 25.0],
      [-11.7, 41.6],
      [12.2, 44.2],
    ];
    for (const [bx, bz] of bins) box(bx - 0.3, bz - 0.3, bx + 0.3, bz + 0.3, 0, 0.95, 'uth-bin');

    // ------------------------------------------------------------ Hall A (Sanh A)
    box(-8.2, 13.95, -8.08, 17.42, 0, 8.2, 'uth-hall-a');
    box(8.08, 13.95, 8.2, 17.42, 0, 8.2, 'uth-hall-a');
    box(-8.2, 17.4, 8.2, 24.05, 0, 10.1, 'uth-hall-a');
    for (const cx of [-4.5, -1.5, 1.5, 4.5]) box(cx - 0.46, 14.74, cx + 0.46, 15.66, 0, 6.9, 'uth-column');
    // Podium steps + rear door step become walkable platforms.
    platform(-5.9, 12.55, 5.9, 13.05, 0.18);
    platform(-5.9, 13.05, 5.9, 13.55, 0.36);
    platform(-5.9, 13.55, 5.9, 17.42, 0.54);
    platform(-1.9, 24.0, 1.9, 24.95, 0.33);
    for (const sx of [-1, 1]) {
      const xa = Math.min(sx * 5.9, sx * 6.28);
      const xb = Math.max(sx * 5.9, sx * 6.28);
      box(xa, 12.55, xb, 13.05, 0, 0.32, 'uth-step-cheek');
      box(xa, 13.05, xb, 13.55, 0, 0.48, 'uth-step-cheek');
      box(xa, 13.55, xb, 17.42, 0, 0.72, 'uth-step-cheek');
      platform(xa, 12.55, xb, 13.05, 0.26);
      platform(xa, 13.05, xb, 13.55, 0.42);
      platform(xa, 13.55, xb, 17.42, 0.66);
    }

    // ------------------------------------------------------------ Khu B / Khu C
    box(-26.0, 16.5, -15.0, 43.5, 0, 14.4, 'uth-khu-bc');
    box(15.0, 16.5, 26.0, 43.5, 0, 14.4, 'uth-khu-bc');
    for (let k = 0; k <= 8; k++) {
      const zc = 16.5 + k * 3.375;
      box(-12.5, zc - 0.3, -12.08, zc + 0.3, 0, 14.4, 'uth-pier');
      box(12.08, zc - 0.3, 12.5, zc + 0.3, 0, 14.4, 'uth-pier');
    }

    // ------------------------------------------------------------ Khu F + outdoor stair
    box(-25.5, 46.0, -14.0, 55.8, 0, 22.0, 'uth-khu-f');
    // Switchback stair (east face): 11 flights of 1.76 m between landings A and B.
    const stairRise = 1.76;
    const landingA: [number, number] = [46.28, 47.25];
    const landingB: [number, number] = [49.55, 50.52];
    this.addRamp(ox - 14.0, oz + 45.4, ox - 12.4, oz + 46.3, oy + 0.06, oy + 0.3, 'z');
    for (let k = 1; k <= 11; k++) {
      const [z0, z1] = k % 2 === 0 ? landingA : landingB;
      platform(-14.0, z0, -12.4, z1, k * stairRise);
    }
    for (let k = 0; k <= 10; k++) {
      const y0 = k * stairRise;
      const y1 = (k + 1) * stairRise;
      if (k % 2 === 0) this.addRamp(ox - 14.0, oz + 47.25, ox - 12.4, oz + 49.55, oy + y0, oy + y1, 'z');
      else this.addRamp(ox - 14.0, oz + 47.25, ox - 12.4, oz + 49.55, oy + y1, oy + y0, 'z');
    }

    // ------------------------------------------------------------ Hall D (Sanh D) + canteen
    // Upper storeys / tower (elevated: the canteen and Gate 4 passage stay open).
    box(-10.5, 43.5, -5.4, 51.5, 4.6, 15.8, 'uth-hall-d');
    box(5.4, 43.5, 10.5, 51.5, 4.6, 15.8, 'uth-hall-d');
    box(-5.4, 43.5, 5.4, 50.5, 4.6, 24.6, 'uth-hall-d');
    box(-6.0, 42.9, 6.0, 51.1, 24.6, 26.5, 'uth-hall-d');
    // Solid ground-floor right core (basement / service)
    box(7.6, 43.5, 10.5, 51.5, 0, 15.8, 'uth-hall-d');
    // Gate 4 passage: west wall + partition x=-6.9 with doorway (z 46.2..48.4, h 2.4)
    box(-10.55, 43.5, -9.86, 56.0, 0, 4.3, 'uth-wall');
    box(-7.02, 43.5, -6.78, 46.2, 0, 4.3, 'uth-wall');
    box(-7.02, 48.4, -6.78, 56.0, 0, 4.3, 'uth-wall');
    box(-7.02, 46.2, -6.78, 48.4, 2.4, 4.3, 'uth-wall');
    // Canteen service counters along the partition
    box(-6.88, 44.15, -6.02, 46.02, 0, 1.1, 'uth-counter');
    box(-6.88, 48.58, -6.02, 50.9, 0, 1.1, 'uth-counter');
    // Canteen / tower ground columns
    const canteenColumns: Array<[number, number]> = [
      [-6.5, 43.88],
      [-3.1, 43.88],
      [0.3, 43.88],
      [3.3, 43.88],
      [-6.5, 51.2],
      [3.3, 51.2],
      [-3.1, 47.6],
      [0.3, 47.6],
    ];
    for (const [cx, cz] of canteenColumns) box(cx - 0.23, cz - 0.23, cx + 0.23, cz + 0.23, 0, 4.6, 'uth-column');
    // Vaulted canopy columns on the pool terrace
    box(-6.89, 54.2, -6.55, 54.54, 0, 4.2, 'uth-column');
    box(3.55, 54.2, 3.89, 54.54, 0, 4.2, 'uth-column');
    // Divider + cross wall enclosing the kitchen bay
    box(3.54, 43.5, 3.66, 46.8, 0, 4.6, 'uth-hall-d');
    box(3.54, 46.6, 7.6, 46.8, 0, 4.6, 'uth-hall-d');
    box(4.3, 50.4, 7.15, 51.3, 0, 1.65, 'uth-counter');
    // Basement ramp alcove: front wall + iron fence + side fence
    box(3.6, 43.42, 7.6, 43.66, 0, 2.1, 'uth-ramp-fence');
    box(3.87, 43.6, 4.03, 46.62, 0, 2.1, 'uth-ramp-fence');

    // ------------------------------------------------------------ central yard
    // Medical tents: canvas side walls + back wall + centre poles; front open.
    for (const cx of [-9.9, -5.6]) {
      box(cx - 1.96, 25.9, cx - 1.84, 31.52, 0, 2.15, 'uth-tent');
      box(cx + 1.84, 25.9, cx + 1.96, 31.52, 0, 2.15, 'uth-tent');
      box(cx - 1.96, 31.42, cx + 1.96, 31.54, 0, 2.15, 'uth-tent');
      box(cx - 0.05, 25.85, cx + 0.05, 25.95, 0, 3.2, 'uth-tent');
    }
    // Equipment container, crates, canopy posts
    box(-9.9, 34.2, -5.3, 36.8, 0, 2.9, 'uth-container');
    box(-9.68, 33.56, -8.92, 34.2, 0, 1.2, 'uth-container');
    box(-9.6, 33.34, -9.5, 33.44, 0, 2.9, 'uth-container');
    box(-5.7, 33.34, -5.6, 33.44, 0, 2.9, 'uth-container');
    // Generator + fuel tank
    box(-4.12, 36.1, -2.28, 37.1, 0, 1.55, 'uth-generator');
    box(-2.4, 36.73, -1.96, 37.17, 0, 0.65, 'uth-generator');
    // Swimming pool basin, outdoor shower, safety sign post
    box(13.6, 45.2, 24.2, 52.8, 0, 1.15, 'uth-pool');
    box(24.9, 44.15, 25.3, 44.55, 0, 2.3, 'uth-shower');
    box(12.04, 44.69, 12.22, 44.87, 0, 1.85, 'uth-sign-post');

    // ------------------------------------------------------------ minimap footprints + roads
    footprint(-26.0, 16.5, -15.0, 43.5); // Khu B
    footprint(15.0, 16.5, 26.0, 43.5); // Khu C
    footprint(-8.8, 13.9, 8.8, 24.05); // Hall A
    footprint(-10.5, 43.5, -5.4, 51.6); // Hall D left wing
    footprint(-5.4, 43.5, 5.4, 50.6); // Hall D tower
    footprint(5.4, 43.5, 10.5, 51.6); // Hall D right wing
    footprint(-25.5, 46.0, -14.0, 55.8); // Khu F
    footprint(-14.0, 45.4, -12.4, 50.6, 'cover'); // Khu F external stair
    footprint(19.5, 1.5, 25.5, 10.5); // Nha 4
    footprint(-25.05, 1.15, -13.95, 8.25, 'cover'); // bike shelter
    footprint(-6.9, 1.15, -5.0, 2.85, 'cover'); // guard booth
    footprint(-11.8, 25.9, -8.0, 31.5, 'stall'); // tent 1
    footprint(-7.5, 25.9, -3.7, 31.5, 'stall'); // tent 2
    footprint(-9.9, 34.2, -5.3, 36.8, 'cover'); // equipment container
    footprint(-4.4, 35.8, -2.0, 37.4, 'cover'); // generator pad
    footprint(13.6, 45.2, 24.2, 52.8, 'cover'); // swimming pool

    road(-12.5, 0.35, -8.2, 43.5); // west vehicle lane
    road(8.2, 0.35, 12.5, 43.5); // east vehicle lane
    road(-12.5, 24.0, 12.5, 43.5); // central school yard
    road(-3.8, 0.35, 3.8, 12.55); // Gate 2 axis to Hall A porch
    road(-9.9, 43.5, -6.9, 56.0); // Gate 4 passage

    // Ambient cover zones for AI / tactical overlays.
    this.addCover(ox - 26.0, oz + 16.5, ox - 15.0, oz + 43.5);
    this.addCover(ox + 15.0, oz + 16.5, ox + 26.0, oz + 43.5);
    this.addCover(ox - 8.8, oz + 13.9, ox + 8.8, oz + 24.05);
    this.addCover(ox - 10.5, oz + 43.5, ox + 10.5, oz + 51.6);
    this.addCover(ox - 25.5, oz + 46.0, ox - 14.0, oz + 55.8);
    this.addCover(ox + 19.5, oz + 1.5, ox + 25.5, oz + 10.5);
    this.addCover(ox - 11.8, oz + 25.9, ox - 3.7, oz + 31.5);
    this.addCover(ox - 9.9, oz + 34.2, ox - 5.3, oz + 36.8);
    this.addCover(ox - 4.4, oz + 35.8, ox - 2.0, oz + 37.4);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.engine.scene.remove(this.root);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.root.traverse((object) => {
      const holder = object as unknown as {
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };
      if ((object as THREE.InstancedMesh).isInstancedMesh) (object as THREE.InstancedMesh).dispose();
      if (holder.geometry) geometries.add(holder.geometry);
      if (holder.material) {
        if (Array.isArray(holder.material)) {
          for (const material of holder.material) materials.add(material);
        } else {
          materials.add(holder.material);
        }
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of this.uthTextures) texture.dispose();
    this.uthTextures.clear();
    for (const light of this.uthLights) {
      if (light.parent) light.parent.remove(light);
      light.dispose();
    }
    this.uthLights.length = 0;
    this.uthGroup = null;
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.signFrameMaterial.dispose();
    this.wireMaterial.dispose();
    this.supplyBeaconMaterial.dispose();
    this.root.clear();
    this.colliders.length = 0;
    this.interactables.length = 0;
    this.hash.clear();
    this.platforms.length = 0;
    this.ramps.length = 0;
    this.raycastExtras.length = 0;
    this.signs.length = 0;
    this.lamps.length = 0;
    this.wires.length = 0;
    this.beacons.length = 0;
  }
}
