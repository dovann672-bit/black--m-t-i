import * as THREE from 'three';
import type { Engine } from './Engine';
import type { Input } from './Input';
import type { AudioManager } from './AudioManager';
import type { SettingsData } from './Settings';
import type { Player } from './Player';
import type { OpenMapBuilder } from './OpenMapBuilder';
import { buildWeaponModel, type WeaponModel } from './WeaponModels';
import {
  ATTACHMENT_CATEGORIES,
  computeWeaponStats,
  FIRE_MODE_LABELS,
  WEAPON_BASES,
  WEAPON_IDS,
  type EquippedAttachments,
  type FireMode,
  type PlayerProfile,
  type WeaponId,
  type WeaponStats,
} from './WeaponData';

const FLASH_DURATION = 0.06;
const SWITCH_TIME = 0.4;
const PUMP_DURATION = 0.68;

const HIP_POSITIONS: Record<WeaponId, [number, number, number]> = {
  stv380: [0.24, -0.24, -0.45],
  m870: [0.245, -0.24, -0.42],
  mpv9: [0.225, -0.22, -0.4],
  k54: [0.21, -0.205, -0.42],
};

export interface ShotPayload {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  damage: number;
  stats: WeaponStats;
  weaponId: WeaponId;
}

export interface WeaponCallbacks {
  onShot?: (shot: ShotPayload) => void;
  onNoise?: (position: THREE.Vector3, radius: number) => void;
  onWeaponChanged?: (weaponId: WeaponId) => void;
  onFireModeChanged?: (mode: FireMode) => void;
}

export interface WeaponUiState {
  weaponId: WeaponId;
  weaponName: string;
  subtitle: string;
  fireMode: FireMode;
  fireModeLabel: string;
  ammoInMag: number;
  magSize: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  reloadLabel: string;
  suppressed: boolean;
  laser: boolean;
  ads: number;
  equipped: EquippedAttachments;
}

interface SmokeParticle {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  startOpacity: number;
  active: boolean;
}

interface ShellParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  angular: THREE.Vector3;
  life: number;
  active: boolean;
  bounced: boolean;
}

function angleDelta(value: number): number {
  let result = value;
  while (result > Math.PI) result -= Math.PI * 2;
  while (result < -Math.PI) result += Math.PI * 2;
  return result;
}

/**
 * Runtime weapon controller: firing, recoil, spread, reloads, fire modes,
 * weapon switching, procedural viewmodel animation, muzzle flash, smoke,
 * ejected brass, laser sight and all attachment-driven stat changes.
 */
export class WeaponSystem {
  callbacks: WeaponCallbacks = {};

  private readonly engine: Engine;
  private readonly player: Player;
  private readonly map: OpenMapBuilder;
  private readonly input: Input;
  private readonly audio: AudioManager;
  private readonly profile: PlayerProfile;
  private readonly stats = {} as Record<WeaponId, WeaponStats>;
  private readonly ammo = {} as Record<WeaponId, { mag: number; reserve: number }>;
  private readonly fireModes = {} as Record<WeaponId, FireMode>;
  private readonly smokePool: SmokeParticle[] = [];
  private readonly shellPool: ShellParticle[] = [];
  private readonly flashSprite: THREE.Sprite;
  private readonly flashMaterial: THREE.SpriteMaterial;
  private readonly muzzleLight: THREE.PointLight;
  private readonly laserLine: THREE.Line;
  private readonly laserGeometry: THREE.BufferGeometry;
  private readonly laserMaterial: THREE.LineBasicMaterial;
  private readonly shellGeometry: THREE.CylinderGeometry;
  private readonly shellMaterial: THREE.MeshStandardMaterial;
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private model: WeaponModel | null = null;
  private current: WeaponId = 'stv380';
  private loadoutSignature = '';
  private reloading = false;
  private reloadShellMode = false;
  private reloadTimer = 0;
  private reloadTotal = 1;
  private fireCooldown = 0;
  private switchTimer = 0;
  private pumpTimer = 0;
  private pumpOffset = 0;
  private pumpEjected = false;
  private slideKick = 0;
  private recoilKick = 0;
  private flashTimer = 0;
  private flashIntensity = 0;
  private meleeTimer = 0;
  private meleeDuration = 0.34;
  private burstRemaining = 0;
  private triggerHeld = false;
  private adsBlend = 0;
  private sprintBlend = 0;
  private swayX = 0;
  private swayY = 0;
  private prevYaw = 0;
  private prevPitch = 0;
  private currentFov = 80;
  private smokeIndex = 0;
  private shellIndex = 0;
  private disposed = false;

