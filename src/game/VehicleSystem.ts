import * as THREE from 'three';
import type { Engine } from './Engine';
import type { OpenMapBuilder, Interactable, BoxCollider, VehicleSpawn } from './OpenMapBuilder';
import { MAP_HALF } from './OpenMapBuilder';
import type { EnemyManager } from './EnemyManager';
import type { AudioManager } from './AudioManager';
import type { Input } from './Input';
import type { Player } from './Player';
import type { SettingsData } from './Settings';
import { buildVehicleModel, type VehicleKind, type VehicleModel } from './VehicleModels';

export type { VehicleKind } from './VehicleModels';

export interface VehicleSpec {
  kind: VehicleKind;
  label: string;
  shortLabel: string;
  description: string;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  brake: number;
  drag: number;
  rollResist: number;
  handbrakeDecel: number;
  turnRate: number;
  steerResponse: number;
  grip: number;
  driftGrip: number;
  idleFriction: number;
  mass: number;
  maxHp: number;
  fuelMax: number;
  fuelUse: number;
  nitroUse: number;
  nitroAccel: number;
  nitroMaxExtra: number;
  radius: number;
  halfWidth: number;
  halfLength: number;
  capsuleOffset: number;
  height: number;
  eyeHeight: number;
  seatX: number;
  seatZ: number;
  camDistance: number;
  camHeight: number;
  camLookHeight: number;
  leanMax: number;
  steerVisual: number;
  wheelRotation: number;
  crashDamage: number;
  ramMass: number;
  hornRadius: number;
  hornCooldown: number;
  interactRadius: number;
  ringInner: number;
  ringOuter: number;
}

const SPECS: Record<VehicleKind, VehicleSpec> = {
  motorbike: {
    kind: 'motorbike',
    label: 'XE MÁY',
    shortLabel: 'Xe máy',
    description: 'Nhanh, tăng tốc tức thì, bán kính quay hẹp — nhưng dễ bị zombie kéo ngã nếu dừng lâu',
    maxSpeed: 24,
    reverseSpeed: 5.5,
    accel: 15.5,
    brake: 30,
    drag: 0.42,
    rollResist: 0.9,
    handbrakeDecel: 11,
    turnRate: 2.55,
    steerResponse: 9,
    grip: 8.5,
    driftGrip: 1.5,
    idleFriction: 1.8,
    mass: 0.55,
    maxHp: 120,
    fuelMax: 100,
    fuelUse: 0.34,
    nitroUse: 0.42,
    nitroAccel: 12,
    nitroMaxExtra: 6.5,
    radius: 0.36,
    halfWidth: 0.4,
    halfLength: 0.95,
    capsuleOffset: 0.59,
    height: 1.3,
    eyeHeight: 1.46,
    seatX: 0,
    seatZ: 0.26,
    camDistance: 4.9,
    camHeight: 1.95,
    camLookHeight: 1.15,
    leanMax: 0.52,
    steerVisual: 0.42,
    wheelRotation: 0,
    crashDamage: 2.6,
    ramMass: 0.55,
    hornRadius: 15,
    hornCooldown: 0.6,
    interactRadius: 2.4,
    ringInner: 1.25,
    ringOuter: 1.45,
  },
  sedan: {
    kind: 'sedan',
    label: 'Ô TÔ SEDAN',
    shortLabel: 'Sedan',
    description: 'Cân bằng, thân xe chắc, đèn pha xa — húc văng zombie rất tốt',
    maxSpeed: 19,
    reverseSpeed: 6.2,
    accel: 9.4,
    brake: 26,
    drag: 0.36,
    rollResist: 0.7,
    handbrakeDecel: 12,
    turnRate: 1.95,
    steerResponse: 6.5,
    grip: 7.2,
    driftGrip: 1.25,
    idleFriction: 1.7,
    mass: 1,
    maxHp: 320,
    fuelMax: 100,
    fuelUse: 0.48,
    nitroUse: 0.55,
    nitroAccel: 8.5,
    nitroMaxExtra: 5.5,
    radius: 0.96,
    halfWidth: 0.98,
    halfLength: 2.3,
    capsuleOffset: 1.32,
    height: 1.52,
    eyeHeight: 1.24,
    seatX: -0.36,
    seatZ: -0.02,
    camDistance: 6.4,
    camHeight: 2.25,
    camLookHeight: 1.25,
    leanMax: 0.07,
    steerVisual: 0.52,
    wheelRotation: 2.1,
    crashDamage: 3.1,
    ramMass: 1,
    hornRadius: 22,
    hornCooldown: 0.65,
    interactRadius: 3.3,
    ringInner: 2.55,
    ringOuter: 2.8,
  },
  ambulance: {
    kind: 'ambulance',
    label: 'XE CỨU THƯƠNG',
    shortLabel: 'Cứu thương',
    description: 'Cực bền, còi hú & đèn nháy thu hút zombie bán kính lớn — nặng nề, chậm hơn',
    maxSpeed: 16,
    reverseSpeed: 5.2,
    accel: 7.6,
    brake: 22,
    drag: 0.34,
    rollResist: 0.65,
    handbrakeDecel: 11,
    turnRate: 1.6,
    steerResponse: 5.5,
    grip: 6.6,
    driftGrip: 1.15,
    idleFriction: 1.6,
    mass: 1.35,
    maxHp: 480,
    fuelMax: 100,
    fuelUse: 0.6,
    nitroUse: 0.7,
    nitroAccel: 7,
    nitroMaxExtra: 4.5,
    radius: 1.14,
    halfWidth: 1.2,
    halfLength: 2.72,
    capsuleOffset: 1.58,
    height: 2.9,
    eyeHeight: 1.92,
    seatX: -0.42,
    seatZ: -1.22,
    camDistance: 8.2,
    camHeight: 3.35,
    camLookHeight: 1.85,
    leanMax: 0.09,
    steerVisual: 0.5,
    wheelRotation: 2.4,
    crashDamage: 2.7,
    ramMass: 1.35,
    hornRadius: 42,
    hornCooldown: 0.9,
    interactRadius: 3.7,
    ringInner: 2.95,
    ringOuter: 3.2,
  },
};

export function getVehicleSpec(kind: VehicleKind): VehicleSpec {
  return SPECS[kind];
}

export interface VehicleCallbacks {
  onToast?: (message: string, tone: 'info' | 'good' | 'warn' | 'danger' | 'boss') => void;
  onSparks?: (point: THREE.Vector3, normal: THREE.Vector3, count: number, color: number) => void;
}

