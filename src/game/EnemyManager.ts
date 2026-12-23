import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { availableModels } from 'virtual:available-models';
import type { Engine } from './Engine';
import type { AudioManager, ZombieVoice } from './AudioManager';
import type { OpenMapBuilder } from './OpenMapBuilder';
import type { Player } from './Player';
import type { SettingsData } from './Settings';

export type EnemyKind = 'walker' | 'runner' | 'brute' | 'spitter' | 'stalker';
export type EnemyState = 'idle' | 'patrol' | 'investigate' | 'chase' | 'attack' | 'stagger' | 'dead';

export interface EnemySpawnOptions {
  boss?: boolean;
  healthMult?: number;
  speedMult?: number;
  damageMult?: number;
  patrol?: THREE.Vector3[];
  aggro?: boolean;
  knowsPlayer?: boolean;
}

export interface EnemyRayHit {
  enemy: EnemyEntity;
  distance: number;
  point: THREE.Vector3;
  headshot: boolean;
}

export interface EnemyCallbacks {
  onPlayerHit?: (damage: number, source: THREE.Vector3, kind: EnemyKind) => void;
  onEnemyKilled?: (enemy: EnemyEntity, headshot: boolean) => void;
  onEnemyDamaged?: (enemy: EnemyEntity, headshot: boolean, killed: boolean) => void;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  boss: boolean;
  voice: ZombieVoice;
  group: THREE.Group;
  modelRoot: THREE.Object3D;
  rig: ProceduralRig | null;
  mixer: THREE.AnimationMixer | null;
  actions: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    attack?: THREE.AnimationAction;
  };
  activeAction: 'idle' | 'walk' | 'attack' | null;
  attackActionPlaying: boolean;
  ownedMaterials: THREE.Material[];
  sharedTemplateMaterials: boolean;
  skinMaterial: THREE.MeshStandardMaterial | null;
  skinWetMaterial: THREE.MeshStandardMaterial | null;
  clothMaterial: THREE.MeshStandardMaterial | null;
  eyeMaterial: THREE.MeshBasicMaterial | null;
  contactShadow: THREE.Mesh | null;
  eyeBaseColor: THREE.Color;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  radius: number;
  height: number;
  eyeHeight: number;
  headRadius: number;
  health: number;
  maxHealth: number;
  damage: number;
  speed: number;
  baseSpeed: number;
  attackRange: number;
  attackWindup: number;
  attackDuration: number;
  attackCooldown: number;
  sightRange: number;
  prefersRange: boolean;
  enraged: boolean;
  state: EnemyState;
  stateTime: number;
  cooldown: number;
  windup: number;
  attackDidHit: boolean;
  growlTimer: number;
  staggerTime: number;
  staggerResist: number;
  loseTimer: number;
  lastKnown: THREE.Vector3;
  patrol: THREE.Vector3[];
  patrolIndex: number;
  aggro: boolean;
  losTimer: number;
  hasLos: boolean;
  stuckTimer: number;
  avoidTimer: number;
  avoidSign: number;
  deadTime: number;
  removeFlag: boolean;
  moveAmount: number;
  walkPhase: number;
  attackAnim: number;
  staggerAnim: number;
  hitFlash: number;
  strafeSign: number;
  strafeTimer: number;
  stepTimer: number;
  spawnTime: number;
}

interface ProceduralRig {
  torso: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  baseHunch: number;
  headBaseY: number;
  headTiltX: number;
  headTiltY: number;
  headTiltZ: number;
  scale: number;
}

interface ProceduralGeo {
  box: THREE.BoxGeometry;
  sphere: THREE.SphereGeometry;
  capsule: THREE.CapsuleGeometry;
  torso: THREE.LatheGeometry;
  torsoBulk: THREE.LatheGeometry;
  coat: THREE.LatheGeometry;
  collar: THREE.LatheGeometry;
  disc: THREE.CircleGeometry;
}

interface GltfTemplate {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  scale: number;
  yOffset: number;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
}

interface KindConfig {
  height: number;
  radius: number;
  health: number;
  speed: number;
  patrolSpeed: number;
  damage: number;
  attackRange: number;
  attackWindup: number;
  attackCooldown: number;
  attackDuration: number;
  sight: number;
  headRadius: number;
  voice: ZombieVoice;
  bulk: number;
  hunch: number;
  skinTint: number;
  clothMap: 'camo' | 'plaid' | 'none';
  clothColor: number;
  pantsColor: number;
  eyeColor: [number, number, number];
  prefersRange: boolean;
  staggerResist: number;
  xp: number;
}

const KIND_CONFIG: Record<EnemyKind, KindConfig> = {
  walker: {
    height: 1.82,
    radius: 0.42,
    health: 72,
    speed: 2.35,
    patrolSpeed: 1.05,
    damage: 11,
    attackRange: 1.68,
    attackWindup: 0.44,
    attackCooldown: 1.2,
    attackDuration: 0.78,
    sight: 26,
    headRadius: 0.2,
    voice: 'walker',
    bulk: 1,
    hunch: 0.14,
    skinTint: 0x9aa58c,
    clothMap: 'camo',
    clothColor: 0xffffff,
    pantsColor: 0x1c2024,
    eyeColor: [3.6, 0.45, 0.22],
    prefersRange: false,
    staggerResist: 1,
    xp: 20,
  },
  runner: {
    height: 1.72,
    radius: 0.37,
    health: 44,
    speed: 4.25,
    patrolSpeed: 1.6,
    damage: 8,
    attackRange: 1.5,
    attackWindup: 0.28,
    attackCooldown: 0.8,
    attackDuration: 0.56,
    sight: 32,
    headRadius: 0.185,
    voice: 'runner',
    bulk: 0.82,
    hunch: 0.26,
    skinTint: 0xb3a595,
    clothMap: 'plaid',
    clothColor: 0xffffff,
    pantsColor: 0x22201f,
    eyeColor: [4.2, 1.0, 0.2],
    prefersRange: false,
    staggerResist: 0.7,
    xp: 26,
  },
  brute: {
    height: 2.3,
    radius: 0.66,
    health: 270,
    speed: 1.82,
    patrolSpeed: 0.85,
    damage: 25,
    attackRange: 2.4,
    attackWindup: 0.62,
    attackCooldown: 1.75,
    attackDuration: 1.05,
    sight: 28,
    headRadius: 0.235,
    voice: 'brute',
    bulk: 1.5,
    hunch: 0.22,
    skinTint: 0x8d9a7d,
    clothMap: 'none',
    clothColor: 0x2c3127,
    pantsColor: 0x1c1e1a,
    eyeColor: [3.8, 0.8, 0.15],
    prefersRange: false,
    staggerResist: 2.4,
    xp: 95,
  },
  spitter: {
    height: 1.8,
    radius: 0.44,
    health: 58,
    speed: 2.15,
    patrolSpeed: 1.0,
    damage: 14,
    attackRange: 15,
    attackWindup: 0.42,
    attackCooldown: 2.55,
    attackDuration: 0.8,
    sight: 34,
    headRadius: 0.21,
    voice: 'spitter',
    bulk: 1.2,
    hunch: 0.1,
    skinTint: 0x8fae86,
    clothMap: 'none',
    clothColor: 0x33422d,
    pantsColor: 0x252b22,
    eyeColor: [2.4, 4.2, 0.7],
    prefersRange: true,
    staggerResist: 0.9,
    xp: 40,
  },
  stalker: {
    height: 1.74,
    radius: 0.36,
    health: 50,
    speed: 5.0,
    patrolSpeed: 1.9,
    damage: 14,
    attackRange: 1.58,
    attackWindup: 0.22,
    attackCooldown: 0.75,
    attackDuration: 0.5,
    sight: 36,
    headRadius: 0.185,
    voice: 'runner',
    bulk: 0.78,
    hunch: 0.34,
    skinTint: 0x76818c,
    clothMap: 'plaid',
    clothColor: 0x5e6670,
    pantsColor: 0x14161a,
    eyeColor: [4.8, 0.15, 0.3],
    prefersRange: false,
    staggerResist: 0.6,
    xp: 48,
  },
};

const BOSS_OVERRIDES: Partial<KindConfig> = {
  height: 3.12,
  radius: 0.95,
  health: 960,
  speed: 2.45,
  patrolSpeed: 1.1,
  damage: 34,
  attackRange: 3.05,
  attackWindup: 0.7,
  attackCooldown: 1.55,
  attackDuration: 1.15,
  sight: 44,
  headRadius: 0.32,
  staggerResist: 14,
  xp: 500,
};

export function getEnemyConfig(kind: EnemyKind): Readonly<KindConfig> {
  return KIND_CONFIG[kind];
}

export function getBossConfig(): Readonly<KindConfig> {
  return { ...KIND_CONFIG.brute, ...BOSS_OVERRIDES };
}

export function enemyXpValue(kind: EnemyKind, boss: boolean): number {
  return boss ? (BOSS_OVERRIDES.xp ?? 500) : KIND_CONFIG[kind].xp;
}

// ---------------------------------------------------------------------------
// Ray intersection helpers
// ---------------------------------------------------------------------------

function raySphere(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
  maxDistance: number,
): number | null {
  const ox = origin.x - center.x;
  const oy = origin.y - center.y;
  const oz = origin.z - center.z;
  const b = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sqrtDisc = Math.sqrt(disc);
  let t = -b - sqrtDisc;
  if (t < 0.02) t = -b + sqrtDisc;
  if (t < 0.02 || t > maxDistance) return null;
  return t;
}

function rayAabb(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  maxDistance: number,
): number | null {
  let tmin = 0.0001;
  let tmax = maxDistance;
  const check = (o: number, d: number, min: number, max: number): boolean => {
    if (Math.abs(d) < 1e-8) return o >= min && o <= max;
    let t1 = (min - o) / d;
    let t2 = (max - o) / d;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    return tmin <= tmax;
  };
  if (!check(origin.x, dir.x, minX, maxX)) return null;
  if (!check(origin.y, dir.y, minY, maxY)) return null;
  if (!check(origin.z, dir.z, minZ, maxZ)) return null;
  return tmin <= maxDistance ? tmin : null;
}

function wrapAngle(value: number): number {
  let result = value;
  while (result > Math.PI) result -= Math.PI * 2;
  while (result < -Math.PI) result += Math.PI * 2;
  return result;
}

function yawToTarget(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

function easeOutCubic(t: number): number {
  const f = 1 - Math.min(1, Math.max(0, t));
  return 1 - f * f * f;
}

// ---------------------------------------------------------------------------
// Procedural articulated enemy (fallback when no .glb is supplied)
// ---------------------------------------------------------------------------

function makeLatheGeometry(
  profile: ReadonlyArray<readonly [number, number]>,
  segments: number,
  phiStart = 0,
  phiLength = Math.PI * 2,
): THREE.LatheGeometry {
  const points = profile.map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(points, segments, phiStart, phiLength);
  // Normalise: height spans [0, 1] -> centred on the origin; radius 0.5 = full unit width.
  geometry.translate(0, -0.5, 0);
  return geometry;
}

// Profiles: x = radius as a fraction of full width (0.5 = full unit width), y = height fraction.
const TORSO_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.33, 0.0],
  [0.36, 0.1],
  [0.315, 0.3],
  [0.365, 0.5],
  [0.44, 0.72],
  [0.5, 0.88],
  [0.42, 0.955],
  [0.205, 1.0],
  [0.0, 1.0],
];
const TORSO_BULK_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.3, 0.0],
  [0.37, 0.12],
  [0.42, 0.34],
  [0.48, 0.56],
  [0.55, 0.78],
  [0.58, 0.9],
  [0.47, 0.965],
  [0.27, 1.0],
  [0.0, 1.0],
];
// Open-front partial lathe (opening centred on -Z, the character's front): tattered coat hem.
const COAT_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.5, 0.0],
  [0.475, 0.07],
  [0.455, 0.24],
  [0.43, 0.46],
  [0.385, 0.74],
  [0.35, 1.0],
];
const COAT_OPENING = 1.2;
const COAT_PHI_START = Math.PI + COAT_OPENING * 0.5;
const COAT_PHI_LENGTH = Math.PI * 2 - COAT_OPENING;
// Raised stand-up collar around the back/sides of the neck, open at the throat.
const COLLAR_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.3, 0.0],
  [0.345, 0.42],
  [0.48, 1.0],
];
const COLLAR_OPENING = 1.15;
const COLLAR_PHI_START = Math.PI + COLLAR_OPENING * 0.5;
const COLLAR_PHI_LENGTH = Math.PI * 2 - COLLAR_OPENING;

export function createProceduralGeo(): ProceduralGeo {
  // Shared unit geometries (scaled per body part; kept low-poly for crowds).
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sphereGeo = new THREE.SphereGeometry(0.5, 12, 9);
  const capsuleGeo = new THREE.CapsuleGeometry(0.5, 1, 3, 8);
  capsuleGeo.scale(1, 0.5, 1); // Unit bounding box (width 1, height 1, depth 1) with rounded caps.
  const discGeo = new THREE.CircleGeometry(0.5, 20);
  discGeo.rotateX(-Math.PI / 2);
  return {
    box: boxGeo,
    sphere: sphereGeo,
    capsule: capsuleGeo,
    torso: makeLatheGeometry(TORSO_PROFILE, 12),
    torsoBulk: makeLatheGeometry(TORSO_BULK_PROFILE, 12),
    coat: makeLatheGeometry(COAT_PROFILE, 12, COAT_PHI_START, COAT_PHI_LENGTH),
    collar: makeLatheGeometry(COLLAR_PROFILE, 10, COLLAR_PHI_START, COLLAR_PHI_LENGTH),
    disc: discGeo,
  };
}