  constructor(
    engine: Engine,
    player: Player,
    map: OpenMapBuilder,
    input: Input,
    audio: AudioManager,
    profile: PlayerProfile,
  ) {
    this.engine = engine;
    this.player = player;
    this.map = map;
    this.input = input;
    this.audio = audio;
    this.profile = profile;

    for (const id of WEAPON_IDS) {
      const stats = computeWeaponStats(id, profile.weapons[id].equipped);
      this.stats[id] = stats;
      this.ammo[id] = { mag: stats.magSize, reserve: stats.reserveMax };
    }
    this.fireModes.stv380 = 'auto';
    this.fireModes.m870 = 'pump';
    this.fireModes.mpv9 = 'auto';
    this.fireModes.k54 = 'single';

    this.flashMaterial = new THREE.SpriteMaterial({
      map: engine.textures.createMuzzleFlash(),
      color: new THREE.Color(2.4, 1.75, 1.05),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    this.flashSprite = new THREE.Sprite(this.flashMaterial);
    this.flashSprite.visible = false;
    this.flashSprite.renderOrder = 20;

    this.muzzleLight = new THREE.PointLight(0xffb36a, 0, 12, 2);
    this.muzzleLight.position.set(0.17, -0.1, -0.95);
    this.engine.camera.add(this.muzzleLight);

    const smokeTexture = engine.textures.createSmoke();
    for (let i = 0; i < 10; i++) {
      const material = new THREE.SpriteMaterial({
        map: smokeTexture,
        color: 0x9aa4b1,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      sprite.renderOrder = 6;
      engine.scene.add(sprite);
      this.smokePool.push({
        sprite,
        material,
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        startScale: 0.1,
        endScale: 0.5,
        startOpacity: 0.24,
        active: false,
      });
    }

    this.shellGeometry = new THREE.CylinderGeometry(0.0105, 0.0105, 0.036, 8);
    this.shellMaterial = new THREE.MeshStandardMaterial({
      color: 0xc59b47,
      metalness: 0.9,
      roughness: 0.3,
      envMapIntensity: 1.4,
    });
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(this.shellGeometry, this.shellMaterial);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.frustumCulled = false;
      engine.scene.add(mesh);
      this.shellPool.push({
        mesh,
        velocity: new THREE.Vector3(),
        angular: new THREE.Vector3(),
        life: 0,
        active: false,
        bounced: false,
      });
    }

    this.laserGeometry = new THREE.BufferGeometry();
    this.laserGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, -10]), 3),
    );
    this.laserMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(2.2, 0.18, 0.12),
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    this.laserLine = new THREE.Line(this.laserGeometry, this.laserMaterial);
    this.laserLine.frustumCulled = false;
    this.laserLine.visible = false;
    this.laserLine.renderOrder = 7;
    engine.scene.add(this.laserLine);