export interface VehicleHudView {
  kind: VehicleKind;
  label: string;
  speedKmh: number;
  hp: number;
  maxHp: number;
  fuel: number;
  headlightsOn: boolean;
  firstPerson: boolean;
  nitro: boolean;
  handbrake: boolean;
  canExit: boolean;
  wrecked: boolean;
  hint: string;
}

const LAMP_ON = new THREE.Color(3.2, 2.9, 2.2);
const LAMP_OFF = new THREE.Color(0.2, 0.19, 0.18);
const BRAKE_DIM = new THREE.Color(1.3, 0.08, 0.05);
const BRAKE_BRIGHT = new THREE.Color(5.4, 0.32, 0.15);
const BEACON_RED_ON = new THREE.Color(3.4, 0.16, 0.08);
const BEACON_RED_OFF = new THREE.Color(0.22, 0.03, 0.02);
const BEACON_BLUE_ON = new THREE.Color(0.22, 0.62, 4.0);
const BEACON_BLUE_OFF = new THREE.Color(0.02, 0.05, 0.2);
const EXIT_SPEED_LIMIT = 5.2;

function moveToward(value: number, target: number, maxDelta: number): number {
  if (value < target) return Math.min(target, value + maxDelta);
  if (value > target) return Math.max(target, value - maxDelta);
  return value;
}

/** Runtime state + visuals for one drivable vehicle. */
export class Vehicle {
  readonly id: number;
  readonly spec: VehicleSpec;
  readonly spawn: VehicleSpawn;
  readonly model: VehicleModel;
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  readonly interactable: Interactable;
  readonly highlight: THREE.Mesh;
  readonly collider: BoxCollider;
  readonly ignoreTag: string;
  yaw = 0;
  hp: number;
  maxHp: number;
  fuel: number;
  headlightsOn = true;
  lookYaw = 0;
  lookPitch = 0;
  steer = 0;
  forwardSpeed = 0;
  prevForwardSpeed = 0;
  throttleApplied = 0;
  nitroActive = false;
  handbrake = false;
  lean = 0;
  wheelSpin = 0;
  impactCooldown = 0;
  noiseTimer = 0;
  wrecked = false;
  occupied = false;
  braking = false;
  pitch = 0;
  private brakeLit = false;
  private lampLit = true;
  private readonly headlampBase: number;

  constructor(
    id: number,
    spawn: VehicleSpawn,
    model: VehicleModel,
    interactable: Interactable,
    highlight: THREE.Mesh,
    collider: BoxCollider,
  ) {
    this.id = id;
    this.spec = SPECS[spawn.kind];
    this.spawn = spawn;
    this.model = model;
    this.interactable = interactable;
    this.highlight = highlight;
    this.collider = collider;
    this.ignoreTag = collider.tag;
    this.maxHp = this.spec.maxHp;
    this.hp = this.maxHp;
    this.fuel = this.spec.fuelMax;
    this.headlampBase = model.headlights[0]?.intensity ?? 72;
    this.position.set(spawn.x, 0, spawn.z);
    this.yaw = spawn.yaw;
  }

  /** Flat signed speed along the vehicle's heading (m/s). */
  get signedForwardSpeed(): number {
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    return this.velocity.x * fx + this.velocity.z * fz;
  }

  get flatSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  reset(): void {
    this.position.set(this.spawn.x, 0, this.spawn.z);
    this.velocity.set(0, 0, 0);
    this.yaw = this.spawn.yaw;
    this.hp = this.maxHp;
    this.fuel = this.spec.fuelMax;
    this.headlightsOn = true;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.steer = 0;
    this.forwardSpeed = 0;
    this.prevForwardSpeed = 0;
    this.throttleApplied = 0;
    this.nitroActive = false;
    this.handbrake = false;
    this.lean = 0;
    this.wheelSpin = 0;
    this.impactCooldown = 0;
    this.noiseTimer = 0;
    this.wrecked = false;
    this.occupied = false;
    this.braking = false;
    this.pitch = 0;
    this.brakeLit = true;
    this.lampLit = false;
    this.interactable.active = true;
    this.interactable.position.set(this.spawn.x, 0, this.spawn.z);
    this.highlight.visible = true;
    this.highlight.position.set(this.spawn.x, 0.07, this.spawn.z);
    this.model.group.visible = true;
    this.model.bodyTilt.rotation.set(0, 0, 0);
    for (const wheel of this.model.wheels) wheel.rotation.x = 0;
    for (const pivot of this.model.steerPivots) pivot.rotation.y = 0;
    if (this.model.steering && this.model.steering !== this.model.steerPivots[0]) {
      this.model.steering.rotation.z = 0;
    }
    this.applyLights(0, false, false);
  }

  /**
   * Applies lamp / brake / beacon / headlight materials from current state.
   * Real light sources (SpotLight / PointLight) are only switched on for the
   * vehicle currently being driven — every extra live light inflates the
   * forward-lighting shader cost for the whole scene.
   */
  applyLights(elapsed: number, braking: boolean, lightsEnabled = false): void {
    const lampsOn = this.headlightsOn && !this.wrecked;
    if (lampsOn !== this.lampLit) {
      this.lampLit = lampsOn;
      for (const mat of this.model.headlampMats) mat.color.copy(lampsOn ? LAMP_ON : LAMP_OFF);
    }
    for (const light of this.model.headlights) {
      const on = lightsEnabled && lampsOn;
      light.visible = on;
      light.intensity = on ? this.headlampBase : 0;
    }
    if (braking !== this.brakeLit) {
      this.brakeLit = braking;
      for (const mat of this.model.brakeMats) mat.color.copy(braking ? BRAKE_BRIGHT : BRAKE_DIM);
    }
    if (this.spec.kind === 'ambulance') {
      const cycle = (elapsed * 1.9) % 1;
      const redOn = !this.wrecked && cycle < 0.5;
      const blueOn = !this.wrecked && cycle >= 0.5;
      for (let i = 0; i < this.model.beaconMats.length; i++) {
        const mat = this.model.beaconMats[i];
        if (i < 2) mat.color.copy(redOn ? BEACON_RED_ON : BEACON_RED_OFF);
        else mat.color.copy(blueOn ? BEACON_BLUE_ON : BEACON_BLUE_OFF);
      }
      if (this.model.beaconLights[0]) {
        const on = lightsEnabled && redOn;
        this.model.beaconLights[0].visible = on;
        this.model.beaconLights[0].intensity = on ? 26 : 0;
      }
      if (this.model.beaconLights[1]) {
        const on = lightsEnabled && blueOn;
        this.model.beaconLights[1].visible = on;
        this.model.beaconLights[1].intensity = on ? 26 : 0;
      }
    }
  }
}