export function buildProceduralEnemy(
  kind: EnemyKind,
  cfg: KindConfig,
  boss: boolean,
  textures: Engine['textures'],
  geo: ProceduralGeo,
): { root: THREE.Group; rig: ProceduralRig; materials: ProceduralMaterials } {
  const root = new THREE.Group();
  root.name = `ENEMY_${kind}${boss ? '_BOSS' : ''}`;
  const height = boss ? (BOSS_OVERRIDES.height ?? cfg.height) : cfg.height;
  const s = (height / 1.8) * (kind === 'runner' || kind === 'stalker' ? 0.985 : 1);
  const bulk = cfg.bulk;

  const isBrute = kind === 'brute'; // includes the boss (resolved to brute)
  const isLean = kind === 'runner' || kind === 'stalker';
  const isRunner = kind === 'runner';
  const isStalker = kind === 'stalker';
  const isSpitter = kind === 'spitter';
  const isBare = isBrute || isSpitter;

  // Per-spawn variation: silhouette diversity only (hitboxes stay driven by cfg).
  const frame = 0.93 + Math.random() * 0.14;
  const depthVar = 0.92 + Math.random() * 0.16;
  const limbVar = 0.95 + Math.random() * 0.1;
  const headTiltZ = (Math.random() - 0.5) * 0.34 * (isBrute ? 0.7 : 1);
  const headTiltY = (Math.random() - 0.5) * 0.3;
  const headTiltX = (Math.random() - 0.5) * 0.18;
  const humpSide: -1 | 1 = boss ? -1 : Math.random() < 0.5 ? -1 : 1;

  // Accessory rolls (kept light so the silhouette reads clearly at night).
  const wearRoll = Math.random();
  const wearHelmet = boss
    ? true
    : isSpitter
      ? false
      : isBrute
        ? wearRoll < 0.35
        : isLean
          ? wearRoll < 0.14
          : wearRoll < 0.4;
  const wearCap = !wearHelmet && !isSpitter && Math.random() < (isLean ? 0.5 : 0.4);
  const wearBackpack = boss ? true : Math.random() < (isBrute ? 0.45 : isRunner || isStalker ? 0.12 : isSpitter ? 0 : 0.34);
  const wearSatchel = boss ? true : !isSpitter && Math.random() < (isBrute ? 0.5 : 0.42);
  const hasCoat = boss
    ? true
    : Math.random() < (isBrute ? 0.95 : isSpitter ? 0.6 : isLean ? 0.72 : 0.85);
  const hasCollar = boss || isBrute ? true : Math.random() < (isSpitter ? 0.65 : 0.95);
  const hasPouch = boss || isBrute || Math.random() < 0.35;

  const skinMap = textures.createSkin();
  const clothMap =
    cfg.clothMap === 'camo' ? textures.createCamo() : cfg.clothMap === 'plaid' ? textures.createPlaid() : null;
  const clothBump = clothMap ?? skinMap;

  // Wet night-look PBR: glossy wet skin on head/shoulders/knuckles, damp cloth,
  // soaked boots and cold scrap metal that picks up the streetlights and lightning.
  const skinTint = new THREE.Color(cfg.skinTint);
  const wetTint = skinTint.clone().lerp(new THREE.Color(0xd0dccb), 0.12);
  const skin = new THREE.MeshStandardMaterial({
    map: skinMap,
    bumpMap: skinMap,
    bumpScale: 0.02,
    color: skinTint,
    roughness: 0.52,
    metalness: 0.04,
    envMapIntensity: 0.6,
  });
  const skinWet = new THREE.MeshStandardMaterial({
    map: skinMap,
    bumpMap: skinMap,
    bumpScale: 0.012,
    color: wetTint,
    roughness: 0.34,
    metalness: 0.07,
    envMapIntensity: 1.0,
  });
  const cloth = new THREE.MeshStandardMaterial({
    map: clothMap,
    bumpMap: clothBump,
    bumpScale: 0.024,
    color: clothMap ? cfg.clothColor : new THREE.Color(cfg.clothColor),
    roughness: 0.66,
    metalness: 0.03,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
  });
  const pants = new THREE.MeshStandardMaterial({
    bumpMap: skinMap,
    bumpScale: 0.014,
    color: cfg.pantsColor,
    roughness: 0.68,
    metalness: 0.04,
    envMapIntensity: 0.5,
  });
  const gear = new THREE.MeshStandardMaterial({
    bumpMap: skinMap,
    bumpScale: 0.03,
    color: 0x26221c,
    roughness: 0.5,
    metalness: 0.12,
    envMapIntensity: 0.7,
  });
  const metalPalette = [0x4b5a4d, 0x465056, 0x5a4f3c, 0x40474a];
  const metalTint = isBrute
    ? boss
      ? 0x3b4247
      : metalPalette[Math.floor(Math.random() * metalPalette.length)] ?? 0x4b5a4d
    : 0x4b5a4d;
  const metal = new THREE.MeshStandardMaterial({
    bumpMap: skinMap,
    bumpScale: 0.026,
    color: metalTint,
    roughness: 0.36,
    metalness: 0.72,
    envMapIntensity: 1.1,
  });
  const eye = new THREE.MeshBasicMaterial({
    color: new THREE.Color(cfg.eyeColor[0], cfg.eyeColor[1], cfg.eyeColor[2]),
    toneMapped: false,
    fog: false,
  });
  const materials: ProceduralMaterials = { skin, skinWet, cloth, pants, gear, metal, eye };

  const addPart = (
    parent: THREE.Object3D,
    material: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    geometry: THREE.BufferGeometry = geo.box,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Kind-specific proportions (runner/stalker: long arms & legs, narrow torso; brute/boss: massive frame).
  const legScale = isSpitter ? 0.93 : isLean ? 1.03 : 1;
  const armScale = (isStalker ? 1.18 : isRunner ? 1.1 : isBrute ? 1.03 : isSpitter ? 0.92 : 1) * limbVar;
  const legU = 0.42 * s * legScale * limbVar;
  const legL = 0.42 * s * legScale * limbVar;
  const footH = 0.065 * s;
  const hipY = legU + legL + footH;
  const torsoH = 0.56 * s;
  const torsoW = 0.46 * s * bulk * frame * (isLean ? 0.9 : 1);
  const torsoD = 0.26 * s * bulk * depthVar * (isLean ? 0.92 : 1);
  const shoulderX = torsoW * (isBare ? 0.56 : 0.5) + (isBare ? 0.02 : 0.04) * s * bulk;
  const armU = 0.29 * s * armScale;
  const armL = 0.29 * s * armScale;
  const armW = 0.115 * s * (0.78 + bulk * 0.3);
  const hipX = 0.108 * s * bulk;
  const legW = 0.162 * s * (0.76 + bulk * 0.28);
  const headR = cfg.headRadius * (boss ? height / cfg.height : 1);
  const neckW = headR * 1.18 + 0.015 * s * bulk;

  // Rounded pelvis / hips instead of a box.
  addPart(root, pants, torsoW * 0.86, 0.2 * s, torsoD * 1.0, 0, hipY + 0.01 * s, 0, 0, 0, 0, geo.sphere);

  // Torso group (pivot at hips so it can lean / lunge — unchanged rig contract).
  const torso = new THREE.Group();
  torso.position.set(0, hipY, 0);
  torso.rotation.x = cfg.hunch;
  root.add(torso);

  // Main torso: lathe profile with broad shoulders and a pinched waist (bulk profile for heavy kinds).
  const baseTorsoMat = isBare ? skin : cloth;
  addPart(torso, baseTorsoMat, torsoW, torsoH, torsoD * 1.04, 0, torsoH * 0.5, 0, 0, 0, 0, isBare ? geo.torsoBulk : geo.torso);

  // Thick wet waistband / belt (squashed lathe ring so it follows the torso curve).
  addPart(torso, gear, torsoW * 0.82, 0.085 * s, torsoD * 1.08, 0, torsoH * 0.075, 0, 0, 0, 0, geo.torso);

  // Asymmetric hunched shoulder mass / brute hump (wet skin catches streetlights & lightning).
  if (isBrute) {
    const hump = boss ? 1.12 : 1;
    addPart(
      torso,
      skinWet,
      torsoW * 0.68 * hump,
      torsoH * 0.48 * hump,
      torsoD * 1.28,
      humpSide * torsoW * 0.22,
      torsoH * 0.93,
      torsoD * 0.26,
      0.12,
      humpSide * 0.1,
      humpSide * -0.22,
      geo.sphere,
    );
    addPart(
      torso,
      skinWet,
      torsoW * 0.42,
      torsoH * 0.3,
      torsoD * 0.82,
      humpSide * torsoW * 0.33,
      torsoH * 1.03,
      torsoD * 0.12,
      0,
      0,
      humpSide * -0.3,
      geo.sphere,
    );
  } else {
    addPart(
      torso,
      isSpitter ? skinWet : cloth,
      torsoW * 0.46,
      torsoH * 0.3,
      torsoD * 0.86,
      humpSide * torsoW * 0.25,
      torsoH * 0.93,
      torsoD * 0.22,
      0,
      0,
      humpSide * -0.2,
      geo.sphere,
    );
  }
  // Dropped/raised trapezius on the opposite side completes the uneven silhouette.
  addPart(
    torso,
    isBare ? skinWet : cloth,
    torsoW * 0.38,
    torsoH * 0.2,
    torsoD * 0.74,
    -humpSide * torsoW * 0.27,
    torsoH * 0.92,
    0,
    0,
    0,
    humpSide * 0.16,
    geo.sphere,
  );

  // Chest / belly masses.
  if (isBrute) {
    const belly = boss ? 1.05 : 1;
    addPart(torso, skin, torsoW * 0.86 * belly, torsoH * 0.46, torsoD * 1.12, 0, torsoH * 0.35, -torsoD * 0.12, 0, 0, 0, geo.sphere);
    addPart(torso, skinWet, torsoW * 0.46, torsoH * 0.36, torsoD * 0.64, -torsoW * 0.2, torsoH * 0.74, -torsoD * 0.34, 0.06, 0, -0.14, geo.sphere);
    addPart(torso, skinWet, torsoW * 0.46, torsoH * 0.36, torsoD * 0.64, torsoW * 0.2, torsoH * 0.74, -torsoD * 0.34, 0.06, 0, 0.14, geo.sphere);
  } else if (isSpitter) {
    addPart(torso, skin, torsoW * 1.1, torsoH * 0.56, torsoD * 1.16, 0, torsoH * 0.38, -torsoD * 0.24, 0, 0, 0, geo.sphere);
    for (let i = 0; i < 3; i++) {
      addPart(
        torso,
        skinWet,
        torsoW * 0.3,
        torsoH * 0.24,
        torsoD * 0.36,
        (i - 1) * torsoW * 0.26,
        torsoH * (0.66 - (i % 2) * 0.18),
        -torsoD * 0.5,
        0,
        0,
        0,
        geo.sphere,
      );
    }
  }

  // Tattered raincoat hem / coat tail (partial lathe open at the front, twisted asymmetrically).
  if (hasCoat) {
    const coatW = torsoW * (boss ? 1.06 : isBrute ? 1.0 : isRunner || isStalker ? 1.12 : isSpitter ? 1.14 : 1.18);
    const coatH = torsoH * (boss ? 0.86 : isBrute ? 0.48 : isRunner || isStalker ? 0.68 : isSpitter ? 0.52 : 0.95);
    const coatD = torsoD * (boss ? 1.26 : isBrute ? 1.25 : isRunner || isStalker ? 1.28 : 1.34);
    const coatY = torsoH * (boss ? 0.3 : isBrute ? 0.13 : isRunner || isStalker ? 0.18 : isSpitter ? 0.1 : 0.26);
    let coatRY = (Math.random() - 0.5) * 0.7;
    const coatRZ = (Math.random() - 0.5) * 0.12;
    if (isBrute && !boss) coatRY = humpSide * (0.75 + Math.random() * 0.35);
    if (boss) coatRY = 0.2;
    addPart(torso, cloth, coatW, coatH, coatD, 0, coatY, 0.012 * s, -0.03, coatRY, coatRZ, geo.coat);
    if (boss) {
      // Second torn layer hanging from the belt line, twisted to the opposite hip.
      addPart(torso, cloth, torsoW * 1.0, torsoH * 0.55, torsoD * 1.22, 0.01 * s, torsoH * 0.13, 0.02 * s, 0.02, -1.35, 0.08, geo.coat);
    }
  }

  // Raised stand-up collar (open-front partial lathe around the neck).
  if (hasCollar) {
    addPart(
      torso,
      cloth,
      torsoW * (isBrute ? 0.72 : 0.62),
      torsoH * (boss ? 0.34 : isBrute ? 0.22 : 0.27),
      torsoD * (isBrute ? 0.95 : 0.9),
      0,
      torsoH * 0.975,
      torsoD * 0.1,
      0.2 + (Math.random() - 0.5) * 0.08,
      (Math.random() - 0.5) * 0.24,
      humpSide * 0.05,
      geo.collar,
    );
  }

  // Neck (wet skin capsule sloping forward from the shoulders to the skull).
  const neckLen = headR * 1.25 + 0.05 * s;
  addPart(
    torso,
    skinWet,
    neckW,
    neckLen,
    neckW,
    0,
    torsoH + neckLen * 0.15,
    -0.005 * s,
    -(0.12 + cfg.hunch * 0.45),
    0,
    0,
    geo.capsule,
  );

  // Head
  const headBaseY = torsoH + headR * 0.82;
  const head = new THREE.Group();
  head.position.set(0, headBaseY, -0.035 * s);
  torso.add(head);

  // Skull, heavy brow, gaunt cheekbones, slack jaw and a dark gaping maw.
  addPart(head, skinWet, headR * 1.84, headR * 2.02, headR * 1.9, 0, 0, 0, 0, 0, 0, geo.sphere);
  addPart(head, skinWet, headR * 1.52, headR * 0.34, headR * 0.56, 0, headR * 0.3, -headR * 0.72, 0.2, 0, 0, geo.sphere);
  addPart(head, skin, headR * 0.62, headR * 0.56, headR * 0.56, -headR * 0.47, -headR * 0.16, -headR * 0.66, 0, 0.28, 0, geo.sphere);
  addPart(head, skin, headR * 0.62, headR * 0.56, headR * 0.56, headR * 0.47, -headR * 0.16, -headR * 0.66, 0, -0.28, 0, geo.sphere);
  addPart(head, skin, headR * 1.06, headR * 0.64, headR * 0.96, 0, -headR * 0.62, -headR * 0.24, 0.16, 0, 0, geo.sphere);
  addPart(head, pants, headR * 0.62, headR * 0.2, headR * 0.3, 0, -headR * 0.5, -headR * 0.58, 0.14, 0, 0, geo.sphere);
  addPart(head, eye, headR * 0.3, headR * 0.28, headR * 0.3, -headR * 0.42, headR * 0.16, -headR * 0.84, 0, 0, 0, geo.sphere);
  addPart(head, eye, headR * 0.3, headR * 0.28, headR * 0.3, headR * 0.42, headR * 0.16, -headR * 0.84, 0, 0, 0, geo.sphere);
  if (isSpitter) {
    addPart(head, skinWet, headR * 0.95, headR * 0.82, headR * 0.85, 0, -headR * 0.78, -headR * 0.42, 0.2, 0, 0, geo.sphere);
  }

  // Headwear: cracked helmet (metal) or soaked cloth cap / bandana.
  if (wearHelmet) {
    const tilt = (Math.random() - 0.5) * 0.3;
    const hx = (Math.random() - 0.5) * headR * 0.12;
    addPart(head, metal, headR * 2.16, headR * 1.68, headR * 2.2, hx, headR * 0.42, 0.04 * headR, -0.06, 0.06, tilt, geo.sphere);
    addPart(head, metal, headR * 1.96, headR * 0.13, headR * 0.66, hx, headR * 0.27, -headR * 0.88, 0.16, 0, tilt * 0.6, geo.box);
    addPart(head, metal, headR * 2.02, headR * 0.9, headR * 0.72, hx, headR * 0.04, headR * 0.86, 0.34, 0, tilt * 0.5, geo.sphere);
    // Fracture across the brim continuing up the dome as a dark zigzag.
    addPart(head, pants, headR * 0.16, headR * 0.2, headR * 0.74, hx + headR * 0.42, headR * 0.275, -headR * 0.9, 0, 0.62, 0, geo.box);
    addPart(head, pants, headR * 0.16, headR * 0.95, headR * 0.2, hx + headR * 0.6, headR * 0.92, -headR * 0.55, -0.62, 0.3, 0.7, geo.box);
    addPart(head, pants, headR * 0.14, headR * 0.6, headR * 0.18, hx + headR * 0.86, headR * 0.66, -headR * 0.18, 0.15, 0.35, 1.0, geo.box);
    // Brim rivets + chin straps.
    addPart(head, gear, headR * 0.16, headR * 0.16, headR * 0.16, hx - headR * 0.74, headR * 0.32, -headR * 0.82, 0, 0, 0, geo.sphere);
    addPart(head, gear, headR * 0.16, headR * 0.16, headR * 0.16, hx + headR * 0.74, headR * 0.32, -headR * 0.82, 0, 0, 0, geo.sphere);
    addPart(head, gear, headR * 0.14, headR * 1.02, headR * 0.16, -headR * 0.88, -headR * 0.3, -headR * 0.1, -0.08, 0, 0.22, geo.capsule);
    addPart(head, gear, headR * 0.14, headR * 1.02, headR * 0.16, headR * 0.88, -headR * 0.3, -headR * 0.1, -0.08, 0, -0.22, geo.capsule);
    if (boss) {
      // Riot-style crest ridge and side bolts.
      addPart(head, metal, headR * 0.2, headR * 0.42, headR * 2.06, hx, headR * 1.26, 0.04 * headR, 0.02, 0, tilt * 0.6, geo.box);
      addPart(head, gear, headR * 0.22, headR * 0.22, headR * 0.22, -headR * 1.08, headR * 0.44, 0, 0, 0, 0, geo.sphere);
      addPart(head, gear, headR * 0.22, headR * 0.22, headR * 0.22, headR * 1.08, headR * 0.44, 0, 0, 0, 0, geo.sphere);
    }
  } else {
    // Ears for bare heads.
    addPart(head, skin, headR * 0.28, headR * 0.44, headR * 0.32, -headR * 0.92, -headR * 0.04, 0, 0, 0.3, 0, geo.sphere);
    addPart(head, skin, headR * 0.28, headR * 0.44, headR * 0.32, headR * 0.92, -headR * 0.04, 0, 0, -0.3, 0, geo.sphere);
    if (wearCap) {
      const tilt = (Math.random() - 0.5) * 0.26;
      addPart(head, cloth, headR * 1.98, headR * 1.06, headR * 2.02, 0, headR * 0.58, 0.05 * headR, 0.06, 0, tilt, geo.sphere);
      // Bandana / torn hood tail hanging behind the head.
      addPart(head, cloth, headR * 0.52, headR * 1.35, headR * 0.26, headR * 0.18, -headR * 0.08, headR * 1.02, 0.32, 0, 0.2, geo.capsule);
    }
  }

  // Arms
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    const raised = side === humpSide;
    const shoulderY = torsoH * 0.86 + (raised ? 0.035 : -0.015) * s * bulk;
    shoulder.position.set(side * shoulderX * (raised ? 1.06 : 0.96), shoulderY, (raised ? 0.045 : -0.02) * torsoD);
    torso.add(shoulder);

    const capMat = isBare ? skinWet : cloth;
    const upperMat = isBare ? skin : cloth;
    const foreMat = isBare ? skin : isLean ? skinWet : cloth;

    // Wet deltoid / shoulder cap.
    addPart(shoulder, capMat, armW * 1.52, armW * 1.48, armW * 1.5, side * armW * 0.06, 0.01 * s, 0, 0, 0, side * -0.1, geo.sphere);
    // Upper arm capsule.
    addPart(shoulder, upperMat, armW, armU + 0.05 * s, armW * 1.04, 0, -armU * 0.5, 0, 0, 0, 0, geo.capsule);
    if (isBare) {
      // Torn sleeve rag clinging to the upper arm.
      addPart(shoulder, cloth, armW * 1.16, armU * 0.4, armW * 1.16, 0, -armU * 0.26, 0, 0.04, 0, side * 0.06, geo.capsule);
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -armU, 0);
    elbow.rotation.x = 0.28;
    shoulder.add(elbow);
    // Forearm capsule.
    addPart(elbow, foreMat, armW * 0.84, armL + 0.03 * s, armW * 0.86, 0, -armL * 0.5, 0, 0, 0, 0, geo.capsule);
    if (isLean) {
      // Ragged rolled-up sleeve cuff at the elbow.
      addPart(elbow, cloth, armW * 0.98, 0.085 * s, armW * 0.98, 0, 0.02 * s, 0, 0, 0, side * 0.1, geo.sphere);
    }
    if (isBrute && !boss) {
      // Torn leather wrist wrap.
      addPart(elbow, gear, armW * 0.9, armL * 0.3, armW * 0.92, 0, -armL * 0.76, 0, 0, 0, 0, geo.capsule);
    }
    if (boss && side === -humpSide) {
      // Boss scrap-metal bracer on the free arm.
      addPart(elbow, metal, armW * 1.1, armL * 0.5, armW * 1.12, 0, -armL * 0.3, 0, 0, 0, 0, geo.capsule);
      addPart(elbow, metal, armW * 0.6, armL * 0.34, armW * 0.5, 0, -armL * 0.28, -armW * 0.55, 0.2, 0, side * 0.3, geo.sphere);
    }
    // Hand: wet palm + hooked fingers.
    addPart(elbow, skinWet, armW * 0.9, 0.125 * s * (isBrute ? 1.2 : 1), armW * 0.74, 0, -armL - 0.03 * s, -0.005 * s, 0, 0, side * 0.05, geo.sphere);
    addPart(elbow, skin, armW * 0.78, 0.1 * s * (isBrute ? 1.3 : 1), armW * 0.52, 0, -armL - 0.1 * s, -0.035 * s, 0.35, 0, side * 0.08, geo.sphere);
    if (isBrute) {
      // Long curled claws on the brute's hands.
      for (let f = -1; f <= 1; f++) {
        addPart(elbow, skin, armW * 0.22, 0.11 * s, armW * 0.24, f * armW * 0.28, -armL - 0.16 * s, -0.06 * s, 0.5, 0, f * 0.12, geo.capsule);
      }
    }
    // Scrap-metal pauldron on the shoulder opposite the hump (brute + boss), with a boss spike.
    if (isBrute && !raised) {
      addPart(shoulder, metal, armW * 2.08, armW * 1.08, armW * 1.95, side * armW * 0.14, armW * 0.52, 0, 0, 0, side * -0.34, geo.sphere);
      addPart(shoulder, gear, armW * 1.5, armW * 0.3, armW * 1.55, side * armW * 0.02, armW * 0.22, 0, 0, 0, side * -0.3, geo.sphere);
      if (boss) {
        addPart(shoulder, metal, armW * 0.28, armW * 1.5, armW * 0.28, side * armW * 0.42, armW * 0.86, 0, 0, 0, side * -0.62, geo.capsule);
      }
    }
    return { shoulder, elbow };
  };
  const armLeft = makeArm(-1);
  const armRight = makeArm(1);

  // Legs
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * hipX, hipY, 0);
    root.add(hip);
    // Thigh capsule.
    addPart(hip, pants, legW, legU + 0.06 * s, legW * 1.05, 0, -legU * 0.5, 0, 0, 0, 0, geo.capsule);
    const knee = new THREE.Group();
    knee.position.set(0, -legU, 0);
    hip.add(knee);
    // Knee joint sphere bridges the thigh and shin capsules.
    addPart(knee, pants, legW * 0.84, legW * 0.8, legW * 0.88, 0, 0.005 * s, -legW * 0.05, 0, 0, 0, geo.sphere);
    // Shin capsule.
    addPart(knee, pants, legW * 0.82, legL + 0.02 * s, legW * 0.85, 0, -legL * 0.5, 0, 0, 0, 0, geo.capsule);
    if (isLean || isSpitter) {
      // Ragged trouser cuff.
      addPart(knee, cloth, legW * 0.92, 0.1 * s, legW * 0.94, 0, -legL * 0.58, 0, 0, 0, side * 0.08, geo.sphere);
    }
    // Boot shaft + rounded boot with forward toe (-Z).
    addPart(knee, gear, legW * 0.86, legL * 0.34, legW * 0.88, 0, -legL * 0.8, 0, 0, 0, 0, geo.capsule);
    addPart(knee, gear, legW * 0.96, 0.27 * s, footH * 1.55, 0, -legL - footH * 0.22, -0.07 * s, Math.PI / 2, 0, 0, geo.capsule);
    if (isBrute) {
      // Thigh strap for brutes and the boss.
      addPart(hip, gear, legW * 1.04, legU * 0.24, legW * 1.08, 0, -legU * 0.62, 0.005 * s, 0, 0, side * 0.06, geo.capsule);
    }
    return { hip, knee };
  };
  const legLeft = makeLeg(-1);
  const legRight = makeLeg(1);

  // Bandolier harness (brutes, boss and backpack wearers) with a metal buckle.
  if (isBrute || wearBackpack) {
    const angle = Math.atan2(torsoW * 0.82, torsoH * 0.7);
    const strapLen = Math.hypot(torsoW * 0.82, torsoH * 0.7) * 1.05;
    const strapW = (boss ? 0.058 : 0.044) * s;
    const strapT = (isBrute ? 0.075 : 0.055) * s;
    const strapZ = torsoD * (isBrute ? 0.66 : 0.43);
    const strapRx = isBrute ? 0.2 : 0.09;
    addPart(torso, gear, strapW, strapLen, strapT, 0, torsoH * 0.52, -strapZ, strapRx, 0, angle, geo.box);
    addPart(torso, gear, strapW, strapLen, strapT, 0, torsoH * 0.52, strapZ * 0.94, -strapRx, 0, angle, geo.box);
    addPart(torso, metal, 0.08 * s, 0.075 * s, 0.05 * s, 0, torsoH * 0.56, -strapZ - strapT * 0.55, strapRx, 0, angle, geo.box);
  }

  // Backpack with top flap, side pocket, bedroll and shoulder straps.
  if (wearBackpack) {
    const packW = torsoW * (boss ? 0.66 : 0.62);
    const packH = torsoH * (boss ? 0.46 : 0.44);
    const packD = torsoD * (isBrute ? 0.62 : 0.6);
    const packZ = torsoD * (isBrute ? 0.54 : 0.5);
    addPart(torso, gear, packW, packH, packD, 0, torsoH * 0.62, packZ, -0.08, 0, 0, geo.capsule);
    addPart(torso, gear, packW * 0.8, packH * 0.4, packD * 0.78, 0, torsoH * 0.79, packZ * 1.05, -0.2, 0, 0, geo.sphere);
    addPart(torso, gear, packW * 0.24, packH * 0.5, packD * 0.52, -packW * 0.5, torsoH * 0.55, packZ * 0.92, 0, 0, 0.12, geo.capsule);
    // Rolled bedroll strapped across the top.
    const rollD = packH * 0.24;
    addPart(torso, cloth, rollD, packW * 0.95, rollD, 0, torsoH * 0.93, packZ * 0.82, 0, 0, Math.PI / 2, geo.capsule);
    // Shoulder straps over the chest.
    const strapZ = -torsoD * (isBrute ? 0.5 : 0.43);
    addPart(torso, gear, 0.05 * s, torsoH * 0.52, 0.045 * s, -torsoW * 0.24, torsoH * 0.68, strapZ, 0.08, 0, -0.06, geo.box);
    addPart(torso, gear, 0.05 * s, torsoH * 0.52, 0.045 * s, torsoW * 0.24, torsoH * 0.68, strapZ, 0.08, 0, 0.06, geo.box);
  }

  // Cross-body satchel with a diagonal strap (front + back) and a metal clasp.
  if (wearSatchel) {
    const ss: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
    const angle = Math.atan2(torsoW * 0.78, torsoH * 0.62);
    const strapLen = Math.hypot(torsoW * 0.78, torsoH * 0.62) * 1.08;
    const frontZ = torsoD * (isBrute ? 0.66 : 0.41);
    addPart(torso, gear, 0.045 * s, strapLen, 0.055 * s, 0, torsoH * 0.5, -frontZ, isBrute ? 0.16 : 0.07, 0, ss * angle, geo.box);
    addPart(torso, gear, 0.045 * s, strapLen, 0.055 * s, 0, torsoH * 0.5, frontZ * 0.86, isBrute ? -0.14 : -0.05, 0, ss * angle, geo.box);
    const bagY = torsoH * 0.05;
    const bagX = ss * (torsoW * 0.5 + 0.02 * s);
    const bagZ = torsoD * 0.12;
    addPart(torso, gear, torsoW * 0.34, 0.17 * s, torsoD * 0.72, bagX, bagY, bagZ, 0, 0, ss * 0.18, geo.capsule);
    addPart(torso, gear, torsoW * 0.3, 0.08 * s, torsoD * 0.78, bagX, bagY + 0.06 * s, bagZ, 0, 0, ss * 0.18, geo.sphere);
    addPart(torso, metal, 0.05 * s, 0.04 * s, 0.045 * s, bagX, bagY + 0.01 * s, bagZ - torsoD * 0.4, 0, 0, 0, geo.box);
  }

  // Belt pouch on the hip.
  if (hasPouch) {
    const pouchSide: -1 | 1 = wearSatchel ? (humpSide === 1 ? -1 : 1) : humpSide;
    addPart(torso, gear, torsoW * 0.2, 0.13 * s, torsoD * 0.34, pouchSide * torsoW * 0.36, torsoH * 0.055, -torsoD * 0.4, 0, 0, pouchSide * 0.1, geo.capsule);
  }

  const rig: ProceduralRig = {
    torso,
    head,
    shoulderL: armLeft.shoulder,
    shoulderR: armRight.shoulder,
    elbowL: armLeft.elbow,
    elbowR: armRight.elbow,
    hipL: legLeft.hip,
    hipR: legRight.hip,
    kneeL: legLeft.knee,
    kneeR: legRight.knee,
    baseHunch: cfg.hunch,
    headBaseY,
    headTiltX,
    headTiltY,
    headTiltZ,
    scale: s,
  };
  return { root, rig, materials };
}