    this.currentFov = engine.camera.fov;
    this.prevYaw = player.yaw;
    this.prevPitch = player.pitch;
    this.rebuildCurrentModel();
  }

  getCurrentWeapon(): WeaponId {
    return this.current;
  }

  getCurrentStats(): WeaponStats {
    return this.stats[this.current];
  }

  getAmmo(weaponId: WeaponId): { mag: number; reserve: number } {
    return this.ammo[weaponId];
  }

  getUiState(): WeaponUiState {
    const stats = this.stats[this.current];
    const base = WEAPON_BASES[this.current];
    const ammo = this.ammo[this.current];
    const mode = this.fireModes[this.current];
    let reloadProgress = 0;
    if (this.reloading) {
      reloadProgress = this.reloadShellMode
        ? 1 - ammo.mag / Math.max(1, stats.magSize)
        : THREE.MathUtils.clamp(1 - this.reloadTimer / this.reloadTotal, 0, 1);
    }
    return {
      weaponId: this.current,
      weaponName: base.name,
      subtitle: base.subtitle,
      fireMode: mode,
      fireModeLabel: FIRE_MODE_LABELS[mode],
      ammoInMag: ammo.mag,
      magSize: stats.magSize,
      reserve: ammo.reserve,
      reloading: this.reloading,
      reloadProgress,
      reloadLabel: this.reloading
        ? this.reloadShellMode
          ? 'ĐANG NẠP TỪNG VIÊN'
          : 'ĐANG THAY BĂNG ĐẠN'
        : '',
      suppressed: stats.suppressed,
      laser: stats.laser,
      ads: this.adsBlend,
      equipped: this.profile.weapons[this.current].equipped,
    };
  }

  /** Recomputes stats after buying / equipping attachments in the armory. */
  refreshLoadout(): void {
    if (this.disposed) return;
    const previousStats = this.stats[this.current];
    const currentAmmo = this.ammo[this.current];
    const wasFull = currentAmmo.mag >= previousStats.magSize;
    let loadoutChanged = false;
    for (const id of WEAPON_IDS) {
      const stats = computeWeaponStats(id, this.profile.weapons[id].equipped);
      this.stats[id] = stats;
      const ammo = this.ammo[id];
      ammo.reserve = Math.min(ammo.reserve, stats.reserveMax);
      if (id === this.current && wasFull) ammo.mag = stats.magSize;
      ammo.mag = Math.min(ammo.mag, stats.magSize);
      if (!stats.fireModes.includes(this.fireModes[id])) this.fireModes[id] = stats.fireModes[0];
      if (id === this.current) {
        const signature = this.equippedSignature(id);
        if (signature !== this.loadoutSignature) loadoutChanged = true;
      }
    }
    if (loadoutChanged) this.rebuildCurrentModel();
  }

  private equippedSignature(id: WeaponId): string {
    const equipped = this.profile.weapons[id].equipped;
    return ATTACHMENT_CATEGORIES.map((category) => equipped[category] ?? '').join('|');
  }

  private rebuildCurrentModel(): void {
    if (this.model) {
      this.model.group.remove(this.flashSprite);
      this.model.dispose();
      this.model = null;
    }
    const model = buildWeaponModel(this.current, this.profile.weapons[this.current].equipped);
    this.model = model;
    this.engine.camera.add(model.group);
    this.flashSprite.position.copy(model.muzzle.position);
    this.flashSprite.position.z -= 0.055;
    model.group.add(this.flashSprite);
    const hip = HIP_POSITIONS[this.current];
    model.group.position.set(hip[0], hip[1], hip[2]);
    this.flashSprite.visible = false;
    this.loadoutSignature = this.equippedSignature(this.current);
  }

  switchWeapon(id: WeaponId): void {
    if (this.disposed || id === this.current) return;
    this.reloading = false;
    this.reloadTimer = 0;
    this.burstRemaining = 0;
    this.pumpTimer = 0;
    this.pumpOffset = 0;
    this.pumpEjected = false;
    this.slideKick = 0;
    this.recoilKick = 0;
    this.flashTimer = 0;
    this.flashSprite.visible = false;
    this.switchTimer = SWITCH_TIME;
    this.fireCooldown = Math.max(this.fireCooldown, 0.2);
    this.adsBlend = 0;
    this.current = id;
    this.rebuildCurrentModel();
    this.audio.weaponSwitch();
    this.callbacks.onWeaponChanged?.(id);
  }

  switchCycle(direction: number): void {
    const index = WEAPON_IDS.indexOf(this.current);
    const next = (index + direction + WEAPON_IDS.length) % WEAPON_IDS.length;
    this.switchWeapon(WEAPON_IDS[next]);
  }

  toggleFireMode(): void {
    const stats = this.stats[this.current];
    if (stats.fireModes.length <= 1) return;
    const index = stats.fireModes.indexOf(this.fireModes[this.current]);
    const next = stats.fireModes[(index + 1) % stats.fireModes.length];
    this.fireModes[this.current] = next;
    this.burstRemaining = 0;
    this.audio.interact();
    this.callbacks.onFireModeChanged?.(next);
  }

  /** Adds reserve ammunition to every weapon (supply crates). Returns the total rounds added. */
  addReserveToAll(amount: number): number {
    let added = 0;
    for (const id of WEAPON_IDS) {
      const stats = this.stats[id];
      const ammo = this.ammo[id];
      const before = ammo.reserve;
      ammo.reserve = Math.min(stats.reserveMax, ammo.reserve + amount);
      added += ammo.reserve - before;
    }
    return added;
  }

  /** Plays a quick rifle-butt swing on the viewmodel when the player melees. */
  triggerMelee(): void {
    if (this.disposed) return;
    this.meleeTimer = this.meleeDuration;
    this.burstRemaining = 0;
  }

  startReload(): void {
    if (this.reloading || this.switchTimer > 0 || !this.player.alive) return;
    const stats = this.stats[this.current];
    const ammo = this.ammo[this.current];
    if (ammo.mag >= stats.magSize || ammo.reserve <= 0) return;
    this.reloading = true;
    this.reloadShellMode = stats.shellByShell;
    this.reloadTotal = Math.max(0.2, stats.reloadTime);
    this.reloadTimer = this.reloadTotal;
    this.burstRemaining = 0;
    this.audio.reload(WEAPON_BASES[this.current].sound, false);
  }

  private computeShotDirection(forward: THREE.Vector3, spreadDegrees: number, out: THREE.Vector3): THREE.Vector3 {
    const spread = Math.tan(THREE.MathUtils.degToRad(Math.max(0, spreadDegrees)));
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(Math.random()) * spread;
    this.tmpRight.crossVectors(forward, new THREE.Vector3(0, 1, 0));
    if (this.tmpRight.lengthSq() < 1e-6) this.tmpRight.set(1, 0, 0);
    this.tmpRight.normalize();
    this.tmpUp.crossVectors(this.tmpRight, forward).normalize();
    out.copy(forward)
      .addScaledVector(this.tmpRight, Math.cos(angle) * radius)
      .addScaledVector(this.tmpUp, Math.sin(angle) * radius)
      .normalize();
    return out;
  }

  private fireShot(): void {
    const stats = this.stats[this.current];
    const base = WEAPON_BASES[this.current];
    const ammo = this.ammo[this.current];
    if (ammo.mag <= 0) return;
    ammo.mag -= 1;
    this.fireCooldown = 60 / stats.rpm;

    const camera = this.engine.camera;
    camera.updateMatrixWorld();
    const origin = camera.position.clone();
    camera.getWorldDirection(this.tmpForward);
    const forward = this.tmpForward.clone();

    let spread = THREE.MathUtils.lerp(stats.spreadHip, stats.spreadAds, this.adsBlend);
    spread *= 1 + Math.min(1.5, this.player.horizontalSpeed * 0.085);
    if (this.player.crouching) spread *= 0.84;
    if (!this.player.grounded) spread *= 1.6;

    for (let pellet = 0; pellet < stats.pellets; pellet++) {
      const direction = this.computeShotDirection(forward, spread, this.tmpDir).clone();
      this.callbacks.onShot?.({
        origin: origin.clone(),
        direction,
        damage: stats.damage,
        stats,
        weaponId: this.current,
      });
    }

    this.audio.playShot(base.sound, stats.suppressed);
    this.callbacks.onNoise?.(this.player.position, stats.noiseRadius);

    // Muzzle flash sprite + dynamic light
    const flashScale = stats.suppressed ? 0.2 : 0.36 + Math.random() * 0.14 + (stats.pellets > 1 ? 0.1 : 0);
    this.flashSprite.scale.set(flashScale, flashScale, 1);
    this.flashMaterial.rotation = Math.random() * Math.PI * 2;
    this.flashSprite.visible = true;
    this.flashTimer = FLASH_DURATION;
    this.flashIntensity = stats.suppressed ? 5.5 : 21;
    this.muzzleLight.intensity = this.flashIntensity;

    this.spawnSmoke(stats.suppressed ? 1 : 2);

    if (stats.shellByShell) {
      this.pumpTimer = PUMP_DURATION;
      this.pumpEjected = false;
    } else {
      this.spawnShell();
      if (this.current === 'k54') this.slideKick = 1;
      else this.slideKick = Math.min(1, this.slideKick + 0.8);
    }

    this.recoilKick = Math.min(2.2, this.recoilKick + (stats.shellByShell ? 1.7 : 0.85));

    const adsDamp = 1 - this.adsBlend * 0.22;
    const pitchKick = THREE.MathUtils.degToRad(stats.recoilV) * adsDamp * 0.62;
    this.player.pitch = Math.min(1.45, this.player.pitch + pitchKick);
    this.player.yaw += (Math.random() - 0.5) * 2 * THREE.MathUtils.degToRad(stats.recoilH) * adsDamp;
    this.player.addShake(stats.shellByShell ? 0.3 : 0.075);
    this.prevPitch = this.player.pitch;
    this.prevYaw = this.player.yaw;
  }

  private spawnSmoke(count: number): void {
    if (!this.model) return;
    this.model.muzzle.getWorldPosition(this.tmpVec);
    this.engine.camera.getWorldDirection(this.tmpForward);
    for (let i = 0; i < count; i++) {
      const particle = this.smokePool[this.smokeIndex % this.smokePool.length];
      this.smokeIndex += 1;
      particle.sprite.position.copy(this.tmpVec);
      particle.sprite.position.x += (Math.random() - 0.5) * 0.04;
      particle.sprite.position.y += (Math.random() - 0.5) * 0.04;
      particle.sprite.position.z += (Math.random() - 0.5) * 0.04;
      particle.velocity
        .copy(this.tmpForward)
        .multiplyScalar(0.55 + Math.random() * 0.35)
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.35, 0.28 + Math.random() * 0.3, (Math.random() - 0.5) * 0.35))
        .addScaledVector(this.player.velocity, 0.35);
      particle.life = 0.75 + Math.random() * 0.3;
      particle.maxLife = particle.life;
      particle.startScale = 0.09 + Math.random() * 0.04;
      particle.endScale = 0.46 + Math.random() * 0.16;
      particle.startOpacity = 0.22;
      particle.active = true;
      particle.sprite.visible = true;
      particle.sprite.scale.set(particle.startScale, particle.startScale, 1);
      particle.material.opacity = particle.startOpacity;
      particle.material.rotation = Math.random() * Math.PI * 2;
    }
  }

  private spawnShell(): void {
    if (!this.model) return;
    this.model.ejectionPort.getWorldPosition(this.tmpVec);
    const camera = this.engine.camera;
    camera.updateMatrixWorld();
    this.tmpRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.tmpUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    this.tmpForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    for (let attempt = 0; attempt < this.shellPool.length; attempt++) {
      const shell = this.shellPool[this.shellIndex % this.shellPool.length];
      this.shellIndex += 1;
      if (shell.active) continue;
      shell.mesh.position.copy(this.tmpVec);
      shell.velocity
        .copy(this.tmpRight)
        .multiplyScalar(1.3 + Math.random() * 0.8)
        .addScaledVector(this.tmpUp, 0.95 + Math.random() * 0.75)
        .addScaledVector(this.tmpForward, -0.15 + Math.random() * 0.35)
        .addScaledVector(this.player.velocity, 0.65);
      shell.angular.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
      shell.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      shell.life = 2.6;
      shell.active = true;
      shell.bounced = false;
      shell.mesh.visible = true;
      shell.mesh.scale.setScalar(this.stats[this.current].shellByShell ? 1.5 : 1);
      break;
    }
  }

  private updateParticles(dt: number): void {
    for (const particle of this.smokePool) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        particle.sprite.visible = false;
        continue;
      }
      const t = 1 - particle.life / particle.maxLife;
      particle.sprite.position.addScaledVector(particle.velocity, dt);
      particle.velocity.multiplyScalar(Math.exp(-dt * 2.1));
      particle.velocity.y += dt * 0.22;
      const scale = particle.startScale + (particle.endScale - particle.startScale) * t;
      particle.sprite.scale.set(scale, scale, 1);
      particle.material.opacity = particle.startOpacity * (1 - t) * (1 - t * 0.3);
    }
    for (const shell of this.shellPool) {
      if (!shell.active) continue;
      shell.life -= dt;
      if (shell.life <= 0) {
        shell.active = false;
        shell.mesh.visible = false;
        continue;
      }
      shell.velocity.y -= 12.5 * dt;
      shell.mesh.position.addScaledVector(shell.velocity, dt);
      shell.mesh.rotation.x += shell.angular.x * dt;
      shell.mesh.rotation.y += shell.angular.y * dt;
      shell.mesh.rotation.z += shell.angular.z * dt;
      if (shell.mesh.position.y < 0.03) {
        shell.mesh.position.y = 0.03;
        if (!shell.bounced) {
          shell.bounced = true;
          if (Math.random() < 0.75) this.audio.shellClink();
        }
        shell.velocity.y = Math.abs(shell.velocity.y) * 0.32;
        shell.velocity.x *= 0.55;
        shell.velocity.z *= 0.55;
        shell.angular.multiplyScalar(0.5);
        if (shell.velocity.y < 0.25) {
          shell.velocity.y = 0;
          shell.angular.set(0, 0, 0);
        }
      }
    }
  }

  update(dt: number, elapsed: number, settings: SettingsData): void {
    if (this.disposed) return;
    const camera = this.engine.camera;
    const player = this.player;
    const input = this.input;

    this.updateParticles(dt);

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      this.muzzleLight.intensity = this.flashIntensity * Math.max(0, this.flashTimer / FLASH_DURATION);
      if (this.flashTimer <= 0) {
        this.flashSprite.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    if (!player.alive || player.currentVehicle) {
      if (this.model) this.model.group.visible = false;
      this.laserLine.visible = false;
      this.adsBlend = 0;
      player.aiming = false;
      return;
    }
    if (this.model) this.model.group.visible = true;

    // Weapon selection input
    for (let i = 0; i < WEAPON_IDS.length; i++) {
      if (input.wasPressed(`Digit${i + 1}`)) this.switchWeapon(WEAPON_IDS[i]);
    }
    const wheel = input.consumeWheel();
    if (wheel !== 0) this.switchCycle(wheel > 0 ? 1 : -1);

    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.switchTimer > 0) this.switchTimer = Math.max(0, this.switchTimer - dt);
    if (this.meleeTimer > 0) this.meleeTimer = Math.max(0, this.meleeTimer - dt);
    this.recoilKick *= Math.exp(-dt * 11);
    if (this.recoilKick < 0.002) this.recoilKick = 0;
    this.slideKick *= Math.exp(-dt * 18);
    if (this.slideKick < 0.002) this.slideKick = 0;

    const stats = this.stats[this.current];
    const base = WEAPON_BASES[this.current];
    const ammo = this.ammo[this.current];

    if (input.wasPressed('KeyR')) this.startReload();

    // Reload progression
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        if (this.reloadShellMode) {
          if (ammo.mag < stats.magSize && ammo.reserve > 0) {
            ammo.mag += 1;
            ammo.reserve -= 1;
            this.audio.reload('shotgun', true);
          }
          if (ammo.mag < stats.magSize && ammo.reserve > 0) {
            this.reloadTimer = Math.max(0.2, stats.reloadTime);
            this.reloadTotal = this.reloadTimer;
          } else {
            this.reloading = false;
            this.reloadTimer = 0;
            this.audio.shellClink();
          }
        } else {
          const needed = stats.magSize - ammo.mag;
          const taken = Math.min(needed, ammo.reserve);
          ammo.mag += taken;
          ammo.reserve -= taken;
          this.reloading = false;
          this.reloadTimer = 0;
          this.audio.shellClink();
        }
      }
    }

    // Aim down sights
    const wantAim =
      (input.isMouseDown(2) || input.mobile.aim) &&
      !player.sprinting &&
      this.switchTimer <= 0 &&
      !this.reloading;
    player.aiming = wantAim;
    const aimTarget = wantAim ? 1 : 0;
    const adsLerp = aimTarget > this.adsBlend ? 12 * stats.adsSpeed + 3 : 14;
    this.adsBlend += (aimTarget - this.adsBlend) * Math.min(1, dt * adsLerp);
    if (this.adsBlend < 0.001) this.adsBlend = 0;
    this.sprintBlend += ((player.sprinting ? 1 : 0) - this.sprintBlend) * Math.min(1, dt * 9);

    // Pump action
    if (this.pumpTimer > 0) {
      this.pumpTimer = Math.max(0, this.pumpTimer - dt);
      const progress = 1 - this.pumpTimer / PUMP_DURATION;
      const wave = Math.sin(Math.min(1, progress / 0.82) * Math.PI);
      this.pumpOffset = wave * 0.088;
      if (!this.pumpEjected && progress > 0.4) {
        this.pumpEjected = true;
        this.spawnShell();
      }
      if (this.pumpTimer <= 0) this.pumpOffset = 0;
    } else {
      this.pumpOffset = 0;
    }

    // Trigger handling
    const triggerDown = input.isMouseDown(0);
    const triggerPressed = triggerDown && !this.triggerHeld;
    this.triggerHeld = triggerDown;

    if (this.switchTimer <= 0) {
      if (input.wasPressed('KeyB')) this.toggleFireMode();

      // Firing interrupts a shell-by-shell reload (if at least one shell is loaded).
      if (triggerPressed && this.reloading && stats.shellByShell && ammo.mag > 0) {
        this.reloading = false;
        this.reloadTimer = 0;
      }

      if (triggerPressed && ammo.mag <= 0 && !this.reloading) {
        this.audio.empty();
        if (ammo.reserve > 0) this.startReload();
      }

      if (!this.reloading) {
        const mode = this.fireModes[this.current];
        if (mode === 'auto') {
          if (triggerDown && this.fireCooldown <= 0 && ammo.mag > 0) {
            this.fireShot();
          }
        } else if (mode === 'burst') {
          if (triggerPressed && this.burstRemaining <= 0 && this.fireCooldown <= 0 && ammo.mag > 0) {
            this.fireShot();
            this.burstRemaining = 2;
          }
          if (this.burstRemaining > 0 && this.fireCooldown <= 0) {
            if (ammo.mag > 0) {
              this.fireShot();
              this.burstRemaining -= 1;
            } else {
              this.burstRemaining = 0;
            }
          }
        } else {
          if (triggerPressed && this.fireCooldown <= 0 && ammo.mag > 0) {
            this.fireShot();
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Viewmodel animation
    // -----------------------------------------------------------------------
    const model = this.model;
    if (model) {
      if (model.slide) model.slide.position.z = this.slideKick * 0.034;
      if (model.pump) model.pump.position.z = this.pumpOffset;

      const yawDelta = angleDelta(player.yaw - this.prevYaw);
      const pitchDelta = player.pitch - this.prevPitch;
      this.swayX += (THREE.MathUtils.clamp(-yawDelta * 1.7, -0.03, 0.03) - this.swayX) * Math.min(1, dt * 9);
      this.swayY += (THREE.MathUtils.clamp(pitchDelta * 1.7, -0.03, 0.03) - this.swayY) * Math.min(1, dt * 9);

      const hip = HIP_POSITIONS[this.current];
      const sight = model.sightAnchor.position;
      let px = THREE.MathUtils.lerp(hip[0], -sight.x + 0.0, this.adsBlend);
      let py = THREE.MathUtils.lerp(hip[1], -sight.y, this.adsBlend);
      let pz = THREE.MathUtils.lerp(hip[2], base.adsZ, this.adsBlend);
      let rx = 0;
      let ry = 0.035 * (1 - this.adsBlend);
      let rz = 0;

      const adsSwayScale = 1 - this.adsBlend * 0.84;
      px += this.swayX * adsSwayScale + Math.sin(elapsed * 1.15) * 0.004 * adsSwayScale;
      py += this.swayY * adsSwayScale + Math.cos(elapsed * 1.7) * 0.0035 * adsSwayScale;
      ry += -THREE.MathUtils.clamp(yawDelta * 1.1, -0.08, 0.08) * adsSwayScale + Math.sin(elapsed * 0.9) * 0.012 * adsSwayScale;
      rx += THREE.MathUtils.clamp(pitchDelta * 1.1, -0.08, 0.08) * adsSwayScale + Math.cos(elapsed * 1.3) * 0.008 * adsSwayScale;
      rz += Math.sin(elapsed * 1.1) * 0.008 * adsSwayScale;

      const moveBlend = Math.min(1, player.horizontalSpeed / 4.3);
      if (moveBlend > 0.03) {
        const bobFreq = elapsed * (7.2 + player.horizontalSpeed * 0.55);
        px += Math.sin(bobFreq) * 0.013 * moveBlend * adsSwayScale;
        py += Math.abs(Math.cos(bobFreq)) * 0.012 * moveBlend * adsSwayScale;
      }

      const sb = this.sprintBlend;
      px += sb * 0.055;
      py -= sb * 0.08;
      pz += sb * 0.035;
      rx -= sb * 0.34;
      ry += sb * 0.46;
      rz += sb * 0.3;

      if (this.reloading) {
        const progress = THREE.MathUtils.clamp(1 - this.reloadTimer / this.reloadTotal, 0, 1);
        const wave = Math.sin(progress * Math.PI);
        py -= wave * 0.078;
        px -= wave * 0.026;
        rz += wave * 0.45;
        rx -= wave * 0.24;
        ry += wave * 0.14;
      }

      const switchFactor = this.switchTimer / SWITCH_TIME;
      if (switchFactor > 0) {
        py -= switchFactor * 0.4;
        rx -= switchFactor * 0.6;
        px += switchFactor * 0.04;
      }

      if (this.meleeTimer > 0) {
        const meleeProgress = 1 - this.meleeTimer / this.meleeDuration;
        const swing = Math.sin(Math.min(1, meleeProgress * 1.08) * Math.PI);
        px -= swing * 0.2;
        py += swing * 0.07;
        pz -= swing * 0.16;
        rx += swing * 0.55;
        ry += swing * 0.95;
        rz -= swing * 0.7;
      }

      pz += this.recoilKick * 0.048;
      rx += this.recoilKick * 0.075;
      rz += this.recoilKick * 0.022;
      py += this.recoilKick * 0.01;

      model.group.position.set(px, py, pz);
      model.group.rotation.set(rx, ry, rz);
    }

    // Field of view: ADS zoom + slight sprint widening
    const zoom = THREE.MathUtils.lerp(1, stats.adsZoom, this.adsBlend);
    const targetFov = settings.fov / zoom + this.sprintBlend * 3.5;
    this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 13);
    if (Math.abs(camera.fov - this.currentFov) > 0.01) {
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }

    // Laser sight
    if (stats.laser && model?.laserEmitter) {
      camera.updateMatrixWorld();
      model.laserEmitter.getWorldPosition(this.tmpVec);
      camera.getWorldDirection(this.tmpForward);
      const hit = this.map.raycast(camera.position, this.tmpForward, 80);
      if (hit) this.tmpVecB.copy(hit.point);
      else this.tmpVecB.copy(camera.position).addScaledVector(this.tmpForward, 80);
      const attribute = this.laserGeometry.getAttribute('position') as THREE.BufferAttribute;
      attribute.setXYZ(0, this.tmpVec.x, this.tmpVec.y, this.tmpVec.z);
      attribute.setXYZ(1, this.tmpVecB.x, this.tmpVecB.y, this.tmpVecB.z);
      attribute.needsUpdate = true;
      this.laserGeometry.computeBoundingSphere();
      this.laserLine.visible = true;
      this.laserMaterial.opacity = 0.42 + this.adsBlend * 0.25;
    } else {
      this.laserLine.visible = false;
    }

    this.prevYaw = player.yaw;
    this.prevPitch = player.pitch;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.model) {
      this.model.group.remove(this.flashSprite);
      this.model.dispose();
      this.model = null;
    }
    this.flashMaterial.dispose();
    this.engine.camera.remove(this.muzzleLight);
    this.muzzleLight.dispose();
    for (const particle of this.smokePool) {
      this.engine.scene.remove(particle.sprite);
      particle.material.dispose();
    }
    this.smokePool.length = 0;
    for (const shell of this.shellPool) this.engine.scene.remove(shell.mesh);
    this.shellPool.length = 0;
    this.shellGeometry.dispose();
    this.shellMaterial.dispose();
    this.engine.scene.remove(this.laserLine);
    this.laserGeometry.dispose();
    this.laserMaterial.dispose();
  }
}