/**
 * Owns every drivable vehicle on the map: entry/exit interaction rings,
 * arcade driving physics with wall sliding, zombie ramming, chase camera and
 * procedural engine/horn/skid audio.
 */
export class VehicleSystem {
  readonly vehicles: Vehicle[] = [];
  callbacks: VehicleCallbacks = {};

  private readonly engine: Engine;
  private readonly map: OpenMapBuilder;
  private readonly enemies: EnemyManager;
  private readonly audio: AudioManager;
  private firstPerson = false;
  private camBlend = 0;
  private camShake = 0;
  private camFov = 70;
  private elapsed = 0;
  private hornCooldown = 0;
  private readonly bumpCooldown = new Map<number, number>();
  private readonly lastFootPosition = new THREE.Vector3();
  private readonly tmpV1 = new THREE.Vector3();
  private readonly tmpV2 = new THREE.Vector3();
  private readonly tmpV3 = new THREE.Vector3();
  private readonly tmpV4 = new THREE.Vector3();
  private readonly tmpCircle = new THREE.Vector3();
  private readonly tmpCamTarget = new THREE.Vector3();
  private readonly tmpCamDesired = new THREE.Vector3();
  private readonly tmpCamQuat = new THREE.Quaternion();
  private readonly tmpQuatA = new THREE.Quaternion();
  private readonly tmpQuatB = new THREE.Quaternion();
  private readonly tmpQuatRoll = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly tmpLookMatrix = new THREE.Matrix4();
  private readonly tmpEyeVec = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly zAxis = new THREE.Vector3(0, 0, 1);
  private disposed = false;

  constructor(engine: Engine, map: OpenMapBuilder, enemies: EnemyManager, audio: AudioManager) {
    this.engine = engine;
    this.map = map;
    this.enemies = enemies;
    this.audio = audio;

    this.map.vehicleSpawns.forEach((spawn, index) => {
      const spec = getVehicleSpec(spawn.kind);
      const model = buildVehicleModel(spawn.kind, spawn.color);
      model.group.position.set(spawn.x, 0, spawn.z);
      model.group.rotation.y = spawn.yaw;
      this.map.root.add(model.group);

      const ringGeometry = new THREE.RingGeometry(spec.ringInner, spec.ringOuter, 48);
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: 0x86ecff,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const highlight = new THREE.Mesh(ringGeometry, ringMaterial);
      highlight.rotation.x = -Math.PI / 2;
      highlight.position.set(spawn.x, 0.07, spawn.z);
      highlight.renderOrder = 2;
      this.map.root.add(highlight);

      const collider = this.map.createDynamicCollider(`vehicle:${index}`);
      const interactable: Interactable = {
        id: `vehicle-${index}`,
        type: 'vehicle',
        label: `LÁI ${spec.label}`,
        position: new THREE.Vector3(spawn.x, 0, spawn.z),
        radius: spec.interactRadius,
        active: true,
        data: { kind: spawn.kind, vehicleId: index },
        highlight,
      };
      this.map.addInteractable(interactable);

      this.vehicles.push(new Vehicle(index, spawn, model, interactable, highlight, collider));
    });

    this.reset();
  }

  /** Restores every vehicle to its spawn (new run / return to title). */
  reset(): void {
    this.firstPerson = false;
    this.camBlend = 0;
    this.camShake = 0;
    this.hornCooldown = 0;
    this.bumpCooldown.clear();
    for (const vehicle of this.vehicles) {
      vehicle.reset();
      this.syncCollider(vehicle);
    }
    this.audio.setVehicleState(null);
  }

  /** Drops all transient driving state without moving vehicles (cleanupRun). */
  releaseAll(): void {
    this.audio.setVehicleState(null);
    this.camBlend = 0;
    this.camShake = 0;
    this.bumpCooldown.clear();
    for (const vehicle of this.vehicles) {
      vehicle.velocity.set(0, 0, 0);
      vehicle.steer = 0;
      vehicle.forwardSpeed = 0;
      vehicle.prevForwardSpeed = 0;
      vehicle.throttleApplied = 0;
      vehicle.nitroActive = false;
      vehicle.handbrake = false;
      vehicle.occupied = false;
      vehicle.interactable.active = !vehicle.wrecked;
      vehicle.highlight.visible = !vehicle.wrecked;
    }
  }

  enter(player: Player, interactableId: string): boolean {
    if (this.disposed || player.currentVehicle || !player.alive) return false;
    const vehicle = this.vehicles.find((item) => item.interactable.id === interactableId);
    if (!vehicle || vehicle.wrecked || vehicle.hp <= 0) return false;
    this.lastFootPosition.copy(player.position);
    player.enterVehicle(vehicle);
    player.position.copy(vehicle.position);
    player.velocity.set(vehicle.velocity.x, 0, vehicle.velocity.z);
    vehicle.occupied = true;
    vehicle.interactable.active = false;
    vehicle.highlight.visible = false;
    vehicle.lookYaw = 0;
    vehicle.lookPitch = 0;
    this.firstPerson = false;
    this.camBlend = 0;
    this.camShake = 0;
    this.camFov = this.engine.camera.fov;
    this.audio.interact();
    return true;
  }

  exit(player: Player, force = false): boolean {
    const vehicle = player.currentVehicle;
    if (!vehicle) return false;
    if (!force && vehicle.hp > 0 && vehicle.flatSpeed > EXIT_SPEED_LIMIT) {
      this.callbacks.onToast?.('Giảm tốc độ trước khi xuống xe!', 'warn');
      this.audio.empty();
      return false;
    }
    const exit = this.findExitPosition(vehicle);
    player.leaveVehicle();
    player.position.set(exit.x, exit.y, exit.z);
    player.yaw = vehicle.yaw;
    player.pitch = 0;
    player.eyeHeight = 1.68;
    player.velocity.set(0, 0, 0);
    vehicle.occupied = false;
    vehicle.interactable.active = !vehicle.wrecked;
    vehicle.highlight.visible = !vehicle.wrecked;
    this.camBlend = 0;
    this.camShake = 0;
    this.audio.setVehicleState(null);
    return true;
  }