interface ProceduralMaterials {
  skin: THREE.MeshStandardMaterial;
  skinWet: THREE.MeshStandardMaterial;
  cloth: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  gear: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  eye: THREE.MeshBasicMaterial;
}

// ---------------------------------------------------------------------------
// EnemyManager
// ---------------------------------------------------------------------------

const MAX_BLOOD = 240;
const MAX_SPITS = 24;
const MAX_ACTIVE_ENEMIES = 42;
const BLOOD_COLOR = new THREE.Color(0.42, 0.025, 0.03);
const BRIGHT_BLOOD = new THREE.Color(0.72, 0.05, 0.05);
const SPIT_GREEN = new THREE.Color(0.45, 0.85, 0.22);

interface SpitProjectile {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  damage: number;
  active: boolean;
  source: THREE.Vector3;
}

/**
 * Owns every hostile in the district: optional GLB models (with skeleton-safe
 * cloning and procedural fallback), AI state machines, sound-driven aggro,
 * ranged acid spit, pooled blood particles and ray hit detection with
 * dedicated head hit spheres for 2x headshots.
 */
export class EnemyManager {
  callbacks: EnemyCallbacks = {};
  readonly root = new THREE.Group();

  private readonly engine: Engine;
  private readonly map: OpenMapBuilder;
  private readonly audio: AudioManager;
  private readonly entities: EnemyEntity[] = [];
  private nextId = 1;
  private readonly geo: ProceduralGeo;
  private readonly contactShadowTex: THREE.CanvasTexture;
  private shadowOpacity = 0.34;
  private readonly gltfTemplates: Partial<Record<EnemyKind, GltfTemplate>> = {};
  private readonly loadingTemplates: Promise<void>;
  private readonly bloodGeometry: THREE.BufferGeometry;
  private readonly bloodMaterial: THREE.PointsMaterial;
  private readonly bloodPoints: THREE.Points;
  private readonly bloodPositions = new Float32Array(MAX_BLOOD * 3);
  private readonly bloodColors = new Float32Array(MAX_BLOOD * 3);
  private readonly bloodVelocities = new Float32Array(MAX_BLOOD * 3);
  private readonly bloodBase = new Float32Array(MAX_BLOOD * 3);
  private readonly bloodLife = new Float32Array(MAX_BLOOD);
  private readonly bloodMaxLife = new Float32Array(MAX_BLOOD);
  private bloodCursor = 0;
  private readonly spits: SpitProjectile[] = [];
  private readonly spitGeo: THREE.SphereGeometry;
  private readonly spitMat: THREE.MeshBasicMaterial;
  private readonly spitCoreMat: THREE.MeshBasicMaterial;
  private spitIndex = 0;
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpEyeA = new THREE.Vector3();
  private readonly tmpEyeB = new THREE.Vector3();
  private readonly playerPos = new THREE.Vector3();
  private disposed = false;

