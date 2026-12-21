import * as THREE from 'three';
import type { Engine } from './Engine';
import type { Input } from './Input';
import type { AudioManager, FootstepSurface } from './AudioManager';
import type { SettingsData } from './Settings';
import type { OpenMapBuilder } from './OpenMapBuilder';
import type { Vehicle } from './VehicleSystem';

export interface PlayerCallbacks {
  onDamaged?: (amount: number, source: THREE.Vector3 | null, health: number) => void;
  onDeath?: () => void;
  onHealed?: (health: number) => void;
}

const WALK_SPEED = 4.35;
const SPRINT_SPEED = 6.9;
const CROUCH_SPEED = 2.15;
const AIM_SPEED = 2.75;
const GRAVITY = 17.5;
const JUMP_SPEED = 5.85;
const STAND_HEIGHT = 1.86;
const CROUCH_HEIGHT = 1.12;
const STAND_EYE = 1.68;
const CROUCH_EYE = 0.98;

export class Player {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  readonly radius = 0.38;
  yaw = 0;
  pitch = 0;
  health = 100;
  readonly maxHealth = 100;
  stamina = 100;
  readonly maxStamina = 100;
  medkits = 3;
  grenades = 2;
  alive = true;
  grounded = true;
  crouching = false;
  sprinting = false;
  aiming = false;
  sprintLocked = false;
  flashlightOn = true;
  eyeHeight = STAND_EYE;
  readonly flashlight: THREE.SpotLight;
  callbacks: PlayerCallbacks = {};
  /** Vehicle currently driven by the player, or null on foot. */
  currentVehicle: Vehicle | null = null;
  /** Raw look deltas accumulated while driving; consumed by VehicleSystem. */
  vehicleLookX = 0;
  vehicleLookY = 0;

  private readonly engine: Engine;
  private readonly map: OpenMapBuilder;
  private readonly input: Input;
  private readonly audio: AudioManager;
  private readonly flashlightTarget: THREE.Object3D;
  private readonly flashlightCone: THREE.Mesh;
  private readonly coneMaterial: THREE.MeshBasicMaterial;
  private readonly coneGeometry: THREE.ConeGeometry;
  private crouchFactor = 0;
  private crouchToggle = false;
  private bobTime = 0;
  private bobBlend = 0;
  private stepDistance = 0;
  private stepSide = 1;
  private staminaDelay = 0;
  private exhausted = false;
  private landDip = 0;
  private landVelocity = 0;
  private shake = 0;
  private hurtCooldown = 0;
  private deadTime = 0;
  private lastYaw = 0;
  private disposed = false;

  constructor(engine: Engine, map: OpenMapBuilder, input: Input, audio: AudioManager, start: THREE.Vector3, yaw = 0) {
    this.engine = engine;
    this.map = map;
    this.input = input;
    this.audio = audio;
    this.position.copy(start);
    this.position.y = map.groundHeightAt(start.x, start.z, 2, 1.5);
    this.yaw = yaw;
    this.lastYaw = yaw;

    const camera = this.engine.camera;
    camera.rotation.order = 'YXZ';

    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.06, -12);
    camera.add(this.flashlightTarget);

    this.flashlight = new THREE.SpotLight(0xd9e9ff, 78, 42, 0.52, 0.62, 1.25);
    this.flashlight.position.set(0.22, -0.18, -1.05);
    this.flashlight.target = this.flashlightTarget;
    camera.add(this.flashlight);