  private findExitPosition(vehicle: Vehicle): THREE.Vector3 {
    const spec = vehicle.spec;
    const c = Math.cos(vehicle.yaw);
    const s = Math.sin(vehicle.yaw);
    const hw = spec.halfWidth;
    const hl = spec.halfLength;
    // [lateral offset (+right), forward offset (+ahead)] in vehicle space.
    const bases: Array<[number, number]> = [
      [-hw - 0.85, 0.15],
      [hw + 0.85, 0.15],
      [-hw - 0.85, -hl * 0.5],
      [hw + 0.85, -hl * 0.5],
      [-hw - 0.85, hl * 0.55],
      [hw + 0.85, hl * 0.55],
      [0, -(hl + 1.05)],
      [0, hl + 1.05],
      [-(hw + 0.55), -(hl + 0.5)],
      [hw + 0.55, -(hl + 0.5)],
      [-(hw + 0.55), hl + 0.5],
      [hw + 0.55, hl + 0.5],
    ];
    const bounds = MAP_HALF - 1.6;
    for (const extra of [0, 0.45, 0.9, 1.6]) {
      for (const [lx, ahead] of bases) {
        const side = lx === 0 ? 0 : Math.sign(lx);
        const lat = lx + side * extra;
        const px = vehicle.position.x + c * lat - s * ahead;
        const pz = vehicle.position.z - s * lat - c * ahead;
        if (Math.abs(px) > bounds || Math.abs(pz) > bounds) continue;
        const gy = this.map.groundHeightAt(px, pz, vehicle.position.y + 0.7, 0.7);
        if (Math.abs(gy - vehicle.position.y) > 1.1) continue;
        if (this.map.isCircleBlocked(px, pz, 0.44, gy)) continue;
        return new THREE.Vector3(px, gy, pz);
      }
    }
    const last = this.lastFootPosition;
    if (Math.abs(last.x) < bounds && Math.abs(last.z) < bounds && !this.map.isCircleBlocked(last.x, last.z, 0.44, 0)) {
      return new THREE.Vector3(last.x, 0, last.z);
    }
    return new THREE.Vector3(vehicle.position.x, vehicle.position.y, vehicle.position.z);
  }

  private wreck(vehicle: Vehicle, player: Player): void {
    const wasDriving = player.currentVehicle === vehicle;
    vehicle.wrecked = true;
    vehicle.hp = 0;
    if (wasDriving) {
      this.exit(player, true);
      this.audio.vehicleImpact(1);
      this.callbacks.onToast?.(`${vehicle.spec.shortLabel} đã hỏng nặng! Hãy tìm phương tiện khác.`, 'danger');
      const point = this.tmpV1.set(vehicle.position.x, vehicle.position.y + 0.95, vehicle.position.z);
      const normal = this.tmpV2.set(0, 1, 0);
      this.callbacks.onSparks?.(point, normal, 18, 0xffa04a);
    }
    vehicle.interactable.active = false;
    vehicle.highlight.visible = false;
  }

  private syncCollider(vehicle: Vehicle): void {
    const c = Math.abs(Math.cos(vehicle.yaw));
    const s = Math.abs(Math.sin(vehicle.yaw));
    const hx = vehicle.spec.halfWidth * c + vehicle.spec.halfLength * s;
    const hz = vehicle.spec.halfWidth * s + vehicle.spec.halfLength * c;
    this.map.updateDynamicCollider(
      vehicle.collider,
      vehicle.position.x - hx,
      vehicle.position.z - hz,
      vehicle.position.x + hx,
      vehicle.position.z + hz,
      vehicle.position.y,
      vehicle.position.y + vehicle.spec.height,
    );
  }

  /** Toggles first-person cockpit / third-person chase camera while driving. */
  toggleCamera(): boolean {
    this.firstPerson = !this.firstPerson;
    this.audio.interact();
    return this.firstPerson;
  }

  toggleHeadlights(player: Player): boolean {
    const vehicle = player.currentVehicle;
    if (!vehicle || vehicle.wrecked) return false;
    vehicle.headlightsOn = !vehicle.headlightsOn;
    this.audio.interact();
    return vehicle.headlightsOn;
  }

  horn(player: Player): void {
    const vehicle = player.currentVehicle;
    if (!vehicle || vehicle.wrecked || this.hornCooldown > 0) return;
    this.hornCooldown = vehicle.spec.hornCooldown;
    this.audio.vehicleHorn(vehicle.spec.kind);
    this.enemies.alertNoise(vehicle.position, vehicle.spec.hornRadius);
  }

  /** External damage — zombies clawing at the bodywork instead of the driver. */
  damageVehicle(vehicle: Vehicle, amount: number, source?: THREE.Vector3 | null): void {
    if (vehicle.wrecked || amount <= 0) return;
    vehicle.hp = Math.max(0, vehicle.hp - amount);
    if (vehicle.hp <= 0) return; // wreck() fires from the update pass while driven.
    const dx = source ? source.x - vehicle.position.x : 0;
    const dz = source ? source.z - vehicle.position.z : 1;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len;
    const nz = dz / len;
    const point = this.tmpV1.set(
      vehicle.position.x + nx * vehicle.spec.halfWidth * 0.85,
      vehicle.position.y + 0.75 + Math.random() * 0.45,
      vehicle.position.z + nz * vehicle.spec.halfWidth * 0.85,
    );
    this.callbacks.onSparks?.(point, this.tmpV2.set(nx, 0.55, nz), 4, 0xffc27a);
    this.camShake = Math.min(1.1, this.camShake + 0.14 + Math.min(0.28, amount * 0.012));
    this.audio.vehicleImpact(0.24 + Math.min(0.3, amount * 0.012));
  }

  getHudView(player: Player): VehicleHudView | null {
    const vehicle = player.currentVehicle;
    if (!vehicle) return null;
    const speed = vehicle.flatSpeed;
    return {
      kind: vehicle.spec.kind,
      label: vehicle.spec.shortLabel,
      speedKmh: Math.round(speed * 3.6),
      hp: Math.max(0, Math.round(vehicle.hp)),
      maxHp: vehicle.maxHp,
      fuel: Math.max(0, Math.round(vehicle.fuel)),
      headlightsOn: vehicle.headlightsOn,
      firstPerson: this.firstPerson,
      nitro: vehicle.nitroActive,
      handbrake: vehicle.handbrake,
      canExit: speed <= EXIT_SPEED_LIMIT,
      wrecked: vehicle.wrecked,
      hint: this.firstPerson ? 'Góc nhìn: Trong xe' : 'Góc nhìn: Sau xe',
    };
  }

  // -------------------------------------------------------------------------
  // Per-frame simulation
  // -------------------------------------------------------------------------