  constructor(engine: Engine, map: OpenMapBuilder, audio: AudioManager) {
    this.engine = engine;
    this.map = map;
    this.audio = audio;
    this.root.name = 'ENEMY_MANAGER';
    this.engine.scene.add(this.root);

    // Shared unit geometries (scaled per body part; kept low-poly for crowds).
    this.geo = createProceduralGeo();
    this.contactShadowTex = this.createContactShadowTexture();

    // Blood particle pool
    for (let i = 0; i < MAX_BLOOD; i++) {
      this.bloodPositions[i * 3 + 1] = -999;
    }
    this.bloodGeometry = new THREE.BufferGeometry();
    this.bloodGeometry.setAttribute('position', new THREE.BufferAttribute(this.bloodPositions, 3));
    this.bloodGeometry.setAttribute('color', new THREE.BufferAttribute(this.bloodColors, 3));
    this.bloodGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    this.bloodMaterial = new THREE.PointsMaterial({
      map: this.engine.textures.createGlow(),
      size: 0.155,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      toneMapped: false,
    });
    this.bloodPoints = new THREE.Points(this.bloodGeometry, this.bloodMaterial);
    this.bloodPoints.frustumCulled = false;
    this.bloodPoints.renderOrder = 4;
    this.root.add(this.bloodPoints);

    // Acid spit pool
    this.spitGeo = new THREE.SphereGeometry(0.115, 10, 8);
    this.spitMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 2.9, 0.35),
      toneMapped: false,
      transparent: true,
      opacity: 0.95,
    });
    this.spitCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 4.8, 1.2),
      toneMapped: false,
    });
    for (let i = 0; i < MAX_SPITS; i++) {
      const mesh = new THREE.Mesh(this.spitGeo, this.spitMat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      mesh.frustumCulled = false;
      const glow = new THREE.Mesh(this.spitGeo, this.spitCoreMat);
      glow.scale.setScalar(0.45);
      mesh.add(glow);
      this.root.add(mesh);
      this.spits.push({
        mesh,
        velocity: new THREE.Vector3(),
        life: 0,
        damage: 0,
        active: false,
        source: new THREE.Vector3(),
      });
    }

    this.loadingTemplates = this.loadModels();
  }

  /** Soft radial black gradient used by the per-enemy contact shadow disc. */
  private createContactShadowTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size * 0.5;
      const gradient = ctx.createRadialGradient(half, half, size * 0.03, half, half, half);
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      gradient.addColorStop(0.42, 'rgba(0, 0, 0, 0.62)');
      gradient.addColorStop(0.78, 'rgba(0, 0, 0, 0.2)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    texture.needsUpdate = true;
    return texture;
  }

  // -------------------------------------------------------------------------
  // Optional GLB models
  // -------------------------------------------------------------------------

  private async loadModels(): Promise<void> {
    const loader = new GLTFLoader();
    const modelSet = new Set(availableModels);
    const kinds: EnemyKind[] = ['walker', 'runner', 'brute', 'spitter', 'stalker'];
    await Promise.all(
      kinds.map(async (kind) => {
        const filename = `zombie_${kind}_vn.glb`;
        if (!modelSet.has(filename)) return;
        try {
          const gltf = await loader.loadAsync(`./models/${filename}`);
          if (this.disposed) return;
          const scene = gltf.scene;
          scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(scene);
          const size = box.getSize(new THREE.Vector3());
          if (!Number.isFinite(size.y) || size.y < 0.01) return;
          const cfg = KIND_CONFIG[kind];
          const scale = cfg.height / size.y;
          const yOffset = -box.min.y * scale;

          // Wet clearcoat (UE5 cinematic wet-look) for GLB zombie materials. The converted
          // MeshPhysicalMaterial must be written back onto every mesh slot so clearcoat and
          // the emissive eye glow are actually rendered.
          const applyEyeGlow = (physMat: THREE.MeshPhysicalMaterial): void => {
            physMat.map = null;
            physMat.emissiveMap = null;
            physMat.color.setRGB(0.22, 0.02, 0.01);
            // toneMapped=false clips HDR emission to 0..1, so keep green/blue low enough
            // that the clipped eye reads as red-orange instead of yellow-white.
            physMat.emissive.setRGB(1.0, 0.055, 0.03);
            physMat.emissiveIntensity = 5.5;
            physMat.roughness = 0.25;
            physMat.metalness = 0;
            physMat.clearcoat = 0;
            physMat.toneMapped = false;
            physMat.needsUpdate = true;
          };

          const toWetPhysical = (mat: THREE.Material): THREE.Material => {
            if (mat instanceof THREE.MeshPhysicalMaterial) return mat;
            if (mat instanceof THREE.MeshStandardMaterial) {
              const phys = new THREE.MeshPhysicalMaterial();
              phys.copy(mat);
              phys.clearcoat = 1.0;
              phys.clearcoatRoughness = 0.08;
              return phys;
            }
            return mat;
          };

          const materials: THREE.Material[] = [];
          const geometries: THREE.BufferGeometry[] = [];
          const seenGeos = new Set<THREE.BufferGeometry>();
          const convertedMats = new Map<THREE.Material, THREE.Material>();
          const eyeGlowing = new Set<THREE.Material>();
          const convertMaterial = (mat: THREE.Material, forceEye: boolean): THREE.Material => {
            const wantsEye = forceEye || /eye/i.test(mat.name);
            let converted = convertedMats.get(mat);
            if (!converted) {
              converted = toWetPhysical(mat);
              convertedMats.set(mat, converted);
              materials.push(converted);
            }
            if (wantsEye && !eyeGlowing.has(converted) && converted instanceof THREE.MeshPhysicalMaterial) {
              applyEyeGlow(converted);
              eyeGlowing.add(converted);
            }
            return converted;
          };
          scene.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return;
            if (!seenGeos.has(object.geometry)) {
              seenGeos.add(object.geometry);
              geometries.push(object.geometry);
            }
            const isEyeMesh = /eye/i.test(object.name);
            if (Array.isArray(object.material)) {
              object.material = object.material.map((mat) => convertMaterial(mat, isEyeMesh));
            } else if (object.material) {
              object.material = convertMaterial(object.material, isEyeMesh);
            }
          });
          this.gltfTemplates[kind] = {
            scene,
            clips: gltf.animations ?? [],
            scale,
            yOffset,
            materials,
            geometries,
          };
        } catch {
          /* Optional GLB not supplied: the procedural articulated model is used instead. */
        }
      }),
    );
  }

  // -------------------------------------------------------------------------
  // Spawning
  // -------------------------------------------------------------------------

  getEnemies(): readonly EnemyEntity[] {
    return this.entities;
  }

  getAliveCount(): number {
    let count = 0;
    for (const entity of this.entities) if (entity.state !== 'dead') count += 1;
    return count;
  }

  getBoss(): EnemyEntity | null {
    for (const entity of this.entities) if (entity.boss && entity.state !== 'dead') return entity;
    return null;
  }

  spawn(kind: EnemyKind, position: THREE.Vector3, options: EnemySpawnOptions = {}): EnemyEntity | null {
    if (this.disposed) return null;
    if (this.getAliveCount() >= MAX_ACTIVE_ENEMIES) return null;

    const boss = options.boss === true;
    const resolvedKind: EnemyKind = boss ? 'brute' : kind;
    const cfg: KindConfig = boss ? { ...KIND_CONFIG.brute, ...BOSS_OVERRIDES } : KIND_CONFIG[resolvedKind];
    const bossScale = boss ? (BOSS_OVERRIDES.height ?? cfg.height) / KIND_CONFIG.brute.height : 1;
    const height = cfg.height;
    const eyeHeight = height * 0.9;

    const group = new THREE.Group();
    group.rotation.order = 'YXZ';
    const spawnX = position.x;
    const spawnZ = position.z;
    const spawnY = Math.max(0, this.map.groundHeightAt(spawnX, spawnZ, 0.2, 0.55));
    group.position.set(spawnX, spawnY, spawnZ);
    group.scale.setScalar(0.35);
    this.root.add(group);

    const ownedMaterials: THREE.Material[] = [];
    let modelRoot: THREE.Object3D;
    let rig: ProceduralRig | null = null;
    let skinMaterial: THREE.MeshStandardMaterial | null = null;
    let skinWetMaterial: THREE.MeshStandardMaterial | null = null;
    let clothMaterial: THREE.MeshStandardMaterial | null = null;
    let eyeMaterial: THREE.MeshBasicMaterial | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let actions: EnemyEntity['actions'] = {};
    let sharedTemplateMaterials = false;

    const templateKind: EnemyKind | null = boss ? 'brute' : kind;
    const template = templateKind ? this.gltfTemplates[templateKind] : undefined;
    if (template) {
      const model = cloneSkeleton(template.scene) as THREE.Object3D;
      model.scale.setScalar(template.scale * bossScale);
      model.position.y = template.yOffset * bossScale;
      // Authored +Z forward (glTF convention) while gameplay forward is -Z.
      model.rotation.y = Math.PI;
      model.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
          if (object instanceof THREE.SkinnedMesh) object.frustumCulled = false;
        }
      });
      modelRoot = model;
      sharedTemplateMaterials = true;
      group.add(modelRoot);

      if (template.clips.length > 0) {
        mixer = new THREE.AnimationMixer(modelRoot);
        const findClip = (patterns: RegExp[]): THREE.AnimationClip | undefined =>
          template.clips.find((clip) => patterns.some((pattern) => pattern.test(clip.name)));
        const idleClip = findClip([/idle/i, /stand/i, /breath/i]);
        const walkClip = findClip([/walk/i, /run/i, /move/i]);
        const attackClip = findClip([/attack/i, /strike/i, /bite/i, /hit/i]);
        if (idleClip) actions.idle = mixer.clipAction(idleClip);
        if (walkClip) actions.walk = mixer.clipAction(walkClip);
        if (attackClip) {
          actions.attack = mixer.clipAction(attackClip);
          actions.attack.setLoop(THREE.LoopOnce, 1);
          actions.attack.clampWhenFinished = true;
        }
        for (const action of [actions.idle, actions.walk]) {
          if (action) {
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.play();
            action.setEffectiveWeight(action === actions.idle ? 1 : 0);
          }
        }
      }
    } else {
      const built = buildProceduralEnemy(resolvedKind, cfg, boss, this.engine.textures, this.geo);
      modelRoot = built.root;
      rig = built.rig;
      skinMaterial = built.materials.skin;
      skinWetMaterial = built.materials.skinWet;
      clothMaterial = built.materials.cloth;
      eyeMaterial = built.materials.eye;
      ownedMaterials.push(
        built.materials.skin,
        built.materials.skinWet,
        built.materials.cloth,
        built.materials.pants,
        built.materials.gear,
        built.materials.metal,
        built.materials.eye,
      );
      group.add(modelRoot);
    }

    // Contact shadow disc under the feet (soft black gradient, no depth write) so enemies stay
    // grounded even when real-time shadows are disabled (shadowQuality === 'off').
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      color: 0x000000,
      transparent: true,
      opacity: 0.02,
      depthWrite: false,
      toneMapped: false,
    });
    const contactShadow = new THREE.Mesh(this.geo.disc, shadowMat);
    contactShadow.name = 'ENEMY_CONTACT_SHADOW';
    contactShadow.renderOrder = 2;
    contactShadow.position.set(spawnX, spawnY + 0.03, spawnZ);
    contactShadow.scale.set(cfg.radius * 2.9, 1, cfg.radius * 2.55);
    this.root.add(contactShadow);
    ownedMaterials.push(shadowMat);

    const patrol = options.patrol ? options.patrol.map((point) => point.clone()) : [];
    const eyeColor: [number, number, number] = boss ? KIND_CONFIG.brute.eyeColor : cfg.eyeColor;

    const entity: EnemyEntity = {
      id: this.nextId++,
      kind: resolvedKind,
      boss,
      voice: cfg.voice,
      group,
      modelRoot,
      rig,
      mixer,
      actions,
      activeAction: actions.idle ? 'idle' : null,
      attackActionPlaying: false,
      ownedMaterials,
      sharedTemplateMaterials,
      skinMaterial,
      skinWetMaterial,
      clothMaterial,
      eyeMaterial,
      contactShadow,
      eyeBaseColor: new THREE.Color(eyeColor[0], eyeColor[1], eyeColor[2]),
      position: new THREE.Vector3(spawnX, spawnY, spawnZ),
      velocity: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      radius: cfg.radius,
      height,
      eyeHeight,
      headRadius: cfg.headRadius * bossScale,
      health: cfg.health * (options.healthMult ?? 1),
      maxHealth: cfg.health * (options.healthMult ?? 1),
      damage: cfg.damage * (options.damageMult ?? 1),
      speed: cfg.speed * (options.speedMult ?? 1),
      baseSpeed: cfg.speed * (options.speedMult ?? 1),
      attackRange: cfg.attackRange,
      attackWindup: cfg.attackWindup,
      attackDuration: cfg.attackDuration,
      attackCooldown: cfg.attackCooldown,
      sightRange: cfg.sight,
      prefersRange: cfg.prefersRange,
      enraged: false,
      state: 'idle',
      stateTime: 0,
      cooldown: 0.4 + Math.random() * 0.8,
      windup: 0,
      attackDidHit: false,
      growlTimer: 0.8 + Math.random() * 4,
      staggerTime: 0,
      staggerResist: cfg.staggerResist,
      loseTimer: 0,
      lastKnown: new THREE.Vector3(spawnX, 0, spawnZ),
      patrol,
      patrolIndex: patrol.length > 1 ? 1 % patrol.length : 0,
      aggro: options.aggro === true,
      losTimer: Math.random() * 0.2,
      hasLos: false,
      stuckTimer: 0,
      avoidTimer: 0,
      avoidSign: Math.random() < 0.5 ? -1 : 1,
      deadTime: 0,
      removeFlag: false,
      moveAmount: 0,
      walkPhase: Math.random() * Math.PI * 2,
      attackAnim: 0,
      staggerAnim: 0,
      hitFlash: 0,
      strafeSign: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1 + Math.random() * 2.5,
      stepTimer: 0,
      spawnTime: 0,
    };
    if (patrol.length > 0) entity.state = 'patrol';
    if (entity.aggro) entity.state = 'chase';
    group.rotation.y = entity.yaw;
    this.entities.push(entity);
    return entity;
  }

  // -------------------------------------------------------------------------
  // Public combat API
  // -------------------------------------------------------------------------

  alertNoise(position: THREE.Vector3, radius: number): void {
    const radiusSq = radius * radius;
    for (const entity of this.entities) {
      if (entity.state === 'dead' || entity.aggro) continue;
      const dx = entity.position.x - position.x;
      const dz = entity.position.z - position.z;
      if (dx * dx + dz * dz > radiusSq) continue;
      entity.aggro = true;
      entity.lastKnown.set(position.x, 0, position.z);
      entity.loseTimer = 0;
      entity.losTimer = 0;
      if (entity.state !== 'attack' && entity.state !== 'stagger') this.setState(entity, 'chase');
      entity.growlTimer = 0.25 + Math.random() * 1.2;
    }
  }

  raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number): EnemyRayHit | null {
    const dir = this.tmpDir.copy(direction).normalize();
    let best: EnemyRayHit | null = null;
    let bestT = maxDistance;
    for (const entity of this.entities) {
      if (entity.state === 'dead') continue;
      const headCenter = this.tmpVec.set(
        entity.position.x,
        entity.position.y + entity.height - entity.headRadius * 0.92,
        entity.position.z,
      );
      const headRadius = entity.headRadius * (entity.boss ? 1.4 : 1.65);
      const headT = raySphere(origin, dir, headCenter, headRadius, bestT);
      const bodyHalf = entity.radius * 0.84;
      const bodyT = rayAabb(
        origin,
        dir,
        entity.position.x - bodyHalf,
        entity.position.y + 0.05,
        entity.position.z - bodyHalf,
        entity.position.x + bodyHalf,
        entity.position.y + entity.height * 0.86,
        entity.position.z + bodyHalf,
        bestT,
      );
      let t: number | null = null;
      let headshot = false;
      if (headT !== null && bodyT !== null) {
        if (headT <= bodyT + 0.14) {
          t = headT;
          headshot = true;
        } else {
          t = bodyT;
        }
      } else if (headT !== null) {
        t = headT;
        headshot = true;
      } else if (bodyT !== null) {
        t = bodyT;
      }
      if (t === null || t >= bestT) continue;
      bestT = t;
      best = {
        enemy: entity,
        distance: t,
        point: origin.clone().addScaledVector(dir, t),
        headshot,
      };
    }
    return best;
  }

  damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    headshot: boolean,
    point: THREE.Vector3,
    direction: THREE.Vector3,
  ): { killed: boolean; dealt: number; headshot: boolean } {
    if (enemy.state === 'dead' || amount <= 0) return { killed: false, dealt: 0, headshot };
    const headMult = headshot ? (enemy.boss ? 1.7 : 2) : 1;
    let dealt = amount * headMult;
    if (enemy.kind === 'brute' && !enemy.boss && !headshot) dealt *= 0.9;
    dealt = Math.max(1, dealt);
    enemy.health -= dealt;
    enemy.hitFlash = 1;
    enemy.aggro = true;
    enemy.lastKnown.set(this.playerPos.x, 0, this.playerPos.z);
    enemy.loseTimer = 0;
    enemy.losTimer = 0;

    const bloodDir = this.tmpDir.copy(direction).multiplyScalar(-0.55);
    bloodDir.y += 0.4;
    bloodDir.normalize();
    this.spawnBlood(point, bloodDir, headshot ? 11 : 5, headshot ? BRIGHT_BLOOD : BLOOD_COLOR);

    this.audio.hitmarker(headshot);
    if (headshot) this.audio.headshot();

    const killed = enemy.health <= 0;
    if (!killed) {
      if (headshot && enemy.staggerResist < 5) {
        enemy.staggerTime = Math.max(enemy.staggerTime, 0.32);
      } else if (!headshot && dealt > enemy.maxHealth * 0.2) {
        enemy.staggerTime = Math.max(enemy.staggerTime, 0.28 / Math.min(2.2, enemy.staggerResist));
      }
      if (enemy.staggerTime > 0 && enemy.state !== 'attack' && enemy.state !== 'stagger') {
        this.setState(enemy, 'stagger');
        enemy.staggerAnim = 1;
        const kb = THREE.MathUtils.clamp(dealt * 0.055, 0.25, 3.0) / Math.min(2.6, enemy.staggerResist * 0.8 + 0.4);
        enemy.velocity.x += direction.x * kb;
        enemy.velocity.z += direction.z * kb;
      } else if (enemy.state === 'stagger') {
        enemy.velocity.x += direction.x * 0.35;
        enemy.velocity.z += direction.z * 0.35;
      }
    }
    this.alertNearby(enemy, 6.5, 0.55);

    if (killed) this.killEnemy(enemy, headshot);
    this.callbacks.onEnemyDamaged?.(enemy, headshot, killed);
    return { killed, dealt, headshot };
  }

  /**
   * Vehicle ramming: speed-scaled damage up front, heavy knockback and a
   * stagger that interrupts attacks. Bosses still take reduced knockback and
   * a short stagger so a fast vehicle never feels useless against them.
   */
  hitByVehicle(
    enemy: EnemyEntity,
    damage: number,
    direction: THREE.Vector3,
    speed: number,
    point: THREE.Vector3,
  ): { killed: boolean; dealt: number } {
    if (enemy.state === 'dead' || damage <= 0) return { killed: false, dealt: 0 };
    let dealt = Math.max(1, damage);
    if (enemy.kind === 'brute' && !enemy.boss) dealt *= 0.82;
    enemy.health -= dealt;
    enemy.hitFlash = 1;
    enemy.aggro = true;
    enemy.lastKnown.set(this.playerPos.x, 0, this.playerPos.z);
    enemy.loseTimer = 0;
    enemy.losTimer = 0;
    enemy.windup = 0;
    enemy.attackDidHit = false;
    enemy.attackActionPlaying = false;

    // Horizontal impact direction (vehicle travel direction).
    let dx = direction.x;
    let dz = direction.z;
    const dirLen = Math.hypot(dx, dz);
    if (dirLen > 1e-4) {
      dx /= dirLen;
      dz /= dirLen;
    } else {
      dx = 0;
      dz = 0;
    }

    // Blood spray thrown along the hit direction.
    this.tmpDir.set(dx * 0.95, 0.5, dz * 0.95).normalize();
    this.tmpVec.set(point.x, point.y, point.z);
    const bloodCount = Math.min(22, 6 + Math.floor(dealt / 7));
    this.spawnBlood(this.tmpVec, this.tmpDir, bloodCount, BLOOD_COLOR);

    const killed = enemy.health <= 0;
    if (killed) {
      this.killEnemy(enemy, false);
      this.callbacks.onEnemyDamaged?.(enemy, false, true);
      return { killed: true, dealt };
    }

    // Break the current attack (if any) and fling the body along the direction.
    const resist = Math.max(0.35, Math.min(2.4, enemy.staggerResist));
    const fling = THREE.MathUtils.clamp(speed * 0.42 + dealt * 0.03, 1.6, 11.5);
    const push = enemy.boss ? fling * 0.26 : fling / resist;
    enemy.velocity.x += dx * push;
    enemy.velocity.z += dz * push;
    const stagger = enemy.boss
      ? 0.28
      : Math.min(1.65, 0.55 + speed * 0.03 + dealt * 0.004) / Math.min(1.8, resist * 0.75);
    enemy.staggerTime = Math.max(enemy.staggerTime, stagger);
    enemy.staggerAnim = 1;
    this.setState(enemy, 'stagger');
    this.alertNearby(enemy, 7.5, 0.6);
    this.callbacks.onEnemyDamaged?.(enemy, false, false);
    return { killed: false, dealt };
  }

  /** Applies area damage (grenades, explosive barrels). */
  damageArea(center: THREE.Vector3, radius: number, maxDamage: number, fromPlayer = true): number {
    let hits = 0;
    const dir = new THREE.Vector3();
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const entity = this.entities[i];
      if (entity.state === 'dead') continue;
      const dx = entity.position.x - center.x;
      const dy = entity.position.y + entity.height * 0.55 - center.y;
      const dz = entity.position.z - center.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance > radius + entity.radius) continue;
      const falloff = 1 - Math.min(1, Math.max(0, distance - entity.radius) / Math.max(0.1, radius));
      const amount = maxDamage * (0.25 + 0.75 * falloff);
      dir.set(dx, 0.12, dz);
      if (dir.lengthSq() < 1e-5) dir.set(0, 1, 0);
      dir.normalize();
      this.tmpVecB.set(entity.position.x, entity.position.y + entity.height * 0.55, entity.position.z);
      if (fromPlayer) {
        enemy_knockback(entity, dir, amount);
        this.damageEnemy(entity, amount, false, this.tmpVecB, dir);
      }
      hits += 1;
    }
    return hits;
  }

  /** Instantly kills remaining enemies (used when the boss dies or a run ends). */
  clearAll(): void {
    for (const entity of this.entities) {
      this.destroyEntity(entity);
    }
    this.entities.length = 0;
  }

  // -------------------------------------------------------------------------
  // AI update
  // -------------------------------------------------------------------------

  update(dt: number, elapsed: number, player: Player, settings: SettingsData): void {
    if (this.disposed) return;
    // Contact shadows are boosted when the real-time shadow map is turned off.
    this.shadowOpacity = settings.shadowQuality === 'off' ? 0.64 : 0.34;
    this.playerPos.copy(player.position);
    const playerEye = player.getEyePosition(this.tmpEyeB);
    const playerAlive = player.alive;
    const px = player.position.x;
    const pz = player.position.z;

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const entity = this.entities[i];
      entity.spawnTime += dt;
      if (entity.hitFlash > 0) {
        entity.hitFlash = Math.max(0, entity.hitFlash - dt * 6.5);
        if (entity.skinMaterial) {
          const k = entity.hitFlash;
          entity.skinMaterial.emissive.setRGB(k * 0.55, k * 0.045, k * 0.03);
          entity.skinWetMaterial?.emissive.setRGB(k * 0.55, k * 0.045, k * 0.03);
        }
      }
      if (entity.state === 'dead') {
        this.updateDead(entity, dt);
        if (entity.removeFlag) {
          this.destroyEntity(entity);
          this.entities.splice(i, 1);
        }
        continue;
      }
      this.updateEnemy(entity, dt, elapsed, player, playerEye, playerAlive, px, pz);
      this.updateVisual(entity, dt, elapsed);
    }

    this.separateEnemies(dt);
    this.updateProjectiles(dt, elapsed, player, playerAlive);
    this.updateBlood(dt);
  }

  private setState(entity: EnemyEntity, state: EnemyState): void {
    if (entity.state === 'attack' && state !== 'attack') entity.attackActionPlaying = false;
    entity.state = state;
    entity.stateTime = 0;
  }

  private alertEnemy(entity: EnemyEntity, px: number, pz: number, withGrowl: boolean): void {
    if (entity.state === 'dead') return;
    const wasAggro = entity.aggro;
    entity.aggro = true;
    entity.lastKnown.set(px, 0, pz);
    entity.loseTimer = 0;
    if (entity.state !== 'attack' && entity.state !== 'stagger') this.setState(entity, 'chase');
    if (!wasAggro) {
      if (withGrowl && Math.random() < 0.8) this.audio.growl(entity.voice);
      this.alertNearby(entity, 6.5, 0.5);
    }
  }

  private alertNearby(source: EnemyEntity, radius: number, chance: number): void {
    const radiusSq = radius * radius;
    for (const other of this.entities) {
      if (other === source || other.state === 'dead' || other.aggro) continue;
      const dx = other.position.x - source.position.x;
      const dz = other.position.z - source.position.z;
      if (dx * dx + dz * dz > radiusSq) continue;
      if (Math.random() > chance) continue;
      other.aggro = true;
      other.lastKnown.copy(source.lastKnown);
      other.loseTimer = 0;
      other.losTimer = 0;
      if (other.state !== 'attack' && other.state !== 'stagger') this.setState(other, 'chase');
      other.growlTimer = 0.3 + Math.random() * 0.9;
    }
  }

  private turnTowards(current: number, target: number, maxStep: number): number {
    const delta = wrapAngle(target - current);
    const step = THREE.MathUtils.clamp(delta, -maxStep, maxStep);
    return current + step;
  }

  private steer(entity: EnemyEntity, dirX: number, dirZ: number, speed: number, dt: number): void {
    let dx = dirX;
    let dz = dirZ;
    if (entity.avoidTimer > 0) {
      const angle = entity.avoidSign * (1.0 + 0.3 * Math.sin(entity.avoidTimer * 6 + entity.id));
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const rx = dx * c - dz * s;
      const rz = dx * s + dz * c;
      dx = rx;
      dz = rz;
    }
    const vx = dx * speed;
    const vz = dz * speed;
    const k = Math.min(1, dt * 6.5);
    entity.velocity.x += (vx - entity.velocity.x) * k;
    entity.velocity.z += (vz - entity.velocity.z) * k;
    if (Math.hypot(entity.velocity.x, entity.velocity.z) > 0.3) {
      entity.yaw = this.turnTowards(entity.yaw, yawToTarget(entity.velocity.x, entity.velocity.z), dt * 6.5);
    }
  }

  private startAttack(entity: EnemyEntity): void {
    this.setState(entity, 'attack');
    entity.windup = entity.attackWindup * (entity.enraged ? 0.84 : 1);
    entity.attackDidHit = false;
    entity.attackActionPlaying = Boolean(entity.mixer && entity.actions.attack);
    entity.velocity.x *= 0.3;
    entity.velocity.z *= 0.3;
    if (!entity.prefersRange && Math.random() < 0.65) this.audio.growl(entity.voice);
  }

  private updateEnemy(
    entity: EnemyEntity,
    dt: number,
    elapsed: number,
    player: Player,
    playerEye: THREE.Vector3,
    playerAlive: boolean,
    px: number,
    pz: number,
  ): void {
    const map = this.map;
    const e = entity;
    e.stateTime += dt;
    if (e.cooldown > 0) e.cooldown = Math.max(0, e.cooldown - dt);
    if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt * 2.1);
    if (e.staggerAnim > 0) e.staggerAnim = Math.max(0, e.staggerAnim - dt * 3.4);
    if (e.avoidTimer > 0) e.avoidTimer = Math.max(0, e.avoidTimer - dt);
    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) {
      e.strafeTimer = 1.5 + Math.random() * 2.2;
      e.strafeSign = Math.random() < 0.5 ? -1 : 1;
    }

    const dx = px - e.position.x;
    const dz = pz - e.position.z;
    const dist = Math.hypot(dx, dz);

    if (e.boss && !e.enraged && e.health < e.maxHealth * 0.5) {
      e.enraged = true;
      e.speed *= 1.38;
      e.baseSpeed *= 1.2;
      e.attackCooldown *= 0.74;
      e.damage *= 1.15;
      e.attackWindup *= 0.88;
      this.audio.growl('brute');
      this.audio.growl('brute');
    }

    // Line of sight (staggered)
    e.losTimer -= dt;
    if (e.losTimer <= 0) {
      e.losTimer = 0.2 + Math.random() * 0.14;
      if (playerAlive && dist < e.sightRange) {
        this.tmpEyeA.set(e.position.x, e.position.y + e.eyeHeight, e.position.z);
        e.hasLos = !map.lineBlocked(this.tmpEyeA, playerEye);
      } else {
        e.hasLos = false;
      }
    }

    // Perception & aggro
    if (playerAlive) {
      if (!e.aggro) {
        if (e.hasLos || dist < 3.1) this.alertEnemy(e, px, pz, true);
      } else if (e.hasLos) {
        e.lastKnown.set(px, 0, pz);
        e.loseTimer = 0;
      } else if (dist > 9) {
        e.loseTimer += dt;
        if (e.loseTimer > 7.5 && dist > 13) {
          e.aggro = false;
          e.loseTimer = 0;
        }
      } else {
        e.loseTimer = Math.max(0, e.loseTimer - dt * 0.6);
      }
    } else {
      e.aggro = false;
    }

    // State machine
    switch (e.state) {
      case 'idle':
      case 'patrol': {
        if (e.aggro) {
          this.setState(e, 'chase');
          break;
        }
        if (e.state === 'patrol' && e.patrol.length > 0) {
          const target = e.patrol[e.patrolIndex % e.patrol.length];
          const tdx = target.x - e.position.x;
          const tdz = target.z - e.position.z;
          const td = Math.hypot(tdx, tdz);
          if (td < 1.5 || e.stateTime > 18) {
            e.patrolIndex = (e.patrolIndex + 1) % e.patrol.length;
            e.stateTime = 0;
            e.velocity.multiplyScalar(0.4);
          } else {
            this.steer(e, tdx / td, tdz / td, e.baseSpeed * (e.boss ? 0.6 : 0.46), dt);
          }
        } else {
          e.velocity.x *= Math.exp(-dt * 6);
          e.velocity.z *= Math.exp(-dt * 6);
          e.yaw += Math.sin(elapsed * 0.55 + e.id * 1.7) * dt * 0.5;
        }
        break;
      }
      case 'investigate': {
        if (e.aggro) {
          this.setState(e, 'chase');
          break;
        }
        const tdx = e.lastKnown.x - e.position.x;
        const tdz = e.lastKnown.z - e.position.z;
        const td = Math.hypot(tdx, tdz);
        if (td < 1.7 || e.stateTime > 13) {
          this.setState(e, e.patrol.length > 0 ? 'patrol' : 'idle');
          break;
        }
        if (e.hasLos && playerAlive) {
          this.alertEnemy(e, px, pz, true);
          break;
        }
        this.steer(e, tdx / td, tdz / td, e.baseSpeed * 0.72, dt);
        break;
      }
      case 'chase': {
        if (!e.aggro) {
          this.setState(e, 'investigate');
          break;
        }
        const tx = e.lastKnown.x;
        const tz = e.lastKnown.z;
        const tdx = tx - e.position.x;
        const tdz = tz - e.position.z;
        const td = Math.hypot(tdx, tdz);
        if (e.prefersRange) {
          if (e.hasLos && dist < e.attackRange && e.cooldown <= 0) {
            this.startAttack(e);
            break;
          }
          const dirX = dist > 0.01 ? dx / dist : 0;
          const dirZ = dist > 0.01 ? dz / dist : 1;
          let mx = 0;
          let mz = 0;
          if (dist < 6.5) {
            mx = -dirX;
            mz = -dirZ;
          } else if (dist > 13 || !e.hasLos) {
            if (td > 0.01) {
              mx = tdx / td;
              mz = tdz / td;
            }
          }
          mx += -dirZ * e.strafeSign * 0.6;
          mz += dirX * e.strafeSign * 0.6;
          const ml = Math.hypot(mx, mz);
          if (ml > 0.01) {
            const strafing = e.hasLos && dist <= 13 && dist >= 6.5;
            this.steer(e, mx / ml, mz / ml, e.baseSpeed * (strafing ? 0.7 : 1), dt);
          }
          break;
        }
        if (dist <= e.attackRange && e.cooldown <= 0 && (e.hasLos || dist < 2.3)) {
          this.startAttack(e);
          break;
        }
        if (td > 0.05) {
          this.steer(e, tdx / td, tdz / td, e.baseSpeed, dt);
        } else {
          e.velocity.multiplyScalar(Math.exp(-dt * 8));
        }
        break;
      }
      case 'attack': {
        e.yaw = this.turnTowards(e.yaw, yawToTarget(dx, dz), dt * 7.5);
        if (e.prefersRange) {
          e.velocity.x *= Math.exp(-dt * 8);
          e.velocity.z *= Math.exp(-dt * 8);
          e.windup -= dt;
          if (e.windup <= 0) {
            this.releaseSpit(e, playerEye);
            e.cooldown = e.attackCooldown * (0.85 + Math.random() * 0.3);
            this.setState(e, 'chase');
          }
          break;
        }
        if (e.windup > 0) {
          e.windup -= dt;
          const lunge = e.boss ? 2.2 : 1.1;
          e.velocity.x += -Math.sin(e.yaw) * lunge * dt * 9;
          e.velocity.z += -Math.cos(e.yaw) * lunge * dt * 9;
          if (e.windup <= 0) {
            e.attackAnim = 1;
            e.attackDidHit = true;
            const reach = e.attackRange + (player.crouching ? 0.1 : 0.35);
            const fx = -Math.sin(e.yaw);
            const fz = -Math.cos(e.yaw);
            const facing = dist > 0.001 ? (dx * fx + dz * fz) / dist : 1;
            const verticalOk = Math.abs(player.position.y - e.position.y) < e.height + 0.4;
            if (playerAlive && dist <= reach && facing > (e.boss ? -0.15 : 0.22) && verticalOk) {
              this.callbacks.onPlayerHit?.(e.damage, e.position, e.kind);
            } else if (e.boss) {
              // Shockwave from the slam still rattles nearby survivors slightly
              if (playerAlive && dist <= reach * 1.45 && verticalOk) {
                this.callbacks.onPlayerHit?.(e.damage * 0.35, e.position, e.kind);
              }
            }
            e.cooldown = e.attackCooldown;
          }
        } else if (e.stateTime > e.attackDuration * 0.6) {
          this.setState(e, 'chase');
        }
        break;
      }
      case 'stagger': {
        e.staggerTime -= dt;
        if (e.staggerTime <= 0) this.setState(e, e.aggro ? 'chase' : 'investigate');
        break;
      }
      default:
        break;
    }

    // Friction for non-steering states
    if (e.state === 'attack' || e.state === 'stagger' || e.state === 'dead') {
      const damp = e.state === 'stagger' ? 4.5 : 4.0;
      e.velocity.x *= Math.exp(-dt * damp);
      e.velocity.z *= Math.exp(-dt * damp);
    }

    // Integrate + collide
    const beforeX = e.position.x;
    const beforeZ = e.position.z;
    e.position.x += e.velocity.x * dt;
    e.position.z += e.velocity.z * dt;
    map.collideCircle(e.position, e.radius, e.height);
    e.position.x = THREE.MathUtils.clamp(e.position.x, -88.5, 88.5);
    e.position.z = THREE.MathUtils.clamp(e.position.z, -88.5, 88.5);

    const groundY = map.groundHeightAt(e.position.x, e.position.z, e.position.y + 0.35, 0.6);
    e.position.y += (groundY - e.position.y) * Math.min(1, dt * 12);
    if (e.position.y < 0) e.position.y = 0;

    const movedX = e.position.x - beforeX;
    const movedZ = e.position.z - beforeZ;
    const moved = Math.hypot(movedX, movedZ);
    const actualSpeed = moved / Math.max(dt, 0.0001);
    const targetMove = actualSpeed > 0.2 ? Math.min(1, actualSpeed / Math.max(0.8, e.baseSpeed * 0.62)) : 0;
    e.moveAmount += (targetMove - e.moveAmount) * Math.min(1, dt * 8);
    if (moved > 0.0005) {
      e.walkPhase += moved * (2.25 / Math.max(0.7, e.height * 0.52));
    }

    // Stuck detection -> sidestep around obstacles
    if (e.state === 'chase' || e.state === 'investigate') {
      const wish = Math.hypot(e.velocity.x, e.velocity.z);
      if (wish > 0.45 && moved < wish * dt * 0.3) {
        e.stuckTimer += dt;
      } else {
        e.stuckTimer = Math.max(0, e.stuckTimer - dt * 2.2);
      }
      if (e.stuckTimer > 0.42) {
        e.avoidTimer = 0.7 + Math.random() * 0.55;
        e.avoidSign = Math.random() < 0.5 ? -1 : 1;
        e.stuckTimer = 0;
      }
    } else {
      e.stuckTimer = Math.max(0, e.stuckTimer - dt * 2);
    }

    // Growls
    e.growlTimer -= dt;
    if (e.growlTimer <= 0) {
      if (dist < 32) {
        e.growlTimer = e.aggro ? 1.9 + Math.random() * 2.6 : 4.5 + Math.random() * 6.5;
        this.audio.growl(e.voice);
      } else {
        e.growlTimer = 0.6 + Math.random() * 1.2;
      }
    }
  }

  private updateVisual(entity: EnemyEntity, dt: number, elapsed: number): void {
    const e = entity;
    const spawnScale = 0.35 + 0.65 * easeOutCubic(e.spawnTime / 0.42);
    e.group.position.set(e.position.x, e.position.y, e.position.z);
    e.group.rotation.y = e.yaw;
    e.group.rotation.x = -e.staggerAnim * 0.2 + e.attackAnim * 0.06;
    e.group.scale.setScalar(spawnScale);

    // Contact shadow stays flat on the ground beneath the feet.
    if (e.contactShadow) {
      const mat = e.contactShadow.material as THREE.MeshBasicMaterial;
      const appear = easeOutCubic(Math.min(1, e.spawnTime / 0.42));
      mat.opacity = this.shadowOpacity * (0.2 + 0.8 * appear);
      e.contactShadow.position.set(e.position.x, e.position.y + 0.03, e.position.z);
      const shadowScale = 0.6 + 0.4 * spawnScale;
      e.contactShadow.scale.set(e.radius * 2.9 * shadowScale, 1, e.radius * 2.55 * shadowScale);
    }

    if (e.rig) {
      const rig = e.rig;
      const move = e.moveAmount;
      const phase = e.walkPhase;
      const atk = e.attackAnim;
      const stag = e.staggerAnim;
      const swing = Math.sin(phase) * 0.62 * move;
      const swing2 = Math.sin(phase + Math.PI) * 0.62 * move;
      rig.hipL.rotation.x = swing + 0.06 * move;
      rig.hipR.rotation.x = swing2 + 0.06 * move;
      rig.kneeL.rotation.x = -Math.max(0, -Math.sin(phase)) * 0.95 * move - 0.05 * move;
      rig.kneeR.rotation.x = -Math.max(0, -Math.sin(phase + Math.PI)) * 0.95 * move - 0.05 * move;
      const armLift = 1.16 + atk * 0.58 - stag * 0.4 + Math.sin(elapsed * 1.7 + e.id) * 0.06;
      rig.shoulderL.rotation.x = armLift - swing * 0.42;
      rig.shoulderR.rotation.x = armLift + swing * 0.42;
      rig.shoulderL.rotation.z = -0.09 + Math.sin(elapsed * 1.3 + e.id) * 0.04;
      rig.shoulderR.rotation.z = 0.09 - Math.cos(elapsed * 1.1 + e.id) * 0.04;
      rig.elbowL.rotation.x = 0.28 + atk * 0.42 + Math.sin(elapsed * 2.2 + e.id) * 0.1;
      rig.elbowR.rotation.x = 0.28 + atk * 0.42 - Math.sin(elapsed * 2.1 + e.id) * 0.1;
      rig.torso.rotation.x = rig.baseHunch + move * 0.08 + Math.sin(phase * 2) * 0.035 * move + atk * 0.44 - stag * 0.52;
      rig.torso.rotation.y = Math.sin(phase) * 0.09 * move;
      rig.torso.rotation.z = Math.sin(elapsed * 1.4 + e.id) * 0.025 * move;
      rig.head.rotation.x =
        -rig.baseHunch * 0.55 + rig.headTiltX + Math.sin(elapsed * 1.9 + e.id) * 0.05 - atk * 0.25 + stag * 0.3;
      rig.head.rotation.y = rig.headTiltY + Math.sin(elapsed * 0.8 + e.id * 2.1) * (e.aggro ? 0.12 : 0.34);
      rig.head.rotation.z = rig.headTiltZ + Math.cos(elapsed * 1.1 + e.id) * 0.05;
    } else if (e.mixer) {
      e.mixer.update(dt);
      const speed = Math.hypot(e.velocity.x, e.velocity.z);
      let desired: 'idle' | 'walk' | 'attack';
      if (e.attackActionPlaying && e.actions.attack) desired = 'attack';
      else desired = speed > 0.35 || e.state === 'attack' ? 'walk' : 'idle';
      if (desired !== e.activeAction) {
        const prev = e.activeAction ? e.actions[e.activeAction] : undefined;
        const next = e.actions[desired];
        if (next) {
          next.reset();
          if (desired === 'attack') {
            next.setLoop(THREE.LoopOnce, 1);
            next.clampWhenFinished = true;
            next.setEffectiveWeight(1);
            next.fadeIn(0.08).play();
          } else {
            next.setLoop(THREE.LoopRepeat, Infinity);
            next.setEffectiveWeight(1);
            next.fadeIn(0.18).play();
          }
        }
        if (prev && prev !== next) prev.fadeOut(0.18);
        e.activeAction = desired;
      }
      if (e.activeAction === 'walk' && e.actions.walk) {
        e.actions.walk.timeScale = THREE.MathUtils.clamp(speed / 2.2, 0.6, 2.4);
      }
      if (e.activeAction === 'attack' && e.actions.attack) {
        const clipDuration = e.actions.attack.getClip().duration;
        if (clipDuration > 0.05 && !e.attackActionPlaying && e.state !== 'attack') {
          // Handled by action switch above on the next frame.
        }
        if (e.actions.attack.time >= clipDuration - 0.03 && e.state === 'attack') {
          e.actions.attack.time = clipDuration - 0.03;
        }
      }
    }

    if (e.eyeMaterial) {
      const pulse = (0.85 + 0.15 * Math.sin(elapsed * (e.aggro ? 9 : 2.6) + e.id)) * (e.enraged ? 1.55 : 1);
      e.eyeMaterial.color.copy(e.eyeBaseColor).multiplyScalar(pulse);
    }
  }

  private updateDead(entity: EnemyEntity, dt: number): void {
    const e = entity;
    e.deadTime += dt;
    const collapse = Math.min(1, e.deadTime / 0.62);
    const fall = easeOutCubic(collapse);
    const dissolveT = Math.max(0, e.deadTime - 1.0);
    const shrink = Math.max(0.001, 1 - dissolveT / 1.72);
    const lift = Math.sin(collapse * Math.PI) * 0.16 + fall * 0.06;

    e.group.position.set(e.position.x, e.position.y + lift, e.position.z);
    e.group.rotation.x = -fall * 1.42;
    e.group.rotation.y = e.yaw;
    e.group.scale.set(shrink, shrink * (0.55 + 0.45 * shrink), shrink);

    // Fade the contact shadow out with the dissolving corpse, staying flat on the ground.
    if (e.contactShadow) {
      const mat = e.contactShadow.material as THREE.MeshBasicMaterial;
      const fade = Math.max(0, 1 - e.deadTime / 2.6);
      mat.opacity = this.shadowOpacity * fade * 0.9;
      const shadowScale = 0.65 + 0.35 * shrink;
      e.contactShadow.position.set(e.position.x, e.position.y + 0.03, e.position.z);
      e.contactShadow.scale.set(e.radius * 2.9 * shadowScale, 1, e.radius * 2.55 * shadowScale);
    }

    if (e.rig) {
      const rig = e.rig;
      const limp = fall;
      rig.shoulderL.rotation.x += (0.35 - rig.shoulderL.rotation.x) * Math.min(1, dt * 6 * limp);
      rig.shoulderR.rotation.x += (0.2 - rig.shoulderR.rotation.x) * Math.min(1, dt * 6 * limp);
      rig.shoulderL.rotation.z += (-0.5 - rig.shoulderL.rotation.z) * Math.min(1, dt * 5 * limp);
      rig.shoulderR.rotation.z += (0.55 - rig.shoulderR.rotation.z) * Math.min(1, dt * 5 * limp);
      rig.elbowL.rotation.x += (0.1 - rig.elbowL.rotation.x) * Math.min(1, dt * 5 * limp);
      rig.elbowR.rotation.x += (0.1 - rig.elbowR.rotation.x) * Math.min(1, dt * 5 * limp);
      rig.kneeL.rotation.x += (-0.35 - rig.kneeL.rotation.x) * Math.min(1, dt * 5 * limp);
      rig.kneeR.rotation.x += (-0.2 - rig.kneeR.rotation.x) * Math.min(1, dt * 5 * limp);
      rig.torso.rotation.x += (rig.baseHunch * 0.4 - rig.torso.rotation.x) * Math.min(1, dt * 5 * limp);
      rig.head.rotation.x += (0.35 + rig.headTiltX - rig.head.rotation.x) * Math.min(1, dt * 5 * limp);
      rig.head.rotation.z += (rig.headTiltZ * 0.5 - rig.head.rotation.z) * Math.min(1, dt * 5 * limp);
    } else if (e.mixer) {
      e.mixer.update(dt * 0.2);
    }

    if (dissolveT > 0 && Math.random() < dt * 10) {
      this.tmpVec.set(
        e.position.x + (Math.random() - 0.5) * e.radius * 1.6,
        e.position.y + 0.12 + Math.random() * 0.25,
        e.position.z - (Math.random() - 0.5) * e.radius * 1.6,
      );
      this.tmpDir.set((Math.random() - 0.5) * 0.6, 0.8, (Math.random() - 0.5) * 0.6).normalize();
      this.spawnBlood(this.tmpVec, this.tmpDir, 2, BLOOD_COLOR);
    }

    if (e.eyeMaterial) {
      e.eyeMaterial.color.copy(e.eyeBaseColor).multiplyScalar(Math.max(0, 1 - e.deadTime * 1.3) * 0.9);
    }
    if (e.deadTime > 2.75) e.removeFlag = true;
  }

  private separateEnemies(dt: number): void {
    const list = this.entities;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.state === 'dead') continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.state === 'dead') continue;
        if (Math.abs(a.position.y - b.position.y) > 1.3) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const minDist = (a.radius + b.radius) * (a.boss ? 1.05 : 0.94);
        const d2 = dx * dx + dz * dz;
        if (d2 >= minDist * minDist || d2 < 1e-7) continue;
        const d = Math.sqrt(d2);
        const overlap = minDist - d;
        const ux = dx / d;
        const uz = dz / d;
        const invA = a.boss ? 0.02 : 1;
        const invB = b.boss ? 0.02 : 1;
        const total = invA + invB;
        const pushA = (overlap * invA) / total;
        const pushB = (overlap * invB) / total;
        a.position.x -= ux * pushA;
        a.position.z -= uz * pushA;
        b.position.x += ux * pushB;
        b.position.z += uz * pushB;
        if (invA >= 1) this.map.collideCircle(a.position, a.radius, a.height);
        if (invB >= 1) this.map.collideCircle(b.position, b.radius, b.height);
      }
    }
    void dt;
  }

  private killEnemy(entity: EnemyEntity, headshot: boolean): void {
    const e = entity;
    e.health = 0;
    e.state = 'dead';
    e.stateTime = 0;
    e.deadTime = 0;
    e.attackActionPlaying = false;
    e.velocity.set(0, 0, 0);
    if (e.mixer) {
      for (const action of [e.actions.idle, e.actions.walk, e.actions.attack]) action?.stop();
    }
    this.audio.death(e.voice);
    if (headshot) this.audio.headshot();
    // Corpse burst
    this.tmpVec.set(e.position.x, e.position.y + e.height * 0.65, e.position.z);
    this.tmpDir.set(0, 1, 0);
    this.spawnBlood(this.tmpVec, this.tmpDir, e.boss ? 24 : 8, BLOOD_COLOR);
    this.callbacks.onEnemyKilled?.(e, headshot);
  }

  // -------------------------------------------------------------------------
  // Spit projectiles
  // -------------------------------------------------------------------------

  private releaseSpit(entity: EnemyEntity, playerEye: THREE.Vector3): void {
    const origin = this.tmpVec.set(entity.position.x, entity.position.y + entity.eyeHeight * 0.9, entity.position.z);
    const dx = playerEye.x - origin.x;
    const dy = playerEye.y - origin.y - 0.32;
    const dz = playerEye.z - origin.z;
    const horizontal = Math.max(0.5, Math.hypot(dx, dz));
    const gravity = 7.5;
    const speedH = 16.5;
    const flightTime = Math.max(0.32, horizontal / speedH);
    const vx = dx / flightTime;
    const vz = dz / flightTime;
    const vy = dy / flightTime + 0.5 * gravity * flightTime;

    let proj: SpitProjectile | null = null;
    for (let i = 0; i < this.spits.length; i++) {
      const candidate = this.spits[(this.spitIndex + i) % this.spits.length];
      if (!candidate.active) {
        proj = candidate;
        this.spitIndex = (this.spitIndex + i + 1) % this.spits.length;
        break;
      }
    }
    if (!proj) {
      proj = this.spits[this.spitIndex % this.spits.length];
      this.spitIndex = (this.spitIndex + 1) % this.spits.length;
    }
    proj.mesh.position.copy(origin);
    proj.velocity.set(vx, vy, vz);
    proj.life = 4.2;
    proj.damage = entity.damage;
    proj.active = true;
    proj.source.copy(entity.position);
    const baseScale = entity.boss ? 1.7 : 1.15;
    proj.mesh.scale.setScalar(baseScale);
    proj.mesh.userData.baseScale = baseScale;
    proj.mesh.visible = true;
    this.audio.spit();
    this.tmpDir.set(vx, vy, vz).normalize();
    this.spawnBlood(origin, this.tmpDir, 5, SPIT_GREEN);
  }

  private updateProjectiles(dt: number, elapsed: number, player: Player, playerAlive: boolean): void {
    for (const p of this.spits) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.velocity.y -= 7.5 * dt;
      const pos = p.mesh.position;
      pos.addScaledVector(p.velocity, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const baseScale = (p.mesh.userData.baseScale as number | undefined) ?? 1.15;
      p.mesh.scale.setScalar(baseScale * (1 + 0.14 * Math.sin(elapsed * 19 + p.life * 11)));

      let hit = false;
      if (playerAlive) {
        const dx = pos.x - player.position.x;
        const dz = pos.z - player.position.z;
        const dy = pos.y - player.position.y;
        const rad = player.crouching ? 0.58 : 0.74;
        if (Math.hypot(dx, dz) < rad + 0.18 && dy > -0.25 && dy < player.height + 0.3) {
          this.callbacks.onPlayerHit?.(p.damage, p.source, 'spitter');
          hit = true;
        }
      }
      if (!hit) {
        if (pos.y <= 0.08) hit = true;
        else if (pos.y < 14 && this.map.isCircleBlocked(pos.x, pos.z, 0.15, pos.y - 0.9)) hit = true;
      }
      if (hit) {
        this.tmpVec.copy(pos);
        this.tmpDir.set(0, 1, 0);
        this.spawnBlood(this.tmpVec, this.tmpDir, 8, SPIT_GREEN);
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Blood particles
  // -------------------------------------------------------------------------

  private spawnBlood(position: THREE.Vector3, direction: THREE.Vector3, count: number, color: THREE.Color): void {
    for (let i = 0; i < count; i++) {
      const index = this.bloodCursor;
      this.bloodCursor = (this.bloodCursor + 1) % MAX_BLOOD;
      const i3 = index * 3;
      this.bloodPositions[i3] = position.x + (Math.random() - 0.5) * 0.14;
      this.bloodPositions[i3 + 1] = position.y + (Math.random() - 0.5) * 0.14;
      this.bloodPositions[i3 + 2] = position.z + (Math.random() - 0.5) * 0.14;
      const speed = 1.1 + Math.random() * 3.6;
      const spread = 0.85;
      this.bloodVelocities[i3] = direction.x * speed + (Math.random() - 0.5) * speed * spread;
      this.bloodVelocities[i3 + 1] = direction.y * speed + Math.random() * 1.9 + 0.35;
      this.bloodVelocities[i3 + 2] = direction.z * speed + (Math.random() - 0.5) * speed * spread;
      const life = 0.45 + Math.random() * 0.6;
      this.bloodLife[index] = life;
      this.bloodMaxLife[index] = life;
      const shade = 0.6 + Math.random() * 0.55;
      this.bloodBase[i3] = color.r * shade;
      this.bloodBase[i3 + 1] = color.g * shade;
      this.bloodBase[i3 + 2] = color.b * shade;
      this.bloodColors[i3] = this.bloodBase[i3];
      this.bloodColors[i3 + 1] = this.bloodBase[i3 + 1];
      this.bloodColors[i3 + 2] = this.bloodBase[i3 + 2];
    }
  }

  private updateBlood(dt: number): void {
    let dirty = false;
    const positions = this.bloodPositions;
    const colors = this.bloodColors;
    const velocities = this.bloodVelocities;
    for (let i = 0; i < MAX_BLOOD; i++) {
      const life = this.bloodLife[i];
      if (life <= 0) continue;
      dirty = true;
      const nextLife = life - dt;
      const i3 = i * 3;
      if (nextLife <= 0) {
        this.bloodLife[i] = 0;
        positions[i3 + 1] = -999;
        colors[i3] = 0;
        colors[i3 + 1] = 0;
        colors[i3 + 2] = 0;
        continue;
      }
      this.bloodLife[i] = nextLife;
      velocities[i3 + 1] -= 11.8 * dt;
      positions[i3] += velocities[i3] * dt;
      positions[i3 + 1] += velocities[i3 + 1] * dt;
      positions[i3 + 2] += velocities[i3 + 2] * dt;
      if (positions[i3 + 1] < 0.025 && velocities[i3 + 1] < 0) {
        positions[i3 + 1] = 0.025;
        velocities[i3] *= 0.3;
        velocities[i3 + 2] *= 0.3;
        velocities[i3 + 1] = 0;
      }
      const fade = Math.min(1, (nextLife / this.bloodMaxLife[i]) * 2.2);
      colors[i3] = this.bloodBase[i3] * fade;
      colors[i3 + 1] = this.bloodBase[i3 + 1] * fade;
      colors[i3 + 2] = this.bloodBase[i3 + 2] * fade;
    }
    if (dirty) {
      (this.bloodGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.bloodGeometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  // -------------------------------------------------------------------------
  // Cleanup
  // -------------------------------------------------------------------------

  private destroyEntity(entity: EnemyEntity): void {
    entity.group.removeFromParent();
    if (entity.contactShadow) {
      entity.contactShadow.removeFromParent();
      entity.contactShadow = null;
    }
    if (entity.mixer) {
      entity.mixer.stopAllAction();
      entity.mixer.uncacheRoot(entity.modelRoot);
    }
    for (const material of entity.ownedMaterials) material.dispose();
    entity.ownedMaterials.length = 0;
    entity.group.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const entity of this.entities) this.destroyEntity(entity);
    this.entities.length = 0;
    this.engine.scene.remove(this.root);
    this.root.clear();
    // Template assets are shared by all clone instances and disposed once.
    for (const key of Object.keys(this.gltfTemplates) as EnemyKind[]) {
      const template = this.gltfTemplates[key];
      if (!template) continue;
      for (const geometry of template.geometries) geometry.dispose();
      for (const material of template.materials) material.dispose();
      delete this.gltfTemplates[key];
    }
    this.geo.box.dispose();
    this.geo.sphere.dispose();
    this.geo.capsule.dispose();
    this.geo.torso.dispose();
    this.geo.torsoBulk.dispose();
    this.geo.coat.dispose();
    this.geo.collar.dispose();
    this.geo.disc.dispose();
    this.contactShadowTex.dispose();
    this.bloodGeometry.dispose();
    this.bloodMaterial.dispose();
    this.spitGeo.dispose();
    this.spitMat.dispose();
    this.spitCoreMat.dispose();
    this.spits.length = 0;
    this.bloodLife.fill(0);
  }
}

function enemy_knockback(entity: EnemyEntity, dir: THREE.Vector3, amount: number): void {
  if (entity.boss) return;
  const force = THREE.MathUtils.clamp(amount * 0.035, 0.2, 2.4) / Math.min(2.4, entity.staggerResist);
  entity.velocity.x += dir.x * force;
  entity.velocity.z += dir.z * force;
}