    this.coneGeometry = new THREE.ConeGeometry(1.75, 10.5, 24, 1, true);
    this.coneMaterial = new THREE.MeshBasicMaterial({
      color: 0xbfd8ff,
      transparent: true,
      opacity: 0.014,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    });
    this.flashlightCone = new THREE.Mesh(this.coneGeometry, this.coneMaterial);
    // Cone axis +Y -> rotate so the apex sits past the muzzle (-Z) and projects forward.
    this.flashlightCone.rotation.x = Math.PI / 2;
    this.flashlightCone.position.set(0.22, -0.18, -6.3);
    this.flashlightCone.renderOrder = 5;
    this.flashlightCone.frustumCulled = false;
    camera.add(this.flashlightCone);
    this.applyFlashlight();
  }

  get height(): number {
    return THREE.MathUtils.lerp(STAND_HEIGHT, CROUCH_HEIGHT, this.crouchFactor);
  }

  get horizontalSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  getEyePosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.position.x, this.position.y + this.eyeHeight, this.position.z);
  }

  getForward(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  addShake(amount: number): void {
    this.shake = Math.min(1.2, this.shake + amount);
  }

  toggleFlashlight(): void {
    if (this.currentVehicle) return;
    this.flashlightOn = !this.flashlightOn;
    this.applyFlashlight();
  }

  enterVehicle(vehicle: Vehicle): void {
    this.currentVehicle = vehicle;
    this.crouching = false;
    this.crouchToggle = false;
    this.sprinting = false;
    this.aiming = false;
    this.grounded = true;
    this.velocity.set(0, 0, 0);
    this.vehicleLookX = 0;
    this.vehicleLookY = 0;
    this.applyFlashlight();
  }

  leaveVehicle(): void {
    this.currentVehicle = null;
    this.crouching = false;
    this.crouchToggle = false;
    this.sprinting = false;
    this.aiming = false;
    this.grounded = true;
    this.pitch = 0;
    this.velocity.set(0, 0, 0);
    this.vehicleLookX = 0;
    this.vehicleLookY = 0;
    this.lastYaw = this.yaw;
    this.applyFlashlight();
  }

  private applyFlashlight(): void {
    const on = this.flashlightOn && !this.currentVehicle;
    this.flashlight.visible = on;
    this.flashlight.intensity = on && this.alive ? 78 : 0;
    this.flashlightCone.visible = on;
  }

  useMedkit(): boolean {
    if (!this.alive || this.medkits <= 0 || this.health >= this.maxHealth - 0.5) return false;
    this.medkits -= 1;
    this.health = Math.min(this.maxHealth, this.health + 55);
    this.audio.heal();
    this.callbacks.onHealed?.(this.health);
    return true;
  }

  addMedkit(count = 1): void {
    this.medkits = Math.min(9, this.medkits + count);
  }

  addGrenade(count = 1): void {
    this.grenades = Math.min(6, this.grenades + count);
  }

  takeDamage(amount: number, source: THREE.Vector3 | null = null): boolean {
    if (!this.alive || amount <= 0) return false;
    if (this.hurtCooldown > 0) return false;
    this.hurtCooldown = 0.06;
    this.health = Math.max(0, this.health - amount);
    this.shake = Math.min(1.2, this.shake + Math.min(0.7, amount * 0.035));
    this.audio.damage();
    this.callbacks.onDamaged?.(amount, source, this.health);
    if (this.health <= 0) {
      this.alive = false;
      this.deadTime = 0;
      this.sprinting = false;
      this.callbacks.onDeath?.();
    }
    return true;
  }

  update(dt: number, elapsed: number, settings: SettingsData): void {
    if (this.disposed) return;
    const input = this.input;
    const camera = this.engine.camera;

    if (!this.alive) {
      this.deadTime += dt;
      const fall = Math.min(1, this.deadTime * 1.4);
      const eye = THREE.MathUtils.lerp(this.eyeHeight, 0.32, fall);
      camera.position.set(this.position.x, this.position.y + eye, this.position.z);
      camera.rotation.set(this.pitch * (1 - fall * 0.7) - fall * 0.25, this.yaw, fall * 0.65);
      this.flashlight.intensity = Math.max(0, 88 * (1 - fall));
      this.updateFlashlightConeOpacity(1 - fall);
      return;
    }

    this.hurtCooldown = Math.max(0, this.hurtCooldown - dt);

    // Driving: the vehicle owns movement and the camera. We only collect look
    // input here and mirror the vehicle state so the rest of the game (enemy
    // targeting, noise, HUD) keeps seeing a valid player transform.
    if (this.currentVehicle) {
      const vehicleLook = input.consumeLook();
      this.vehicleLookX += vehicleLook.x;
      this.vehicleLookY += vehicleLook.y;
      const vehicle = this.currentVehicle;
      this.position.copy(vehicle.position);
      let yaw = vehicle.yaw + vehicle.lookYaw;
      if (yaw > Math.PI) yaw -= Math.PI * 2;
      if (yaw < -Math.PI) yaw += Math.PI * 2;
      this.yaw = yaw;
      this.pitch = vehicle.lookPitch;
      this.eyeHeight = vehicle.spec.eyeHeight;
      this.velocity.set(vehicle.velocity.x, 0, vehicle.velocity.z);
      this.flashlight.intensity = 0;
      this.updateFlashlightConeOpacity(0);
      return;
    }

    // Look
    const look = input.consumeLook();
    const sensitivity = settings.sensitivity * 0.0021;
    this.yaw -= look.x * sensitivity;
    this.pitch -= look.y * sensitivity * (settings.invertY ? -1 : 1);
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;

    // Crouch
    if (input.wasPressed('KeyC')) this.crouchToggle = !this.crouchToggle;
    const wantCrouch = (this.crouchToggle || input.mobile.crouch) && this.grounded;
    this.crouching = wantCrouch;
    const targetFactor = wantCrouch ? 1 : 0;
    this.crouchFactor += (targetFactor - this.crouchFactor) * Math.min(1, dt * 11);
    if (input.wasPressed('Space') && this.crouchToggle) {
      this.crouchToggle = false;
    }

    // Movement input
    let moveForward = 0;
    let moveRight = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) moveForward += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) moveForward -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) moveRight += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) moveRight -= 1;
    if (Math.abs(input.mobile.moveX) > 0.05 || Math.abs(input.mobile.moveY) > 0.05) {
      moveRight += input.mobile.moveX;
      moveForward += input.mobile.moveY;
    }
    const inputMagnitude = Math.hypot(moveForward, moveRight);
    if (inputMagnitude > 1) {
      moveForward /= inputMagnitude;
      moveRight /= inputMagnitude;
    }
    const hasMoveInput = inputMagnitude > 0.08;

    const wantsSprint =
      (input.isDown('ShiftLeft') || input.isDown('ShiftRight') || input.mobile.sprint) &&
      moveForward > 0.2 &&
      !this.crouching &&
      !this.aiming &&
      !this.sprintLocked &&
      !this.exhausted;

    if (wantsSprint && hasMoveInput && this.grounded) {
      this.sprinting = true;
    } else {
      this.sprinting = false;
    }

    // Stamina
    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - 16.5 * dt);
      this.staminaDelay = 1.1;
      if (this.stamina <= 0) {
        this.exhausted = true;
        this.sprinting = false;
      }
    } else {
      this.staminaDelay = Math.max(0, this.staminaDelay - dt);
      if (this.staminaDelay <= 0) {
        this.stamina = Math.min(this.maxStamina, this.stamina + 22 * dt);
      }
      if (this.exhausted && this.stamina > 28) this.exhausted = false;
    }

    // Horizontal target velocity
    let speed = WALK_SPEED;
    if (this.crouching) speed = CROUCH_SPEED;
    else if (this.sprinting) speed = SPRINT_SPEED;
    else if (this.aiming) speed = AIM_SPEED;
    if (this.exhausted && !this.crouching) speed = Math.min(speed, WALK_SPEED * 0.86);

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const targetVx = (forwardX * moveForward + rightX * moveRight) * speed;
    const targetVz = (forwardZ * moveForward + rightZ * moveRight) * speed;
    const accel = this.grounded ? 15 : 3.5;
    const blend = Math.min(1, accel * dt);
    this.velocity.x += (targetVx - this.velocity.x) * blend;
    this.velocity.z += (targetVz - this.velocity.z) * blend;
    if (!hasMoveInput && this.grounded) {
      const friction = Math.exp(-dt * 12);
      this.velocity.x *= friction;
      this.velocity.z *= friction;
    }

    // Jump
    if (input.wasPressed('Space') && this.grounded && !this.crouching) {
      this.velocity.y = JUMP_SPEED;
      this.grounded = false;
      this.crouchToggle = false;
      this.audio.footstep(this.surface(), true);
    }

    // Integrate horizontal + collide
    const prevY = this.position.y;
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.map.collideCircle(this.position, this.radius, this.height);

    // Integrate vertical
    this.velocity.y -= GRAVITY * dt;
    this.position.y += this.velocity.y * dt;
    const groundY = this.map.groundHeightAt(this.position.x, this.position.z, Math.max(prevY, this.position.y) + 0.02, 0.55);
    if (this.position.y <= groundY) {
      const impact = -this.velocity.y;
      if (!this.grounded && impact > 3.2) {
        this.landVelocity = Math.min(0.28, impact * 0.022);
        if (impact > 6) this.audio.footstep(this.surface(), true);
      }
      this.position.y = groundY;
      this.velocity.y = 0;
      this.grounded = true;
    } else {
      if (this.grounded && this.position.y > groundY + 0.08) {
        this.grounded = false;
      } else if (this.grounded) {
        this.position.y = groundY;
        this.velocity.y = 0;
      } else {
        this.grounded = false;
      }
    }

    // World safety bounds
    this.position.x = Math.max(-89, Math.min(89, this.position.x));
    this.position.z = Math.max(-89, Math.min(89, this.position.z));
    if (this.position.y < 0) {
      this.position.y = 0;
      this.velocity.y = 0;
      this.grounded = true;
    }

    // Eye height, bob and camera shake
    const targetEye = THREE.MathUtils.lerp(STAND_EYE, CROUCH_EYE, this.crouchFactor);
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 12);
    const planarSpeed = this.horizontalSpeed;
    const moving = planarSpeed > 0.6 && this.grounded;
    this.bobBlend += ((moving ? 1 : 0) - this.bobBlend) * Math.min(1, dt * 8);
    if (moving) {
      this.bobTime += dt * (6.4 + planarSpeed * 0.95);
    } else {
      this.bobTime += dt * 0.9;
    }
    const bobAmp = (this.sprinting ? 0.052 : this.crouching ? 0.022 : 0.033) * this.bobBlend;
    const bobY = Math.sin(this.bobTime * 2) * bobAmp;
    const bobX = Math.cos(this.bobTime) * bobAmp * 0.65;

    this.landVelocity += (-this.landDip * 90 - this.landVelocity * 14) * dt;
    this.landDip = Math.max(-0.3, this.landDip + this.landVelocity * dt);
    this.landDip *= Math.exp(-dt * 2.2);

    this.shake *= Math.exp(-dt * 6.8);
    if (this.shake < 0.001) this.shake = 0;
    const shakeX = (Math.random() - 0.5) * this.shake * 0.06;
    const shakeY = (Math.random() - 0.5) * this.shake * 0.06;
    const shakeRoll = (Math.random() - 0.5) * this.shake * 0.025;

    const strafe = moveRight;
    const targetRoll = -strafe * 0.014 * this.bobBlend + shakeRoll + Math.sin(this.bobTime) * 0.004 * this.bobBlend;
    const yawDelta = this.yaw - this.lastYaw;
    this.lastYaw = this.yaw;

    camera.position.set(
      this.position.x + bobX + shakeX,
      this.position.y + this.eyeHeight + bobY + this.landDip + shakeY,
      this.position.z,
    );
    camera.rotation.set(this.pitch, this.yaw, targetRoll);
    void yawDelta;

    // Footsteps
    if (moving) {
      this.stepDistance += planarSpeed * dt;
      const stepLength = this.sprinting ? 2.35 : this.crouching ? 1.45 : 1.85;
      if (this.stepDistance >= stepLength) {
        this.stepDistance = 0;
        this.stepSide *= -1;
        this.audio.footstep(this.surface(), this.sprinting);
      }
    } else {
      this.stepDistance = Math.min(this.stepDistance, 1.2);
    }

    // Flashlight ambience
    if (this.flashlightOn) {
      const flicker = 0.94 + 0.06 * Math.sin(elapsed * 11.3) + (Math.random() < 0.006 ? -0.25 : 0);
      this.flashlight.intensity = 88 * flicker;
      this.updateFlashlightConeOpacity(flicker);
    } else {
      this.flashlight.intensity = 0;
      this.updateFlashlightConeOpacity(0);
    }
  }

  private updateFlashlightConeOpacity(multiplier: number): void {
    this.coneMaterial.opacity = 0.052 * Math.max(0, multiplier);
  }

  private surface(): FootstepSurface {
    if (this.position.y > 0.6) return 'concrete';
    const zone = this.map.getZoneAt(this.position.x, this.position.z);
    if (zone.id === 'apartment') return Math.random() < 0.28 ? 'puddle' : 'concrete';
    if (zone.id === 'market') return Math.random() < 0.3 ? 'puddle' : 'concrete';
    if (zone.id === 'outpost') return Math.random() < 0.16 ? 'puddle' : 'asphalt';
    return Math.random() < 0.24 ? 'puddle' : 'asphalt';
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const camera = this.engine.camera;
    camera.remove(this.flashlight);
    camera.remove(this.flashlightTarget);
    camera.remove(this.flashlightCone);
    this.coneGeometry.dispose();
    this.coneMaterial.dispose();
    this.flashlight.dispose();
  }
}