  update(dt: number, elapsed: number, settings: SettingsData, player: Player, input: Input): void {
    if (this.disposed) return;
    this.elapsed = elapsed;
    this.hornCooldown = Math.max(0, this.hornCooldown - dt);
    const driven = player.currentVehicle && player.alive ? player.currentVehicle : null;
    if (driven) this.updateLook(dt, player, driven, settings);

    for (const vehicle of this.vehicles) {
      const seated = driven === vehicle;
      const isDriven = seated && vehicle.hp > 0 && !vehicle.wrecked;
      this.updateVehicle(vehicle, dt, elapsed, input, isDriven);
      // Wreck when HP hits zero from any source — collision during this pass
      // or external damage (zombie claws, scripts) applied between frames.
      if (seated && vehicle.hp <= 0 && !vehicle.wrecked) this.wreck(vehicle, player);
      this.animateVehicle(vehicle, dt, elapsed, isDriven && !vehicle.wrecked);
    }
    this.pruneBumps(elapsed);

    const active = driven && player.currentVehicle === driven ? driven : null;
    if (active) {
      const ratio = Math.abs(active.forwardSpeed) / active.spec.maxSpeed;
      this.audio.setVehicleState(active.spec.kind, ratio, active.throttleApplied, active.nitroActive);
      this.updateCamera(dt, elapsed, settings, active);
    } else {
      this.audio.setVehicleState(null);
      this.camBlend = 0;
      this.camShake *= Math.exp(-dt * 6);
      this.camFov = settings.fov;
    }
  }

  private updateLook(dt: number, player: Player, vehicle: Vehicle, settings: SettingsData): void {
    const lookX = player.vehicleLookX;
    const lookY = player.vehicleLookY;
    player.vehicleLookX = 0;
    player.vehicleLookY = 0;
    const sens = settings.sensitivity * 0.0021;
    vehicle.lookYaw -= lookX * sens;
    vehicle.lookPitch -= lookY * sens * (settings.invertY ? -1 : 1);
    if (vehicle.lookYaw > Math.PI) vehicle.lookYaw -= Math.PI * 2;
    if (vehicle.lookYaw < -Math.PI) vehicle.lookYaw += Math.PI * 2;
    vehicle.lookPitch = THREE.MathUtils.clamp(vehicle.lookPitch, this.firstPerson ? -1.2 : -0.85, this.firstPerson ? 1.2 : 0.7);
    // Gently re-center the view behind the vehicle while rolling without look input.
    if (Math.abs(vehicle.forwardSpeed) > 3 && Math.abs(lookX) < 0.01) {
      vehicle.lookYaw *= Math.exp(-dt * 1.55);
    }
  }

  private updateVehicle(vehicle: Vehicle, dt: number, elapsed: number, input: Input, isDriven: boolean): void {
    const spec = vehicle.spec;
    let throttle = 0;
    let steerInput = 0;
    let handbrake = false;
    let nitroKey = false;
    if (isDriven) {
      if (input.isDown('KeyW') || input.isDown('ArrowUp')) throttle += 1;
      if (input.isDown('KeyS') || input.isDown('ArrowDown')) throttle -= 1;
      if (input.isDown('KeyA') || input.isDown('ArrowLeft')) steerInput += 1;
      if (input.isDown('KeyD') || input.isDown('ArrowRight')) steerInput -= 1;
      if (Math.abs(input.mobile.moveY) > 0.12) throttle += THREE.MathUtils.clamp(input.mobile.moveY, -1, 1);
      if (Math.abs(input.mobile.moveX) > 0.12) steerInput += THREE.MathUtils.clamp(input.mobile.moveX, -1, 1);
      throttle = THREE.MathUtils.clamp(throttle, -1, 1);
      steerInput = THREE.MathUtils.clamp(steerInput, -1, 1);
      handbrake = input.isDown('Space');
      nitroKey = input.isDown('ShiftLeft') || input.isDown('ShiftRight') || input.mobile.sprint;
    }
    const steerTarget = Math.abs(steerInput) > 0.08 ? steerInput : 0;
    const steerSpeed = Math.abs(steerTarget) > Math.abs(vehicle.steer) ? spec.steerResponse : spec.steerResponse * 1.6;
    vehicle.steer += (steerTarget - vehicle.steer) * Math.min(1, dt * steerSpeed);
    if (Math.abs(vehicle.steer) < 0.002) vehicle.steer = 0;

    if (vehicle.fuel <= 0 || vehicle.wrecked) throttle = 0;
    const fx = -Math.sin(vehicle.yaw);
    const fz = -Math.cos(vehicle.yaw);
    const rx = Math.cos(vehicle.yaw);
    const rz = -Math.sin(vehicle.yaw);
    let vx = vehicle.velocity.x;
    let vz = vehicle.velocity.z;
    let vF = vx * fx + vz * fz;
    let vR = vx * rx + vz * rz;

    const nitroActive = isDriven && nitroKey && throttle > 0.05 && vehicle.fuel > 0 && !vehicle.wrecked && vF > 0.4;
    const topSpeed = spec.maxSpeed + (nitroActive ? spec.nitroMaxExtra : 0);
    const factors = { braking: false };

    if (isDriven && !vehicle.wrecked) {
      if (throttle > 0.01) {
        if (vF < -0.4) {
          vF = Math.min(0, vF + spec.brake * throttle * dt);
          factors.braking = true;
        } else {
          const accel = spec.accel * throttle * (nitroActive ? 1.35 : 1) + (nitroActive ? spec.nitroAccel * throttle : 0);
          vF = Math.min(topSpeed, vF + accel * dt);
        }
      } else if (throttle < -0.01) {
        const t = -throttle;
        if (vF > 0.5) {
          vF = Math.max(0, vF - spec.brake * t * dt);
          factors.braking = true;
        } else {
          vF = Math.max(-spec.reverseSpeed, vF - spec.accel * 0.7 * t * dt);
        }
      } else {
        vF *= Math.exp(-dt * spec.drag);
        vF = moveToward(vF, 0, spec.rollResist * dt);
        if (vF > topSpeed) vF = Math.max(topSpeed, vF - spec.brake * 0.35 * dt);
      }
      if (handbrake) {
        vF = moveToward(vF, 0, spec.handbrakeDecel * dt);
        if (Math.abs(vF) > 0.4) factors.braking = true;
      }
      const fuelUse = spec.fuelUse * (0.18 + 0.82 * Math.abs(throttle)) + (nitroActive ? spec.nitroUse : 0);
      vehicle.fuel = Math.max(0, vehicle.fuel - fuelUse * dt);
    } else {
      const friction = Math.exp(-dt * (vehicle.wrecked || vehicle.hp <= 0 ? 3.6 : spec.idleFriction));
      vF *= friction;
      vR *= friction;
      if (Math.abs(vF) < 0.05) vF = 0;
      if (Math.abs(vR) < 0.05) vR = 0;
    }

    const gripRate = handbrake && isDriven ? spec.driftGrip : spec.grip;
    vR *= Math.exp(-dt * gripRate);

    const speedAbs = Math.abs(vF);
    const speedRatio = Math.min(1.25, speedAbs / spec.maxSpeed);
    const steerGrip = Math.min(1, speedAbs / 2.4);
    const dirSign = vF >= -0.1 ? 1 : -1;
    const turnRate =
      spec.turnRate * (1 - 0.5 * Math.min(1, speedRatio)) * steerGrip * (handbrake && isDriven ? 1.3 : 1);
    vehicle.yaw += vehicle.steer * turnRate * dirSign * dt;
    if (vehicle.yaw > Math.PI) vehicle.yaw -= Math.PI * 2;
    else if (vehicle.yaw < -Math.PI) vehicle.yaw += Math.PI * 2;

    // Reconstruct world velocity with the pre-rotation basis; the heading
    // change then shows up as lateral slip next frame and grip bleeds it off.
    vx = fx * vF + rx * vR;
    vz = fz * vF + rz * vR;

    // Sub-stepped integration + two-sphere capsule collision.
    const tag = vehicle.ignoreTag;
    const traveled = Math.hypot(vx, vz) * dt;
    const steps = Math.max(1, Math.min(8, Math.ceil(traveled / 0.22)));
    const sdt = dt / steps;
    let hitNx = 0;
    let hitNz = 0;
    let impactSpeed = 0;
    let touched = false;
    const limit = MAP_HALF - spec.radius - 0.55;
    for (let step = 0; step < steps; step++) {
      const hfx = -Math.sin(vehicle.yaw);
      const hfz = -Math.cos(vehicle.yaw);
      vehicle.position.x += vx * sdt;
      vehicle.position.z += vz * sdt;
      for (let k = 0; k < 2; k++) {
        const offset = k === 0 ? spec.capsuleOffset : -spec.capsuleOffset;
        this.tmpCircle.set(
          vehicle.position.x + hfx * offset,
          vehicle.position.y + 0.25,
          vehicle.position.z + hfz * offset,
        );
        const ox = this.tmpCircle.x;
        const oz = this.tmpCircle.z;
        const hit = this.map.collideCircleWithNormal(this.tmpCircle, spec.radius, spec.height, tag);
        if (!hit.hit) continue;
        vehicle.position.x += this.tmpCircle.x - ox;
        vehicle.position.z += this.tmpCircle.z - oz;
        const into = -(vx * hit.nx + vz * hit.nz);
        if (into > impactSpeed) impactSpeed = into;
        const vn = vx * hit.nx + vz * hit.nz;
        if (vn < 0) {
          vx -= hit.nx * vn;
          vz -= hit.nz * vn;
        }
        hitNx += hit.nx * hit.depth;
        hitNz += hit.nz * hit.depth;
        touched = true;
      }
      if (vehicle.position.x > limit) {
        vehicle.position.x = limit;
        if (vx > 0) {
          impactSpeed = Math.max(impactSpeed, vx);
          vx = 0;
          hitNx -= 1;
          touched = true;
        }
      } else if (vehicle.position.x < -limit) {
        vehicle.position.x = -limit;
        if (vx < 0) {
          impactSpeed = Math.max(impactSpeed, -vx);
          vx = 0;
          hitNx += 1;
          touched = true;
        }
      }
      if (vehicle.position.z > limit) {
        vehicle.position.z = limit;
        if (vz > 0) {
          impactSpeed = Math.max(impactSpeed, vz);
          vz = 0;
          hitNz -= 1;
          touched = true;
        }
      } else if (vehicle.position.z < -limit) {
        vehicle.position.z = -limit;
        if (vz < 0) {
          impactSpeed = Math.max(impactSpeed, -vz);
          vz = 0;
          hitNz += 1;
          touched = true;
        }
      }
    }

    const groundY = this.map.groundHeightAt(
      vehicle.position.x,
      vehicle.position.z,
      vehicle.position.y + 0.45,
      0.4,
    );
    vehicle.position.y += (groundY - vehicle.position.y) * Math.min(1, dt * 10);

    vehicle.velocity.set(vx, 0, vz);
    vehicle.braking = factors.braking;
    vehicle.impactCooldown = Math.max(0, vehicle.impactCooldown - dt);
    if (touched && impactSpeed > 2.6) {
      const len = Math.hypot(hitNx, hitNz) || 1;
      const nx = hitNx / len;
      const nz = hitNz / len;
      const severity = THREE.MathUtils.clamp((impactSpeed - 2.6) / 12, 0.1, 1);
      if (vehicle.impactCooldown <= 0) {
        vehicle.impactCooldown = 0.3;
        const rawDamage = (impactSpeed - 4.6) * spec.crashDamage;
        const damage = rawDamage > 0 && vehicle.hp > 0 ? Math.min(vehicle.hp, rawDamage) : 0;
        if (damage > 0) vehicle.hp = Math.max(0, vehicle.hp - damage);
        if (isDriven || severity > 0.3) {
          this.audio.vehicleImpact(0.28 + severity * (isDriven ? 0.72 : 0.35));
        }
        if (isDriven) {
          this.camShake = Math.min(1.25, this.camShake + severity * 0.7 + (damage > 24 ? 0.18 : 0));
        }
        const contact = this.tmpV1.set(
          vehicle.position.x - nx * (spec.halfWidth + 0.06),
          vehicle.position.y + 0.45 + Math.random() * 0.3,
          vehicle.position.z - nz * (spec.halfWidth + 0.06),
        );
        this.callbacks.onSparks?.(contact, this.tmpV2.set(nx, 0.4, nz), 4 + Math.floor(severity * 9), 0xffd27a);
        if (impactSpeed > 6) {
          vehicle.velocity.x += nx * Math.min(1.4, impactSpeed * 0.07);
          vehicle.velocity.z += nz * Math.min(1.4, impactSpeed * 0.07);
        }
      }
    }

    const newFx = -Math.sin(vehicle.yaw);
    const newFz = -Math.cos(vehicle.yaw);
    vehicle.prevForwardSpeed = vehicle.forwardSpeed;
    vehicle.forwardSpeed = vehicle.velocity.x * newFx + vehicle.velocity.z * newFz;
    vehicle.throttleApplied = isDriven ? Math.max(0, throttle) : 0;
    vehicle.nitroActive = nitroActive;
    vehicle.handbrake = handbrake && isDriven;

    // Ramming: fast vehicles mow down zombies inside an oriented rectangle.
    const flatSpeed = vehicle.flatSpeed;
    if (isDriven && !vehicle.wrecked && flatSpeed > 6) {
      const dirX = vehicle.velocity.x / flatSpeed;
      const dirZ = vehicle.velocity.z / flatSpeed;
      const rightX = Math.cos(vehicle.yaw);
      const rightZ = -Math.sin(vehicle.yaw);
      for (const enemy of this.enemies.getEnemies()) {
        if (enemy.state === 'dead') continue;
        if (enemy.position.y > vehicle.position.y + spec.height + 0.5) continue;
        const dx = enemy.position.x - vehicle.position.x;
        const dz = enemy.position.z - vehicle.position.z;
        const lx = dx * rightX + dz * rightZ;
        const lz = dx * newFx + dz * newFz;
        if (Math.abs(lx) > spec.halfWidth + enemy.radius * 0.85) continue;
        const reach = spec.halfLength + enemy.radius * 0.85 + flatSpeed * 0.35 * dt + 0.25;
        if (lz < -(spec.halfLength + enemy.radius * 0.6) || lz > reach) continue;
        const nextAllowed = this.bumpCooldown.get(enemy.id) ?? 0;
        if (elapsed < nextAllowed) continue;
        this.bumpCooldown.set(enemy.id, elapsed + 0.42);
        const damage = Math.max(4, (flatSpeed - 4.5) * 7.5 * spec.ramMass);
        const point = this.tmpV4.set(
          enemy.position.x - dirX * enemy.radius * 0.45,
          enemy.position.y + Math.min(enemy.height * 0.62, 1.3),
          enemy.position.z - dirZ * enemy.radius * 0.45,
        );
        const result = this.enemies.hitByVehicle(enemy, damage, this.tmpV3.set(dirX, 0, dirZ), flatSpeed, point);
        if (result.dealt <= 0) continue;
        const slow = THREE.MathUtils.clamp(0.035 + damage * 0.0011, 0.04, 0.2);
        vehicle.velocity.x *= 1 - slow;
        vehicle.velocity.z *= 1 - slow;
        vehicle.forwardSpeed *= 1 - slow;
        this.camShake = Math.min(1.25, this.camShake + 0.2 + Math.min(0.3, flatSpeed * 0.01));
        this.audio.vehicleImpact(0.36 + Math.min(0.42, flatSpeed * 0.02));
        this.callbacks.onSparks?.(point, this.tmpV2.set(-dirX, 0.6, -dirZ), 5, 0xff8a5a);
      }
    }

    // Engine rumble alerts nearby infected while driving.
    if (isDriven && !vehicle.wrecked && flatSpeed > 3) {
      vehicle.noiseTimer -= dt;
      if (vehicle.noiseTimer <= 0) {
        const ratio = Math.min(1, flatSpeed / spec.maxSpeed);
        vehicle.noiseTimer = 0.55;
        const base =
          spec.kind === 'motorbike' ? 7 + ratio * 8 : spec.kind === 'sedan' ? 10 + ratio * 9 : 15 + ratio * 13;
        this.enemies.alertNoise(vehicle.position, base * (nitroActive ? 1.25 : 1));
      }
    } else {
      vehicle.noiseTimer = Math.min(vehicle.noiseTimer, 0.3);
    }

    this.syncCollider(vehicle);
    vehicle.interactable.position.set(vehicle.position.x, 0, vehicle.position.z);
    vehicle.highlight.position.set(vehicle.position.x, 0.07, vehicle.position.z);
  }

  private animateVehicle(vehicle: Vehicle, dt: number, elapsed: number, isDriven: boolean): void {
    const spec = vehicle.spec;
    const model = vehicle.model;
    model.group.position.copy(vehicle.position);
    model.group.rotation.y = vehicle.yaw;

    const speedAbs = Math.abs(vehicle.forwardSpeed);
    const speedRatio = Math.min(1, speedAbs / spec.maxSpeed);
    const accelRaw = (vehicle.forwardSpeed - vehicle.prevForwardSpeed) / Math.max(dt, 0.001);
    const accel = THREE.MathUtils.clamp(accelRaw, -18, 18);
    if (spec.kind === 'motorbike') {
      const rollTarget = vehicle.steer * spec.leanMax * Math.min(1, speedAbs / 5.5) * (vehicle.handbrake ? 1.2 : 1);
      vehicle.lean += (rollTarget - vehicle.lean) * Math.min(1, dt * 7.5);
      vehicle.pitch += (accel * 0.005 - vehicle.pitch) * Math.min(1, dt * 6);
      vehicle.pitch = THREE.MathUtils.clamp(vehicle.pitch, -0.09, 0.11);
    } else {
      const rollTarget = -vehicle.steer * Math.min(1, speedAbs / spec.maxSpeed) * spec.leanMax * (vehicle.handbrake ? 1.4 : 1);
      vehicle.lean += (rollTarget - vehicle.lean) * Math.min(1, dt * 6.5);
      vehicle.pitch += (accel * 0.0034 - vehicle.pitch) * Math.min(1, dt * 6);
      vehicle.pitch = THREE.MathUtils.clamp(vehicle.pitch, -0.05, 0.045);
    }
    model.bodyTilt.rotation.z = vehicle.lean;
    model.bodyTilt.rotation.x = vehicle.pitch;

    const steerVis = vehicle.steer * (1 - 0.45 * speedRatio);
    for (const pivot of model.steerPivots) pivot.rotation.y = steerVis * spec.steerVisual;
    if (model.steering && model.steering !== model.steerPivots[0]) {
      model.steering.rotation.z = vehicle.steer * spec.wheelRotation;
    }
    vehicle.wheelSpin += (vehicle.forwardSpeed / model.wheelRadius) * dt;
    for (const wheel of model.wheels) wheel.rotation.x = -vehicle.wheelSpin;

    // Headlights / beacons use real lights only while driven (see applyLights);
    // parked vehicles keep their emissive lamps glowing without lighting the scene.
    vehicle.applyLights(elapsed, isDriven && vehicle.braking, isDriven);
  }

  private updateCamera(dt: number, elapsed: number, settings: SettingsData, vehicle: Vehicle): void {
    const camera = this.engine.camera;
    const spec = vehicle.spec;
    const speed = vehicle.flatSpeed;
    const speedRatio = Math.min(1.2, speed / spec.maxSpeed);

    const blendTarget = this.firstPerson ? 1 : 0;
    this.camBlend += (blendTarget - this.camBlend) * Math.min(1, dt * 7.5);
    if (Math.abs(this.camBlend - blendTarget) < 0.003) this.camBlend = blendTarget;
    const blend = this.camBlend;

    this.camShake *= Math.exp(-dt * 5.2);
    if (this.camShake < 0.001) this.camShake = 0;
    const shake = this.camShake;
    const shakeX = (Math.random() - 0.5) * shake * 0.16;
    const shakeY = (Math.random() - 0.5) * shake * 0.16;
    const shakeZ = (Math.random() - 0.5) * shake * 0.16;
    const shakeRoll = (Math.random() - 0.5) * shake * 0.055;

    const heading = vehicle.yaw + vehicle.lookYaw;
    const lookPitch = vehicle.lookPitch;
    const rightX = Math.cos(vehicle.yaw);
    const rightZ = -Math.sin(vehicle.yaw);
    const fwdX = -Math.sin(vehicle.yaw);
    const fwdZ = -Math.cos(vehicle.yaw);

    // First-person seat / cabin position.
    const vib = (0.004 + 0.012 * speedRatio) * (spec.kind === 'motorbike' ? 1.25 : 1);
    const fpX = vehicle.position.x + rightX * spec.seatX - fwdX * spec.seatZ;
    const fpY =
      vehicle.position.y +
      spec.eyeHeight +
      Math.sin(elapsed * (7 + speed * 0.55)) * vib +
      Math.sin(elapsed * 23) * vib * 0.35;
    const fpZ = vehicle.position.z + rightZ * spec.seatX - fwdZ * spec.seatZ;
    const fpRoll =
      (spec.kind === 'motorbike' ? vehicle.lean * 0.7 : vehicle.lean * 0.4) +
      Math.sin(elapsed * 5.1) * vib * 0.3 +
      shakeRoll;
    this.tmpEuler.set(lookPitch, heading, fpRoll, 'YXZ');
    this.tmpQuatA.setFromEuler(this.tmpEuler);

    // Third-person orbit behind the vehicle, pulled in by walls.
    const orbitPitch = THREE.MathUtils.clamp(lookPitch, -0.85, 0.7);
    const dist = spec.camDistance + speedRatio * 1.4;
    const camHeadingX = -Math.sin(heading);
    const camHeadingZ = -Math.cos(heading);
    const tgtX = vehicle.position.x + camHeadingX * (spec.halfLength * 0.25);
    const tgtY = vehicle.position.y + spec.camLookHeight;
    const tgtZ = vehicle.position.z + camHeadingZ * (spec.halfLength * 0.25);
    const horiz = Math.cos(orbitPitch) * dist;
    let desiredX = tgtX - camHeadingX * horiz;
    let desiredZ = tgtZ - camHeadingZ * horiz;
    const baseHeight = spec.camHeight - spec.camLookHeight;
    let desiredY =
      tgtY + baseHeight * Math.cos(orbitPitch) - Math.sin(orbitPitch) * dist * 0.72;
    desiredY = Math.max(vehicle.position.y + 0.35, desiredY);

    this.tmpCamTarget.set(tgtX, tgtY, tgtZ);
    const dirX = desiredX - tgtX;
    const dirY = desiredY - tgtY;
    const dirZ = desiredZ - tgtZ;
    const fullDist = Math.hypot(dirX, dirY, dirZ);
    if (fullDist > 0.01) {
      this.tmpV1.set(dirX / fullDist, dirY / fullDist, dirZ / fullDist);
      const hit = this.map.raycast(this.tmpCamTarget, this.tmpV1, fullDist + 0.2, vehicle.ignoreTag);
      if (hit && hit.distance < fullDist) {
        const allowed = Math.max(0.55, hit.distance - 0.3);
        const k = allowed / fullDist;
        desiredX = tgtX + dirX * k;
        desiredY = tgtY + dirY * k;
        desiredZ = tgtZ + dirZ * k;
      }
    }

    // Camera shake never pushes the chase camera through walls: skip offset on tiny hits.
    const tpRoll = (spec.kind === 'motorbike' ? vehicle.lean * 0.16 : 0) + shakeRoll;
    this.tmpEyeVec.set(desiredX, desiredY, desiredZ);
    this.tmpLookMatrix.lookAt(this.tmpEyeVec, this.tmpCamTarget, this.upVec);
    this.tmpQuatB.setFromRotationMatrix(this.tmpLookMatrix);
    this.tmpQuatRoll.setFromAxisAngle(this.zAxis, tpRoll);
    this.tmpQuatB.multiply(this.tmpQuatRoll);

    camera.position.set(
      THREE.MathUtils.lerp(desiredX, fpX, blend) + shakeX,
      THREE.MathUtils.lerp(desiredY, fpY, blend) + shakeY,
      THREE.MathUtils.lerp(desiredZ, fpZ, blend) + shakeZ,
    );
    camera.quaternion.slerpQuaternions(this.tmpQuatB, this.tmpQuatA, blend);

    const targetFov =
      settings.fov + speedRatio * 6.5 + (vehicle.nitroActive ? 8.5 : 0) + blend * (spec.kind === 'motorbike' ? 5 : 3);
    this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 4.5);
    if (this.camFov > 20 && Math.abs(camera.fov - this.camFov) > 0.01) {
      camera.fov = this.camFov;
      camera.updateProjectionMatrix();
    }
  }

  private pruneBumps(elapsed: number): void {
    if (this.bumpCooldown.size === 0) return;
    for (const [id, until] of this.bumpCooldown) {
      if (until + 1.5 < elapsed) this.bumpCooldown.delete(id);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.audio.setVehicleState(null);
    for (const vehicle of this.vehicles) {
      vehicle.model.group.removeFromParent();
      vehicle.model.dispose();
      vehicle.highlight.removeFromParent();
      vehicle.highlight.geometry.dispose();
      (vehicle.highlight.material as THREE.Material).dispose();
      this.map.removeDynamicCollider(vehicle.collider);
      const index = this.map.interactables.indexOf(vehicle.interactable);
      if (index >= 0) this.map.interactables.splice(index, 1);
    }
    this.vehicles.length = 0;
  }
}
