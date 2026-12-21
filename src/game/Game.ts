import * as THREE from 'three';
import { Engine } from './Engine';
import { PostProcessing } from './PostProcessing';
import { Input } from './Input';
import { AudioManager } from './AudioManager';
import { SettingsStore, type SettingsData } from './Settings';
import { OpenMapBuilder, type Interactable, type ZoneId } from './OpenMapBuilder';
import { WeatherSystem } from './WeatherSystem';
import { Player } from './Player';
import { WeaponSystem, type ShotPayload, type WeaponUiState } from './WeaponSystem';
import { EnemyManager, enemyXpValue, type EnemyEntity, type EnemyKind } from './EnemyManager';
import { VehicleSystem, getVehicleSpec, type VehicleHudView, type VehicleKind } from './VehicleSystem';
import { loadProfile, saveProfile, type PlayerProfile } from './WeaponData';

export type GameMode = 'survival' | 'defense';
export type GameState = 'title' | 'playing' | 'paused' | 'gameover';
export type ToastTone = 'info' | 'good' | 'warn' | 'danger' | 'boss';

export interface PromptView {
  key: string;
  title: string;
  subtitle: string;
  tone: 'cyan' | 'amber' | 'green' | 'red';
}

export interface ObjectiveView {
  title: string;
  description: string;
  progress: string;
  step: string;
  markerX: number | null;
  markerZ: number | null;
  markerLabel: string;
  optional: boolean;
}

export interface DefenseHudView {
  wave: number;
  phase: 'prep' | 'combat' | 'intermission';
  phaseLabel: string;
  timer: number;
  remaining: number;
  enemiesAlive: number;
  bossWave: boolean;
}

export interface BossHudView {
  name: string;
  health: number;
  maxHealth: number;
  enraged: boolean;
}

export interface MinimapEnemy {
  x: number;
  z: number;
  boss: boolean;
  aggro: boolean;
  kind: EnemyKind;
}

export interface MinimapInteractable {
  x: number;
  z: number;
  kind: string;
  active: boolean;
  dynamic: boolean;
}

export interface MinimapMarker {
  x: number;
  z: number;
  label: string;
  kind: 'primary' | 'extract' | 'boss' | 'supply';
}

export interface HudSnapshot {
  state: GameState;
  mode: GameMode;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  medkits: number;
  grenades: number;
  crouching: boolean;
  sprinting: boolean;
  staminaLow: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  zoneName: string;
  zoneSubtitle: string;
  zoneDanger: string;
  zoneColor: string;
  weapon: WeaponUiState | null;
  salvage: number;
  runSalvage: number;
  kills: number;
  headshots: number;
  runTime: number;
  shotsFired: number;
  shotsHit: number;
  objective: ObjectiveView | null;
  defense: DefenseHudView | null;
  boss: BossHudView | null;
  prompt: PromptView | null;
  vehicle: VehicleHudView | null;
  enemies: MinimapEnemy[];
  interactables: MinimapInteractable[];
  markers: MinimapMarker[];
  perfFps: number;
  perfMs: number;
  perfDrawCalls: number;
  perfTriangles: number;
  lowHP: boolean;
  extractedUnlocked: boolean;
  uiBlocked: boolean;
}

export interface RunSummary {
  mode: GameMode;
  outcome: 'death' | 'extract';
  runTime: number;
  kills: number;
  headshots: number;
  wavesCleared: number;
  salvageEarned: number;
  objectivesCompleted: number;
  bossKilled: boolean;
  shotsFired: number;
  shotsHit: number;
  accuracy: number;
  profileSalvage: number;
  bestWave: number;
}

export interface GameHooks {
  onStateChange?: (state: GameState) => void;
  onHud?: (hud: HudSnapshot) => void;
  onSummary?: (summary: RunSummary) => void;
  onToast?: (message: string, tone: ToastTone) => void;
  onBanner?: (title: string, subtitle: string, tone: ToastTone) => void;
  onHitmarker?: (headshot: boolean, killed: boolean) => void;
  onOpenTacticalMap?: () => void;
  onOpenGunsmith?: (source: 'title' | 'armory') => void;
  onToggleHud?: () => void;
}

interface ObjectiveStep {
  id: string;
  title: string;
  description: string;
}

const SURVIVAL_OBJECTIVES: ObjectiveStep[] = [
  {
    id: 'gen-market',
    title: 'KHÔI PHỤC ĐIỆN CHỢ ĐÊM',
    description: 'Khởi động máy phát điện tại CHỢ ĐÊM BỎ HOANG để mở khóa các hòm tiếp tế.',
  },
  {
    id: 'loot-market',
    title: 'THU THẬP TIẾP TẾ',
    description: 'Mở Hòm Tiếp Tế và Hòm Y Tế trong Chợ Đêm (0/2).',
  },
  {
    id: 'clear-crossroads',
    title: 'DỌN SẠCH NGÃ TƯ CÁCH LY',
    description: 'Tiêu diệt 8 sinh vật đang chiếm giữ Ngã Tư Cách Ly.',
  },
  {
    id: 'gen-outpost',
    title: 'KÍCH HOẠT MÁY PHÁT DỰ PHÒNG',
    description: 'Quay về Trạm Quân Y và khởi động máy phát dự phòng để mở Bãi Đáp Khẩn Cấp.',
  },
  {
    id: 'boss',
    title: 'TIÊU DIỆT CHỈ HUY ĐỘT BIẾN',
    description: 'Hạ gục Chỉ Huy Đột Biến tại Ngã Tư Cách Ly. Có thể di tản sớm tại Bãi Đáp Khẩn Cấp.',
  },
  {
    id: 'extract',
    title: 'DI TẢN KHỎI KHU CÁCH LY',
    description: 'Di chuyển tới Bãi Đáp Khẩn Cấp và gọi trực thăng tác chiến.',
  },
];

const HOSTILE_ZONES: ZoneId[] = ['oldquarter', 'apartment', 'market', 'crossroads'];
const ALL_SPAWN_ZONES: ZoneId[] = ['oldquarter', 'apartment', 'market', 'crossroads', 'outer'];
const CRATE_LABELS: Record<string, string> = {
  ammo: 'Tiếp tế đạn dược',
  medkit: 'Bộ sơ cứu',
  salvage: 'Phế liệu',
  supply: 'Vật tư tiếp tế',
};

interface SparkParticle {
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

interface GrenadeProjectile {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  fuse: number;
  active: boolean;
  bounceCooldown: number;
}

interface ExplosionFx {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  active: boolean;
}

interface DefenseSpawnItem {
  kind: EnemyKind;
  boss: boolean;
  delay: number;
  healthMult: number;
  damageMult: number;
  speedMult: number;
}

const MAX_GRENADES = 4;
const EXPLOSION_POOL = 4;
const SPARK_POOL = 26;

export class Game {
  hooks: GameHooks = {};
  readonly engine: Engine;
  readonly post: PostProcessing;
  readonly input: Input;
  readonly audio: AudioManager;
  readonly settings: SettingsStore;
  readonly map: OpenMapBuilder;
  readonly weather: WeatherSystem;
  readonly enemies: EnemyManager;
  readonly vehicles: VehicleSystem;
  readonly profile: PlayerProfile;

  state: GameState = 'title';
  mode: GameMode = 'survival';
  player: Player | null = null;
  weapons: WeaponSystem | null = null;

  private uiBlocked = false;
  private escapeGuardUntil = 0;
  private readonly objectiveSteps: ObjectiveStep[] = SURVIVAL_OBJECTIVES;
  private objectiveIndex = 0;
  private readonly activatedGenerators = new Set<string>();
  private readonly lootedMarketCrates = new Set<string>();
  private readonly ambushEnemyIds = new Set<number>();
  private crossroadsKills = 0;
  private readonly crossroadsTarget = 8;
  private extractedUnlocked = false;
  private bossWasKilled = false;
  private bossKillAnnounced = false;

  private runTime = 0;
  private kills = 0;
  private headshots = 0;
  private runSalvage = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private objectivesCompleted = 0;
  private wavesCleared = 0;

  private ambientTimer = 4;
  private ambientDropTimer = 65;
  private ambientDropIndex = 0;
  private readonly dropCounter = { value: 0 };

  private defenseWave = 0;
  private defensePhase: 'prep' | 'combat' | 'intermission' = 'prep';
  private defenseTimer = 12;
  private defenseQueue: DefenseSpawnItem[] = [];
  private defenseSpawnTimer = 0;

  private currentInteractable: Interactable | null = null;
  private currentPrompt: PromptView | null = null;
  private meleeCooldown = 0;
  private footstepNoiseTimer = 0;
  private lowHpAudio = false;

  private readonly initialInteractables: Array<{ id: string; active: boolean }>;
  private readonly sparks: SparkParticle[] = [];
  private readonly grenades: GrenadeProjectile[] = [];
  private readonly explosions: ExplosionFx[] = [];
  private sparkCursor = 0;
  private explosionCursor = 0;
  private readonly poolGeometries: THREE.BufferGeometry[] = [];
  private readonly poolMaterials: THREE.Material[] = [];

  private readonly tmpV1 = new THREE.Vector3();
  private readonly tmpV2 = new THREE.Vector3();
  private readonly tmpV3 = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();

  private elapsed = 0;
  private lastFrameMs = performance.now();
  private rafId = 0;
  private disposed = false;
  private frameCounter = 0;
  private hudAccum = 0;
  private shotGroupStamp = -1;
  private shotGroupHit = false;
  private lowHpBlend = 0;
  private fpsSmooth = 60;
  private msSmooth = 16.6;
  private adaptiveScale = 1;
  private adaptiveTimer = 0;
  private adaptiveFrames = 0;
  private adaptiveFrameTime = 0;
  private lastQuality = '';
  private unsubscribeSettings: () => void = () => {};
  private readonly windowListeners: Array<[string, EventListener]> = [];

  constructor(container: HTMLElement, settings: SettingsStore) {
    this.settings = settings;
    this.profile = loadProfile();
    this.engine = new Engine(container, settings.data);
    this.engine.renderer.info.autoReset = false;
    this.post = new PostProcessing(this.engine.renderer, this.engine.scene, this.engine.camera, settings.data);
    this.audio = new AudioManager();
    this.input = new Input(this.engine.renderer.domElement);
    this.map = new OpenMapBuilder(this.engine);
    this.post.setReflectiveMeshes(this.map.reflectiveMeshes);
    this.weather = new WeatherSystem(this.engine, this.audio);
    this.enemies = new EnemyManager(this.engine, this.map, this.audio);
    this.initialInteractables = this.map.getInteractables().map((item) => ({ id: item.id, active: item.active }));
    // Created after the snapshot above so vehicle rings/prompts are owned by
    // VehicleSystem instead of resetMapState().
    this.vehicles = new VehicleSystem(this.engine, this.map, this.enemies, this.audio);
    this.vehicles.callbacks = {
      onToast: (message, tone) => this.pushToast(message, tone),
      onSparks: (point, normal, count, color) => this.spawnSparks(point, normal, count, color, 0.1, 3.4, 0.38, 0.34),
    };

    this.buildPools();

    this.weather.onStrike = (distance, intensity) => this.handleLightning(distance, intensity);

    this.enemies.callbacks = {
      onPlayerHit: (damage, source, kind) => this.handleEnemyHitPlayer(damage, source, kind),
      onEnemyKilled: (enemy, headshot) => this.handleEnemyKilled(enemy, headshot),
      onEnemyDamaged: (_enemy, headshot, killed) => {
        if (this.state === 'playing' && !this.uiBlocked) {
          this.hooks.onHitmarker?.(headshot, killed);
        }
      },
    };

    this.input.onFirstGesture = () => {
      void this.audio.unlock();
      if (
        this.state === 'playing' &&
        !this.uiBlocked &&
        !this.input.isTouchDevice &&
        !this.input.pointerLocked
      ) {
        this.input.requestPointerLock();
      }
    };

    this.input.onPointerLockChange = (locked) => {
      if (!locked && this.state === 'playing' && !this.uiBlocked && !this.input.isTouchDevice) {
        this.escapeGuardUntil = performance.now() + 300;
        this.pause();
      }
    };

    this.unsubscribeSettings = settings.subscribe((data) => this.applySettings(data));

    this.bindWindow('resize', this.handleResize);
    this.bindWindow('pointerdown', this.handleGlobalPointerDown);

    this.updateTitleCamera(0);
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  // -------------------------------------------------------------------------
  // Setup helpers
  // -------------------------------------------------------------------------

  private bindWindow(type: string, listener: EventListener): void {
    window.addEventListener(type, listener);
    this.windowListeners.push([type, listener]);
  }

  private handleResize = (): void => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    this.engine.resize(width, height);
    this.post.setSize(width, height, this.engine.renderer.getPixelRatio());
  };

  private handleGlobalPointerDown = (): void => {
    if (this.state === 'playing' && !this.uiBlocked) void this.audio.unlock();
  };

  private buildPools(): void {
    const glow = this.engine.textures.createGlow();

    for (let i = 0; i < SPARK_POOL; i++) {
      const material = new THREE.SpriteMaterial({
        map: glow,
        color: 0xffc27a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      sprite.renderOrder = 8;
      this.engine.scene.add(sprite);
      this.sparks.push({
        sprite,
        material,
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        startScale: 0.14,
        endScale: 0.4,
        startOpacity: 0.9,
        active: false,
      });
    }

    const grenadeGeo = new THREE.SphereGeometry(0.075, 10, 8);
    const grenadeMat = new THREE.MeshStandardMaterial({
      color: 0x3a4530,
      metalness: 0.35,
      roughness: 0.6,
      emissive: 0x20120a,
      emissiveIntensity: 0.35,
    });
    this.poolGeometries.push(grenadeGeo);
    this.poolMaterials.push(grenadeMat);
    for (let i = 0; i < MAX_GRENADES; i++) {
      const mesh = new THREE.Mesh(grenadeGeo, grenadeMat);
      mesh.visible = false;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.engine.scene.add(mesh);
      this.grenades.push({
        mesh,
        velocity: new THREE.Vector3(),
        fuse: 0,
        active: false,
        bounceCooldown: 0,
      });
    }

    for (let i = 0; i < EXPLOSION_POOL; i++) {
      const material = new THREE.SpriteMaterial({
        map: glow,
        color: new THREE.Color(2.8, 1.35, 0.5),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      sprite.renderOrder = 9;
      const light = new THREE.PointLight(0xff9a3c, 0, 32, 2);
      light.visible = false;
      this.engine.scene.add(sprite, light);
      this.explosions.push({ sprite, material, light, life: 0, maxLife: 0.5, active: false });
    }
  }

  private applySettings(data: SettingsData): void {
    this.engine.applySettings(data);
    this.post.applySettings(data);
    this.post.setSize(window.innerWidth, window.innerHeight, this.engine.renderer.getPixelRatio());
    this.weather.setDensity(data.rainDensity);
    this.weather.setReducedLightning(data.reducedLightning);
    this.audio.setMasterVolume(data.masterVolume);
    if (this.state !== 'playing' || !this.weapons) {
      this.engine.setBaseFov(data.fov);
    }
    if (data.quality === 'auto') {
      if (this.lastQuality !== 'auto') {
        this.adaptiveScale = 1;
        this.adaptiveTimer = 0;
        this.adaptiveFrames = 0;
        this.adaptiveFrameTime = 0;
      }
    } else {
      this.adaptiveScale = 1;
    }
    this.lastQuality = data.quality;
  }

  // -------------------------------------------------------------------------
  // Public lifecycle API (used by the UI)
  // -------------------------------------------------------------------------

  startRun(mode: GameMode): void {
    if (this.disposed) return;
    this.cleanupRun();
    this.resetMapState();
    this.vehicles.reset();
    this.mode = mode;
    this.state = 'playing';
    this.uiBlocked = false;

    this.runTime = 0;
    this.kills = 0;
    this.headshots = 0;
    this.runSalvage = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.objectivesCompleted = 0;
    this.wavesCleared = 0;
    this.extractedUnlocked = false;
    this.bossWasKilled = false;
    this.bossKillAnnounced = false;
    this.objectiveIndex = 0;
    this.activatedGenerators.clear();
    this.lootedMarketCrates.clear();
    this.ambushEnemyIds.clear();
    this.crossroadsKills = 0;
    this.ambientTimer = 4;
    this.ambientDropTimer = 60;
    this.ambientDropIndex = 0;
    this.dropCounter.value = 0;
    this.defenseWave = 0;
    this.defensePhase = 'prep';
    this.defenseTimer = 12;
    this.defenseQueue = [];
    this.defenseSpawnTimer = 0;
    this.currentInteractable = null;
    this.currentPrompt = null;
    this.meleeCooldown = 0;
    this.footstepNoiseTimer = 0;
    this.lowHpAudio = false;

    this.engine.setBaseFov(this.settings.data.fov);
    this.audio.setLowHP(false);
    this.post.setLowHP(0);

    const start = this.map.playerStart.clone();
    this.player = new Player(this.engine, this.map, this.input, this.audio, start, 0);
    this.player.callbacks = {
      onDamaged: (amount, source, health) => this.handlePlayerDamaged(amount, source, health),
      onDeath: () => this.endRun('death'),
      onHealed: (health) => this.handlePlayerHealed(health),
    };
    this.weapons = new WeaponSystem(this.engine, this.player, this.map, this.input, this.audio, this.profile);
    this.weapons.callbacks = {
      onShot: (shot) => this.handleShot(shot),
      onNoise: (position, radius) => {
        if (this.state === 'playing' && !this.uiBlocked) this.enemies.alertNoise(position, radius);
      },
    };
    this.weapons.refreshLoadout();

    if (mode === 'survival') {
      this.spawnInitialSurvivalPopulation();
      this.hooks.onBanner?.('SINH TỒN MỞ', 'Tìm máy phát điện, thu thập tiếp tế và sống sót qua đêm phố cũ', 'info');
      this.pushToast('Mẹo: Nhấn [M] để mở bản đồ chiến thuật, [H] để ẩn HUD.', 'info');
    } else {
      this.initDefense();
      this.hooks.onBanner?.('CỐ THỦ ĐỢT QUÁI', 'Chuẩn bị phòng thủ — đợt quái đầu tiên sắp ập tới', 'danger');
    }

    this.updateInteractionPrompt();
    this.hooks.onStateChange?.('playing');
    if (!this.input.isTouchDevice) this.input.requestPointerLock();
    void this.audio.unlock();
  }

  restart(): void {
    this.startRun(this.mode);
  }

  showTitle(): void {
    if (this.disposed) return;
    this.cleanupRun();
    this.resetMapState();
    this.vehicles.reset();
    this.state = 'title';
    this.uiBlocked = false;
    this.currentInteractable = null;
    this.currentPrompt = null;
    this.input.exitPointerLock();
    this.engine.setBaseFov(this.settings.data.fov);
    this.post.setLowHP(0);
    this.audio.setLowHP(false);
    this.hooks.onStateChange?.('title');
  }

  pause(): void {
    if (this.state !== 'playing' || this.uiBlocked) return;
    this.state = 'paused';
    this.input.exitPointerLock();
    this.audio.setLowHP(false);
    this.audio.setVehicleState(null);
    this.hooks.onStateChange?.('paused');
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    if (!this.input.isTouchDevice) this.input.requestPointerLock();
    this.hooks.onStateChange?.('playing');
  }

  /** Called by UI when a blocked modal (tactical map / armory gunsmith) closes during a run. */
  closeBlockingModal(): void {
    if (!this.uiBlocked) return;
    this.uiBlocked = false;
    if (this.state === 'playing' && !this.input.isTouchDevice) this.input.requestPointerLock();
  }

  handleGunsmithClosed(source: 'title' | 'armory'): void {
    this.weapons?.refreshLoadout();
    if (source === 'armory' && this.state === 'playing') this.closeBlockingModal();
  }

  persistProfile(): void {
    saveProfile(this.profile);
  }

  get isUiBlocked(): boolean {
    return this.uiBlocked;
  }

  private blockForModal(): void {
    this.uiBlocked = true;
    this.input.exitPointerLock();
    this.input.clearMouseButtons();
    this.audio.setVehicleState(null);
  }

  private openTacticalMap(): void {
    if (this.state !== 'playing' || this.uiBlocked) return;
    this.blockForModal();
    this.hooks.onOpenTacticalMap?.();
  }

  // -------------------------------------------------------------------------
  // Lightning / player damage / feedback callbacks
  // -------------------------------------------------------------------------

  private handleLightning(distance: number, intensity: number): void {
    this.post.triggerFlash(Math.min(0.9, intensity * 0.55));
    if (this.state === 'playing' && !this.uiBlocked && this.player && this.player.alive) {
      const proximity = THREE.MathUtils.clamp(1 - distance / 90, 0.15, 1);
      this.player.addShake(0.2 * intensity * proximity);
    }
  }

  private handlePlayerDamaged(amount: number, source: THREE.Vector3 | null, _health: number): void {
    const player = this.player;
    if (!player) return;
    let screenX = 0;
    let screenY = 1;
    if (source) {
      const dx = source.x - player.position.x;
      const dz = source.z - player.position.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.001) {
        const nx = dx / len;
        const nz = dz / len;
        const rightX = Math.cos(player.yaw);
        const rightZ = -Math.sin(player.yaw);
        const forwardX = -Math.sin(player.yaw);
        const forwardZ = -Math.cos(player.yaw);
        screenX = nx * rightX + nz * rightZ;
        screenY = nx * forwardX + nz * forwardZ;
      }
    } else {
      const angle = Math.random() * Math.PI * 2;
      screenX = Math.cos(angle);
      screenY = Math.sin(angle);
    }
    const direction = new THREE.Vector2(screenX, screenY);
    if (direction.lengthSq() < 0.0001) direction.set(0, 1);
    this.post.triggerDamage(Math.min(1, 0.3 + amount / 38), direction);
  }

  private handleEnemyHitPlayer(damage: number, source: THREE.Vector3, _kind: EnemyKind): void {
    if (this.state !== 'playing' || this.uiBlocked || !this.player) return;
    const vehicle = this.player.currentVehicle;
    if (vehicle) {
      // While driving, the bodywork soaks most of the claw damage before the driver.
      // A motorbike caught at a crawl has no shell to hide behind — riders get
      // dragged down at full force, so never linger still on two wheels.
      const exposed = vehicle.spec.kind === 'motorbike' && vehicle.flatSpeed < 2.4;
      this.vehicles.damageVehicle(vehicle, damage * (exposed ? 1 : 0.55), source);
      return;
    }
    this.player.takeDamage(damage, source);
  }

  private handlePlayerHealed(health: number): void {
    this.pushToast(`Đã dùng bộ sơ cứu — HP hiện tại ${Math.round(health)}`, 'good');
  }

  private pushToast(message: string, tone: ToastTone): void {
    this.hooks.onToast?.(message, tone);
  }

  // -------------------------------------------------------------------------
  // Shooting
  // -------------------------------------------------------------------------

  private handleShot(shot: ShotPayload): void {
    if (this.state !== 'playing' || !this.player) return;
    if (this.shotGroupStamp !== this.frameCounter) {
      this.shotGroupStamp = this.frameCounter;
      this.shotGroupHit = false;
      this.shotsFired += 1;
    }
    const maxDistance = Math.max(14, shot.stats.range);
    const dir = this.tmpV1.copy(shot.direction).normalize();
    const mapHit = this.map.raycast(shot.origin, dir, maxDistance);
    const enemyHit = this.enemies.raycast(shot.origin, dir, maxDistance);

    if (enemyHit && (!mapHit || enemyHit.distance < mapHit.distance - 0.03)) {
      const t = THREE.MathUtils.clamp(
        (enemyHit.distance - shot.stats.falloffStart) /
          Math.max(0.01, shot.stats.falloffEnd - shot.stats.falloffStart),
        0,
        1,
      );
      const damage = shot.damage * THREE.MathUtils.lerp(1, shot.stats.minDamageMult, t);
      if (!this.shotGroupHit) {
        this.shotGroupHit = true;
        this.shotsHit += 1;
      }
      this.enemies.damageEnemy(enemyHit.enemy, damage, enemyHit.headshot, enemyHit.point, dir);
      return;
    }

    if (mapHit) {
      this.tmpV2.copy(mapHit.point).addScaledVector(mapHit.normal, 0.03);
      this.spawnSparks(this.tmpV2, mapHit.normal, 4, 0xffd49a, 0.09, 2.8, 0.34, 0.3);
      if (shot.weaponId === 'm870' || Math.random() < 0.3) {
        this.spawnSparks(this.tmpV2, mapHit.normal, 2, 0xbfd6ff, 0.07, 1.4, 0.24, 0.24);
      }
    }
  }

  private spawnSparks(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    color: number,
    sizeStart = 0.1,
    speed = 2.6,
    sizeEnd = 0.42,
    life = 0.32,
  ): void {
    for (let i = 0; i < count; i++) {
      const index = this.sparkCursor % this.sparks.length;
      this.sparkCursor += 1;
      const spark = this.sparks[index];
      if (!spark) continue;
      spark.sprite.position.copy(point);
      const nx = normal.x + (Math.random() - 0.5) * 1.1;
      const ny = normal.y + (Math.random() - 0.5) * 1.1 + 0.3;
      const nz = normal.z + (Math.random() - 0.5) * 1.1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const sp = speed * (0.45 + Math.random() * 0.9);
      spark.velocity.set((nx / len) * sp, (ny / len) * sp, (nz / len) * sp);
      spark.life = life * (0.65 + Math.random() * 0.7);
      spark.maxLife = spark.life;
      spark.startScale = sizeStart * (0.7 + Math.random() * 0.6);
      spark.endScale = sizeEnd * (0.7 + Math.random() * 0.6);
      spark.startOpacity = 0.95;
      spark.sprite.scale.set(spark.startScale, spark.startScale, 1);
      spark.material.color.setHex(color).multiplyScalar(2.4);
      spark.material.opacity = 1;
      spark.sprite.visible = true;
      spark.active = true;
    }
  }

  private updateFx(dt: number): void {
    for (const spark of this.sparks) {
      if (!spark.active) continue;
      spark.life -= dt;
      if (spark.life <= 0) {
        spark.active = false;
        spark.sprite.visible = false;
        continue;
      }
      const t = 1 - spark.life / spark.maxLife;
      spark.velocity.y -= 9.5 * dt;
      const drag = Math.exp(-dt * 1.6);
      spark.velocity.x *= drag;
      spark.velocity.z *= drag;
      spark.sprite.position.addScaledVector(spark.velocity, dt);
      if (spark.sprite.position.y < 0.03) {
        spark.sprite.position.y = 0.03;
        spark.velocity.y = 0;
        spark.velocity.x *= 0.7;
        spark.velocity.z *= 0.7;
      }
      const scale = THREE.MathUtils.lerp(spark.startScale, spark.endScale, easeOutQuad(t));
      spark.sprite.scale.set(scale, scale, 1);
      spark.material.opacity = spark.startOpacity * (1 - t) * (1 - t);
    }

    for (const fx of this.explosions) {
      if (!fx.active) continue;
      fx.life -= dt;
      if (fx.life <= 0) {
        fx.active = false;
        fx.sprite.visible = false;
        fx.light.visible = false;
        fx.light.intensity = 0;
        continue;
      }
      const t = 1 - fx.life / fx.maxLife;
      const scale = 1.4 + easeOutQuad(t) * 8.2;
      fx.sprite.scale.set(scale, scale, 1);
      fx.material.opacity = Math.pow(Math.max(0, 1 - t), 1.35);
      fx.light.intensity = 110 * Math.pow(Math.max(0, 1 - t), 2.2);
    }
  }

  // -------------------------------------------------------------------------
  // Melee, grenades, explosions
  // -------------------------------------------------------------------------

  private tryMelee(): void {
    const player = this.player;
    const weapons = this.weapons;
    if (!player || !weapons || this.meleeCooldown > 0 || !player.alive) return;
    this.meleeCooldown = 0.6;
    weapons.triggerMelee();
    this.audio.melee();

    const forwardX = -Math.sin(player.yaw);
    const forwardZ = -Math.cos(player.yaw);
    let bestEnemy: EnemyEntity | null = null;
    let bestPoint: THREE.Vector3 | null = null;
    let bestDir: THREE.Vector3 | null = null;
    let bestDist = Infinity;

    for (const enemy of this.enemies.getEnemies()) {
      if (enemy.state === 'dead') continue;
      const dx = enemy.position.x - player.position.x;
      const dz = enemy.position.z - player.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.75 + enemy.radius) continue;
      if (Math.abs(enemy.position.y - player.position.y) > 1.8) continue;
      if (dist > 0.35) {
        const facing = (dx * forwardX + dz * forwardZ) / dist;
        if (facing < 0.28) continue;
      }
      if (dist < bestDist) {
        bestDist = dist;
        bestEnemy = enemy;
        bestPoint = new THREE.Vector3(enemy.position.x, enemy.position.y + enemy.height * 0.62, enemy.position.z);
        const len = Math.hypot(dx, dz) || 1;
        bestDir = new THREE.Vector3(dx / len, 0.14, dz / len).normalize();
      }
    }

    if (bestEnemy && bestPoint && bestDir) {
      this.enemies.damageEnemy(bestEnemy, 68, false, bestPoint, bestDir);
      this.player?.addShake(0.18);
    }
    this.enemies.alertNoise(player.position, 6);
  }

  private tryThrowGrenade(): void {
    const player = this.player;
    if (!player || player.grenades <= 0 || !player.alive) return;
    const slot = this.grenades.find((item) => !item.active);
    if (!slot) return;
    player.grenades -= 1;
    const eye = player.getEyePosition(this.tmpV1);
    const cosPitch = Math.cos(player.pitch);
    const dirX = -Math.sin(player.yaw) * cosPitch;
    const dirY = Math.sin(player.pitch);
    const dirZ = -Math.cos(player.yaw) * cosPitch;
    slot.mesh.position.set(eye.x + dirX * 0.5, eye.y + dirY * 0.5 - 0.05, eye.z + dirZ * 0.5);
    const speed = 15.5;
    slot.velocity.set(
      dirX * speed + player.velocity.x * 0.6,
      dirY * speed + 3.4,
      dirZ * speed + player.velocity.z * 0.6,
    );
    slot.fuse = 2.25;
    slot.bounceCooldown = 0;
    slot.active = true;
    slot.mesh.visible = true;
    slot.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    this.audio.weaponSwitch();
  }

  private updateGrenades(dt: number): void {
    for (const grenade of this.grenades) {
      if (!grenade.active) continue;
      grenade.fuse -= dt;
      grenade.bounceCooldown = Math.max(0, grenade.bounceCooldown - dt);
      grenade.velocity.y -= 15.5 * dt;
      const step = this.tmpV1.copy(grenade.velocity).multiplyScalar(dt);
      const distance = step.length();
      let bounced = false;
      if (distance > 0.0001) {
        const dir = this.tmpV2.copy(step).divideScalar(distance);
        const hit = this.map.raycast(grenade.mesh.position, dir, distance + 0.09);
        if (hit) {
          grenade.mesh.position.copy(hit.point).addScaledVector(hit.normal, 0.085);
          grenade.velocity.reflect(hit.normal).multiplyScalar(0.44);
          if (hit.normal.y > 0.7) {
            grenade.velocity.x *= 0.72;
            grenade.velocity.z *= 0.72;
            if (Math.abs(grenade.velocity.y) < 0.9) grenade.velocity.y = 0;
          }
          bounced = true;
        } else {
          grenade.mesh.position.add(step);
        }
      }
      if (grenade.mesh.position.y < 0.085) {
        grenade.mesh.position.y = 0.085;
        if (grenade.velocity.y < 0) grenade.velocity.y = -grenade.velocity.y * 0.35;
        bounced = true;
      }
      if (bounced && grenade.bounceCooldown <= 0 && grenade.velocity.length() > 0.8) {
        grenade.bounceCooldown = 0.09;
        this.audio.grenadeBounce();
      }
      grenade.mesh.rotation.x += grenade.velocity.z * dt * 2.2;
      grenade.mesh.rotation.z -= grenade.velocity.x * dt * 2.2;
      if (grenade.fuse <= 0) {
        grenade.active = false;
        grenade.mesh.visible = false;
        this.explodeAt(grenade.mesh.position);
      }
    }
  }

  private explodeAt(center: THREE.Vector3): void {
    const radius = 7.2;
    const maxDamage = 175;
    this.audio.explosion();
    this.enemies.damageArea(center, radius, maxDamage, true);
    this.enemies.alertNoise(center, 58);

    const player = this.player;
    if (player && player.alive) {
      const dx = player.position.x - center.x;
      const dy = player.position.y + 0.9 - center.y;
      const dz = player.position.z - center.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < radius) {
        const falloff = 1 - Math.min(1, dist / radius);
        const dmg = 70 * falloff;
        if (dmg > 2) player.takeDamage(dmg, center.clone());
      }
      const flatDist = Math.hypot(dx, dz);
      if (flatDist < 18) player.addShake((1 - flatDist / 18) * 0.85);
    }

    const fx = this.explosions[this.explosionCursor % this.explosions.length];
    this.explosionCursor += 1;
    if (fx) {
      fx.sprite.position.copy(center);
      fx.sprite.position.y += 0.55;
      fx.light.position.copy(center);
      fx.light.position.y += 1.1;
      fx.life = 0.55;
      fx.maxLife = 0.55;
      fx.active = true;
      fx.sprite.visible = true;
      fx.light.visible = true;
      fx.sprite.material.rotation = Math.random() * Math.PI * 2;
      fx.sprite.scale.set(1.6, 1.6, 1);
      fx.material.opacity = 1;
      fx.light.intensity = 110;
    }

    this.tmpV2.copy(center);
    this.tmpV2.y += 0.25;
    this.tmpUp.set(0, 1, 0);
    this.spawnSparks(this.tmpV2, this.tmpUp, 16, 0xffb060, 0.32, 10.5, 1.1, 0.62);
    this.post.triggerFlash(0.32);
  }

  // -------------------------------------------------------------------------
  // Objective + defense progression
  // -------------------------------------------------------------------------

  private addSalvage(amount: number): void {
    if (amount <= 0) return;
    this.profile.salvage += amount;
    this.runSalvage += amount;
  }

  private handleEnemyKilled(enemy: EnemyEntity, headshot: boolean): void {
    this.kills += 1;
    if (headshot) this.headshots += 1;
    const xp = enemyXpValue(enemy.kind, enemy.boss);
    this.addSalvage(xp);

    if (enemy.boss) {
      this.bossWasKilled = true;
      this.audio.objectiveComplete();
      this.pushToast(`Đã hạ gục Chỉ Huy Đột Biến! +${xp} phế liệu`, 'boss');
      this.hooks.onBanner?.(
        'CHỈ HUY ĐỘT BIẾN ĐÃ BỊ HẠ GỤC',
        'Trực thăng tác chiến đang chờ tại Bãi Đáp Khẩn Cấp',
        'good',
      );
      if (this.mode === 'survival' && this.objectiveIndex === 4) this.advanceObjective();
    } else if (enemy.kind === 'brute') {
      this.pushToast(`Hạ gục Cỗ Máy Càn Quét! +${xp} phế liệu`, 'good');
    }

    if (this.mode === 'survival' && this.objectiveIndex === 2) {
      const inCrossroads = this.map.getZoneAt(enemy.position.x, enemy.position.z).id === 'crossroads';
      if (inCrossroads || this.ambushEnemyIds.has(enemy.id)) {
        this.crossroadsKills += 1;
        if (this.crossroadsKills >= this.crossroadsTarget) this.advanceObjective();
      }
    }
  }

  private advanceObjective(): void {
    if (this.state !== 'playing' && this.state !== 'title') return;
    if (this.objectiveIndex >= this.objectiveSteps.length - 1) return;
    this.objectivesCompleted += 1;
    this.objectiveIndex += 1;
    this.audio.objectiveComplete();
    const step = this.objectiveSteps[this.objectiveIndex];
    if (!step) return;
    this.applyObjectiveEntry();
    this.hooks.onBanner?.(step.title, step.description, 'good');
    this.pushToast(`Mục tiêu mới: ${step.title}`, 'good');
  }

  private applyObjectiveEntry(): void {
    const step = this.objectiveSteps[this.objectiveIndex];
    if (!step) return;
    if (step.id === 'loot-market') {
      if (
        this.lootedMarketCrates.has('market-supply') &&
        this.lootedMarketCrates.has('market-medical')
      ) {
        this.advanceObjective();
      }
    } else if (step.id === 'clear-crossroads') {
      this.crossroadsKills = 0;
      this.spawnCrossroadsAmbush();
    } else if (step.id === 'gen-outpost') {
      if (this.activatedGenerators.has('outpost-generator')) {
        this.advanceObjective();
      }
    } else if (step.id === 'boss') {
      if (this.bossWasKilled) {
        this.advanceObjective();
        return;
      }
      this.spawnBoss();
    } else if (step.id === 'extract') {
      if (!this.extractedUnlocked) this.unlockExtraction();
    }
  }

  private pickSpawnPoint(zone: ZoneId, minDistance = 0): THREE.Vector3 {
    const player = this.player;
    let best = this.map.getRandomSpawnPoint(zone);
    if (!player) return best;
    let bestDist = -1;
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = this.map.getRandomSpawnPoint(zone);
      const d = Math.hypot(candidate.x - player.position.x, candidate.z - player.position.z);
      if (d >= minDistance) return candidate;
      if (d > bestDist) {
        bestDist = d;
        best = candidate;
      }
    }
    return best;
  }

  private spawnZonePatrol(zone: ZoneId, kinds: EnemyKind[]): void {
    const route = this.map.getPatrolRoute(zone);
    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i];
      let patrol: THREE.Vector3[] = [];
      if (route.length > 1) {
        const start = Math.floor((i / kinds.length) * route.length) % route.length;
        const offX = ((i % 3) - 1) * 0.85;
        const offZ = i % 2 === 0 ? 0.55 : -0.55;
        patrol = route.map((_, k) => {
          const point = route[(k + start) % route.length].clone();
          point.x += offX;
          point.z += offZ;
          return point;
        });
      }
      let spawnPos = patrol.length > 0 ? patrol[0].clone() : this.pickSpawnPoint(zone);
      if (this.map.isCircleBlocked(spawnPos.x, spawnPos.z, 0.55, 0)) {
        spawnPos = this.map.getRandomSpawnPoint(zone);
        if (patrol.length > 0) patrol[0].copy(spawnPos);
      }
      this.enemies.spawn(kind, spawnPos, { patrol });
    }
  }

  private spawnInitialSurvivalPopulation(): void {
    this.spawnZonePatrol('oldquarter', ['walker', 'walker', 'runner']);
    this.spawnZonePatrol('apartment', ['walker', 'walker', 'runner', 'spitter']);
    this.spawnZonePatrol('market', ['walker', 'walker', 'spitter', 'stalker']);
    this.spawnZonePatrol('crossroads', ['walker', 'walker', 'runner', 'brute', 'stalker']);

    const wanderers: Array<[ZoneId, EnemyKind]> = [
      ['oldquarter', 'stalker'],
      ['market', 'walker'],
      ['apartment', 'walker'],
    ];
    for (const [zone, kind] of wanderers) {
      const pos = this.pickSpawnPoint(zone, 26);
      this.enemies.spawn(kind, pos, {});
    }
  }

  private spawnCrossroadsAmbush(): void {
    const kinds: EnemyKind[] = ['walker', 'walker', 'walker', 'runner', 'runner', 'spitter', 'stalker'];
    for (const kind of kinds) {
      const pos = this.pickSpawnPoint('crossroads', 16);
      const enemy = this.enemies.spawn(kind, pos, {});
      if (!enemy || !this.player) continue;
      enemy.lastKnown.set(this.player.position.x, 0, this.player.position.z);
      this.ambushEnemyIds.add(enemy.id);
    }
    this.pushToast('Có tiếng gầm gừ dồn dập ở Ngã Tư Cách Ly...', 'warn');
  }

  private spawnBoss(): void {
    if (this.mode !== 'survival') return;
    if (this.enemies.getBoss()) return;
    if (this.bossWasKilled) return;
    const spawnPos = this.map.bossSpawn.clone();
    const boss = this.enemies.spawn('brute', spawnPos, { boss: true, aggro: true });
    if (!boss) return;
    if (this.player) {
      boss.lastKnown.set(this.player.position.x, 0, this.player.position.z);
      this.player.addShake(0.4);
    }
    this.audio.growl('brute');
    this.pushToast('CẢNH BÁO: Chỉ Huy Đột Biến xuất hiện tại Ngã Tư Cách Ly!', 'boss');
    this.hooks.onBanner?.(
      'CHỈ HUY ĐỘT BIẾN XUẤT HIỆN',
      'Hạ gục nó — hoặc gọi trực thăng di tản nếu bạn đã mở khóa Bãi Đáp Khẩn Cấp',
      'boss',
    );
  }

  private unlockExtraction(): void {
    this.extractedUnlocked = true;
    this.map.setInteractableActive('helipad', true);
    this.pushToast('Bãi Đáp Khẩn Cấp đã được kích hoạt — có thể di tản bất cứ lúc nào!', 'good');
  }

  // -------------------------------------------------------------------------
  // Interactions and loot
  // -------------------------------------------------------------------------

  private updateInteractionPrompt(): void {
    if (!this.player || this.state !== 'playing' || this.uiBlocked) {
      this.currentInteractable = null;
      this.currentPrompt = null;
      return;
    }
    const player = this.player;
    if (player.currentVehicle) {
      const hud = this.vehicles.getHudView(player);
      this.currentInteractable = null;
      this.currentPrompt = {
        key: 'E',
        title: 'XUỐNG XE',
        subtitle: hud?.canExit ? 'Đang đứng yên — bước ra bên cạnh xe' : 'Giảm tốc độ để xuống xe an toàn',
        tone: hud?.canExit ? 'cyan' : 'amber',
      };
      return;
    }
    const item = this.map.findInteractable(this.player.position, 0.5);
    this.currentInteractable = item;
    this.currentPrompt = item ? this.describeInteractable(item) : null;
  }

  private describeInteractable(item: Interactable): PromptView {
    if (item.type === 'vehicle') {
      const kind = (item.data.kind as VehicleKind | undefined) ?? 'sedan';
      const spec = getVehicleSpec(kind);
      return {
        key: 'E',
        title: `LÁI ${spec.label}`,
        subtitle: spec.description,
        tone: 'cyan',
      };
    }
    if (item.type === 'armory') {
      return {
        key: 'E',
        title: 'TRẠM TRANG BỊ',
        subtitle: 'Mở xưởng nâng cấp vũ khí & lắp phụ kiện',
        tone: 'cyan',
      };
    }
    if (item.type === 'generator') {
      if (item.id === 'market-generator') {
        return {
          key: 'E',
          title: 'KHỞI ĐỘNG MÁY PHÁT ĐIỆN CHỢ ĐÊM',
          subtitle: 'Cấp điện lại khu chợ — tiếng nổ sẽ thu hút bọn chúng',
          tone: 'amber',
        };
      }
      return {
        key: 'E',
        title: 'KÍCH HOẠT MÁY PHÁT DỰ PHÒNG',
        subtitle: 'Mở khóa Bãi Đáp Khẩn Cấp cho trực thăng di tản',
        tone: 'amber',
      };
    }
    if (item.type === 'crate') {
      const kind = String(item.data.kind ?? 'supply');
      const amount = Number(item.data.amount ?? 1);
      const label = item.label || CRATE_LABELS[kind] || 'HÒM TIẾP TẾ';
      let subtitle = 'Đạn dược, sơ cứu, lựu đạn và phế liệu';
      if (kind === 'ammo') subtitle = `+${amount} đạn dự trữ cho mọi vũ khí`;
      else if (kind === 'medkit') subtitle = `+${amount} bộ sơ cứu`;
      else if (kind === 'salvage') subtitle = `+${amount} phế liệu`;
      else if (kind === 'grenade') subtitle = `+${amount} lựu đạn`;
      return { key: 'E', title: label, subtitle, tone: 'green' };
    }
    return {
      key: 'E',
      title: 'GỌI TRỰC THĂNG TÁC CHIẾN',
      subtitle: 'Di tản khỏi khu cách ly và kết thúc lượt chơi',
      tone: 'cyan',
    };
  }

  private interact(item: Interactable): void {
    if (!this.player || this.state !== 'playing' || this.uiBlocked) return;
    if (item.type === 'armory') {
      this.audio.interact();
      this.blockForModal();
      this.hooks.onOpenGunsmith?.('armory');
    } else if (item.type === 'generator') {
      this.activateGenerator(item);
    } else if (item.type === 'crate') {
      this.lootCrate(item);
    } else if (item.type === 'helipad') {
      this.extract();
    } else if (item.type === 'vehicle') {
      this.enterVehicle(item);
    }
  }

  private enterVehicle(item: Interactable): void {
    const player = this.player;
    if (!player || player.currentVehicle) return;
    if (!this.vehicles.enter(player, item.id)) {
      this.audio.empty();
      return;
    }
    const hud = this.vehicles.getHudView(player);
    this.currentInteractable = null;
    this.currentPrompt = null;
    this.pushToast(
      `${hud?.label ?? 'Xe'} — [W/S] ga & phanh · [A/D] lái · [Space] phanh tay · [Shift] nitro · [F] đèn pha · [H] còi · [V/C] góc nhìn · [E] xuống xe`,
      'good',
    );
  }

  private activateGenerator(item: Interactable): void {
    if (this.activatedGenerators.has(item.id)) return;
    this.activatedGenerators.add(item.id);
    this.map.setInteractableActive(item.id, false);
    this.audio.interact();
    this.audio.objectiveComplete();
    this.enemies.alertNoise(item.position, 24);
    this.tmpV1.set(item.position.x, 1.1, item.position.z);
    this.tmpV2.set(0, 1, 0);
    this.spawnSparks(this.tmpV1, this.tmpV2, 8, 0xffd27a, 0.1, 2.4, 0.4, 0.45);

    if (item.id === 'market-generator') {
      this.pushToast('Máy phát điện Chợ Đêm đã hoạt động. Tiếng nổ sẽ thu hút bọn chúng!', 'warn');
      if (this.mode === 'survival' && this.objectiveIndex === 0) this.advanceObjective();
    } else if (item.id === 'outpost-generator') {
      this.unlockExtraction();
      if (this.mode === 'defense') {
        this.addSalvage(40);
        this.pushToast('Máy phát dự phòng hoạt động trở lại. +40 phế liệu', 'good');
      }
      if (this.mode === 'survival' && this.objectiveIndex === 3) this.advanceObjective();
    }
    this.currentInteractable = null;
    this.currentPrompt = null;
  }

  private lootCrate(item: Interactable): void {
    const player = this.player;
    const weapons = this.weapons;
    if (!player || !weapons) return;
    const kind = String(item.data.kind ?? 'supply');
    const amount = Math.max(1, Number(item.data.amount ?? 1));
    let message = '';

    if (kind === 'ammo') {
      const added = weapons.addReserveToAll(amount);
      message = added > 0 ? `+${added} viên đạn dự trữ` : 'Đạn dự trữ của bạn đã đầy';
    } else if (kind === 'medkit') {
      player.addMedkit(amount);
      message = `+${amount} bộ sơ cứu`;
    } else if (kind === 'salvage') {
      this.addSalvage(amount);
      message = `+${amount} phế liệu`;
    } else if (kind === 'grenade') {
      player.addGrenade(amount);
      message = `+${amount} lựu đạn`;
    } else {
      const added = weapons.addReserveToAll(25);
      player.addMedkit(1);
      player.addGrenade(1);
      this.addSalvage(45);
      message = `+${added} đạn, +1 bộ sơ cứu, +1 lựu đạn, +45 phế liệu`;
    }

    if (item.dynamic) {
      this.map.removeInteractable(item.id);
    } else {
      this.map.setInteractableActive(item.id, false);
    }
    if (item.id === 'market-supply' || item.id === 'market-medical') {
      this.lootedMarketCrates.add(item.id);
    }

    this.audio.pickup();
    this.tmpV1.set(item.position.x, 0.9, item.position.z);
    this.tmpV2.set(0, 1, 0);
    this.spawnSparks(this.tmpV1, this.tmpV2, 6, 0x9fffe0, 0.1, 1.8, 0.35, 0.5);
    this.pushToast(`${item.label}: ${message}`, 'good');

    if (
      this.mode === 'survival' &&
      this.objectiveIndex === 1 &&
      this.lootedMarketCrates.has('market-supply') &&
      this.lootedMarketCrates.has('market-medical')
    ) {
      this.advanceObjective();
    }
    this.currentInteractable = null;
    this.currentPrompt = null;
  }

  private extract(): void {
    if (!this.extractedUnlocked || this.state !== 'playing') return;
    this.audio.objectiveComplete();
    this.hooks.onBanner?.(
      'DI TẢN THÀNH CÔNG',
      'Trực thăng tác chiến đã đưa bạn rời khỏi khu cách ly',
      'good',
    );
    this.endRun('extract');
  }

  // -------------------------------------------------------------------------
  // Defense mode (wave survival)
  // -------------------------------------------------------------------------

  private initDefense(): void {
    this.defenseWave = 0;
    this.defensePhase = 'prep';
    this.defenseTimer = 14;
    this.defenseQueue = [];
    this.defenseSpawnTimer = 0;
    this.wavesCleared = 0;
    this.pushToast('Chuẩn bị phòng thủ: mở hòm tiếp tế và ghé Trạm Trang Bị trước khi đợt đầu ập tới!', 'info');
  }

  private buildDefenseWave(wave: number): DefenseSpawnItem[] {
    const items: DefenseSpawnItem[] = [];
    const total = Math.min(26, 5 + Math.floor(wave * 1.9));
    const bossWave = wave % 5 === 0;
    const hpMult = 1 + (wave - 1) * 0.09;
    const dmgMult = 1 + (wave - 1) * 0.055;
    const spdMult = 1 + Math.min(0.32, (wave - 1) * 0.022);
    const spacing = Math.max(0.2, 0.6 - wave * 0.028);

    for (let i = 0; i < total; i++) {
      const roll = Math.random();
      let kind: EnemyKind = 'walker';
      if (wave >= 4 && roll < 0.14) kind = 'brute';
      else if (wave >= 3 && roll < 0.27) kind = 'stalker';
      else if (wave >= 2 && roll < 0.4) kind = 'spitter';
      else if (wave >= 1 && roll < 0.62) kind = 'runner';
      items.push({
        kind,
        boss: false,
        delay: i * spacing,
        healthMult: hpMult,
        damageMult: dmgMult,
        speedMult: spdMult,
      });
    }
    if (bossWave) {
      items.push({
        kind: 'brute',
        boss: true,
        delay: 1.2,
        healthMult: 1 + (wave - 1) * 0.055,
        damageMult: 1 + (wave - 1) * 0.04,
        speedMult: 1,
      });
    } else if (wave % 2 === 0) {
      items.push({ kind: 'brute', boss: false, delay: 0.9, healthMult: hpMult, damageMult: dmgMult, speedMult: spdMult });
    }
    items.sort((a, b) => a.delay - b.delay);
    return items;
  }

  private startDefenseWave(): void {
    const wave = this.defenseWave;
    this.defenseQueue = this.buildDefenseWave(wave);
    this.defenseSpawnTimer = 0;
    this.defensePhase = 'combat';
    this.defenseTimer = 0;
    const bossWave = wave % 5 === 0;
    this.hooks.onBanner?.(
      `ĐỢT ${wave}`,
      bossWave ? 'CHỈ HUY ĐỘT BIẾN ĐANG TIẾN ĐẾN TRẠM!' : 'Bọn chúng đang tràn vào từ mọi ngõ hẻm',
      bossWave ? 'boss' : 'danger',
    );
    this.audio.interact();
  }

  private spawnDefenseEnemy(item: DefenseSpawnItem): void {
    const zones: ZoneId[] = ['crossroads', 'market', 'apartment', 'oldquarter'];
    const zone: ZoneId = item.boss ? 'crossroads' : zones[Math.floor(Math.random() * zones.length)];
    const pos = this.pickSpawnPoint(zone, 26);
    const enemy = this.enemies.spawn(item.kind, pos, {
      boss: item.boss,
      healthMult: item.healthMult,
      damageMult: item.damageMult,
      speedMult: item.speedMult,
      aggro: true,
    });
    if (!enemy || !this.player) return;
    enemy.lastKnown.set(this.player.position.x, 0, this.player.position.z);
    enemy.losTimer = 0;
    if (item.boss) {
      this.hooks.onBanner?.('CHỈ HUY ĐỘT BIẾN XUẤT HIỆN', 'Hạ gục nó để hoàn tất đợt quái!', 'boss');
      this.audio.growl('brute');
      this.player.addShake(0.45);
    }
  }

  private finishDefenseWave(): void {
    this.wavesCleared = this.defenseWave;
    this.profile.stats.bestWave = Math.max(this.profile.stats.bestWave, this.wavesCleared);
    const bonus = 70 + this.defenseWave * 35;
    this.addSalvage(bonus);
    this.player?.addMedkit(1);
    this.player?.addGrenade(this.defenseWave % 2 === 0 ? 1 : 0);
    this.defensePhase = 'intermission';
    this.defenseTimer = 16;
    this.spawnDefenseSupplyDrop();
    this.audio.objectiveComplete();
    this.hooks.onBanner?.(
      `ĐỢT ${this.defenseWave} HOÀN TẤT`,
      `Thưởng +${bonus} phế liệu, +1 bộ sơ cứu. Hòm tiếp tế đã rơi xuống gần Trạm Quân Y — chuẩn bị cho đợt ${this.defenseWave + 1}!`,
      'good',
    );
    this.pushToast(`Đợt ${this.defenseWave} hoàn tất. Nghỉ 16 giây trước đợt tiếp theo.`, 'good');
  }

  private updateDefense(dt: number): void {
    if (this.mode !== 'defense' || !this.player) return;
    if (this.defensePhase === 'prep' || this.defensePhase === 'intermission') {
      this.defenseTimer -= dt;
      if (this.defenseTimer <= 0) {
        this.defenseWave += 1;
        this.startDefenseWave();
      }
      return;
    }

    this.defenseSpawnTimer += dt;
    while (this.defenseQueue.length > 0 && this.defenseQueue[0].delay <= this.defenseSpawnTimer) {
      const item = this.defenseQueue.shift();
      if (item) this.spawnDefenseEnemy(item);
    }
    const alive = this.enemies.getAliveCount();
    if (this.defenseQueue.length === 0 && alive === 0) {
      this.finishDefenseWave();
    }
  }

  private spawnDefenseSupplyDrop(): void {
    const spots: Array<[number, number, string]> = [
      [-10, 70, 'supply'],
      [9, 67, 'ammo'],
      [-14, 60, 'medkit'],
      [16, 73, 'salvage'],
      [2, 62, 'supply'],
    ];
    const pick = spots[Math.floor(Math.random() * spots.length)];
    let x = pick[0];
    let z = pick[1];
    if (this.map.isCircleBlocked(x, z, 0.95, 0)) {
      const px = this.player?.position.x ?? 0;
      const pz = this.player?.position.z ?? 72;
      for (let attempt = 0; attempt < 16; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const r = 3.5 + Math.random() * 5.5;
        const cx = px + Math.cos(angle) * r;
        const cz = pz + Math.sin(angle) * r;
        if (cx > -40 && cx < 18 && cz > 46 && cz < 88 && !this.map.isCircleBlocked(cx, cz, 0.95, 0)) {
          x = cx;
          z = cz;
          break;
        }
      }
    }
    const kind = pick[2];
    const amount = kind === 'ammo' ? 30 : kind === 'salvage' ? 80 : kind === 'medkit' ? 1 : 1;
    const id = `drop-${Date.now().toString(36)}-${this.dropCounter.value++}`;
    this.map.spawnSupplyDrop(id, x, z, kind, amount);
    this.pruneDynamicDrops();
    this.pushToast('Hòm tiếp tế vừa rơi xuống gần Trạm Quân Y!', 'info');
  }

  private pruneDynamicDrops(): void {
    const dynamic = this.map.getInteractables().filter((item) => item.dynamic === true);
    while (dynamic.length > 4) {
      const oldest = dynamic.shift();
      if (oldest) this.map.removeInteractable(oldest.id);
    }
  }

  // -------------------------------------------------------------------------
  // Open-survival ambience (reinforcements + supply drops)
  // -------------------------------------------------------------------------

  private updateSurvivalAmbience(dt: number): void {
    if (this.mode !== 'survival' || !this.player) return;

    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 16 + Math.random() * 9;
      if (this.enemies.getAliveCount() < 24) {
        const zones: ZoneId[] = ['oldquarter', 'apartment', 'market', 'crossroads'];
        const zone = zones[Math.floor(Math.random() * zones.length)];
        const spawnPos = this.pickSpawnPoint(zone, 28);
        const dist = Math.hypot(spawnPos.x - this.player.position.x, spawnPos.z - this.player.position.z);
        if (dist > 24) {
          const kinds: EnemyKind[] =
            zone === 'crossroads'
              ? ['walker', 'runner', 'stalker', 'spitter']
              : zone === 'oldquarter'
                ? ['walker', 'walker', 'runner']
                : zone === 'apartment'
                  ? ['walker', 'runner', 'stalker']
                  : ['walker', 'spitter', 'runner'];
          const kind = kinds[Math.floor(Math.random() * kinds.length)];
          const route = this.map.getPatrolRoute(zone);
          const patrol = route.length > 1 ? route.map((point) => point.clone()) : [];
          if (patrol.length > 0) {
            let nearest = 0;
            let nearestDist = Infinity;
            for (let i = 0; i < patrol.length; i++) {
              const d = Math.hypot(patrol[i].x - spawnPos.x, patrol[i].z - spawnPos.z);
              if (d < nearestDist) {
                nearestDist = d;
                nearest = i;
              }
            }
            patrol.push(...patrol.splice(0, nearest));
          }
          this.enemies.spawn(kind, spawnPos, { patrol });
        }
      }
    }

    this.ambientDropTimer -= dt;
    if (this.ambientDropTimer <= 0) {
      this.ambientDropTimer = 62 + Math.random() * 34;
      this.spawnAmbientDrop();
    }
  }

  private spawnAmbientDrop(): void {
    const kinds: Array<[string, number]> = [
      ['ammo', 35],
      ['medkit', 1],
      ['salvage', 90],
      ['supply', 1],
    ];
    const pick = kinds[this.ambientDropIndex % kinds.length];
    this.ambientDropIndex += 1;
    const zones: ZoneId[] = ['oldquarter', 'apartment', 'market', 'crossroads'];
    const zone = zones[Math.floor(Math.random() * zones.length)];
    let pos = this.map.getRandomSpawnPoint(zone);
    for (let attempt = 0; attempt < 12; attempt++) {
      if (!this.map.isCircleBlocked(pos.x, pos.z, 1.15, 0)) break;
      pos = this.map.getRandomSpawnPoint(zone);
    }
    const id = `drop-${Date.now().toString(36)}-${this.dropCounter.value++}`;
    this.map.spawnSupplyDrop(id, pos.x, pos.z, pick[0], pick[1]);
    this.pruneDynamicDrops();
    this.pushToast('Một hòm tiếp tế vừa rơi xuống khu vực lân cận — xem bản đồ [M]!', 'info');
  }

  // -------------------------------------------------------------------------
  // HUD view models
  // -------------------------------------------------------------------------

  private getObjectiveView(): ObjectiveView | null {
    if (this.mode !== 'survival') return null;
    const player = this.player;
    const step = this.objectiveSteps[this.objectiveIndex];
    if (!step) return null;
    let progress = '';
    let markerX: number | null = null;
    let markerZ: number | null = null;
    let markerLabel = '';
    let optional = false;

    if (step.id === 'gen-market') {
      const item = this.map.getInteractable('market-generator');
      const x = item ? item.position.x : 31.4;
      const z = item ? item.position.z : 2.4;
      const done = this.activatedGenerators.has('market-generator');
      progress = done ? 'ĐÃ KÍCH HOẠT' : 'CHƯA KÍCH HOẠT';
      markerX = x;
      markerZ = z;
      markerLabel = 'MÁY PHÁT ĐIỆN';
    } else if (step.id === 'loot-market') {
      const count =
        (this.lootedMarketCrates.has('market-supply') ? 1 : 0) +
        (this.lootedMarketCrates.has('market-medical') ? 1 : 0);
      progress = `${count}/2 HÒM TIẾP TẾ`;
      const supply = this.map.getInteractable('market-supply');
      const medical = this.map.getInteractable('market-medical');
      const target = supply && supply.active ? supply : medical && medical.active ? medical : supply ?? medical;
      if (target) {
        markerX = target.position.x;
        markerZ = target.position.z;
        markerLabel = target === supply ? 'HÒM TIẾP TẾ' : 'HÒM Y TẾ';
      }
    } else if (step.id === 'clear-crossroads') {
      progress = `${Math.min(this.crossroadsKills, this.crossroadsTarget)}/${this.crossroadsTarget} SINH VẬT`;
      markerX = 56;
      markerZ = 20;
      markerLabel = 'NGÃ TƯ CÁCH LY';
    } else if (step.id === 'gen-outpost') {
      const item = this.map.getInteractable('outpost-generator');
      const x = item ? item.position.x : 13.5;
      const z = item ? item.position.z : 57.5;
      progress = this.extractedUnlocked ? 'ĐÃ KÍCH HOẠT' : 'CHƯA KÍCH HOẠT';
      markerX = x;
      markerZ = z;
      markerLabel = 'MÁY PHÁT DỰ PHÒNG';
    } else if (step.id === 'boss') {
      optional = true;
      const boss = this.enemies.getBoss();
      progress = this.bossWasKilled
        ? 'ĐÃ HẠ GỤC'
        : boss
          ? `${Math.ceil((boss.health / boss.maxHealth) * 100)}% HP`
          : 'CHƯA XUẤT HIỆN';
      if (boss) {
        markerX = boss.position.x;
        markerZ = boss.position.z;
        markerLabel = 'CHỈ HUY ĐỘT BIẾN';
      } else {
        markerX = this.map.helipadPosition.x;
        markerZ = this.map.helipadPosition.z;
        markerLabel = 'BÃI ĐÁP KHẨN CẤP';
      }
    } else if (step.id === 'extract') {
      const heli = this.map.helipadPosition;
      const dist = player ? Math.hypot(player.position.x - heli.x, player.position.z - heli.z) : 0;
      progress = dist < 5.2 ? 'ĐANG Ở BÃI ĐÁP — NHẤN [E]' : `CÁCH ${Math.round(dist)}M`;
      markerX = heli.x;
      markerZ = heli.z;
      markerLabel = 'BÃI ĐÁP KHẨN CẤP';
    }

    return {
      title: step.title,
      description: step.description,
      progress,
      step: `${this.objectiveIndex + 1}/${this.objectiveSteps.length}`,
      markerX,
      markerZ,
      markerLabel,
      optional,
    };
  }

  private getDefenseView(): DefenseHudView | null {
    if (this.mode !== 'defense') return null;
    const upcoming = this.defensePhase === 'combat' ? this.defenseWave : this.defenseWave + 1;
    const enemiesAlive = this.enemies.getAliveCount();
    const remaining = this.defenseQueue.length + enemiesAlive;
    const phaseLabel =
      this.defensePhase === 'prep'
        ? 'CHUẨN BỊ PHÒNG THỦ'
        : this.defensePhase === 'combat'
          ? 'ĐANG CHIẾN ĐẤU'
          : 'NGHỈ GIỮA ĐỢT';
    return {
      wave: upcoming,
      phase: this.defensePhase,
      phaseLabel,
      timer: Math.max(0, this.defenseTimer),
      remaining,
      enemiesAlive,
      bossWave: upcoming % 5 === 0,
    };
  }

  private getBossView(): BossHudView | null {
    const boss = this.enemies.getBoss();
    if (!boss) return null;
    return {
      name: 'CHỈ HUY ĐỘT BIẾN',
      health: Math.max(0, boss.health),
      maxHealth: boss.maxHealth,
      enraged: boss.enraged,
    };
  }

  private emitHud(): void {
    const onHud = this.hooks.onHud;
    if (!onHud) return;
    const player = this.player;
    const weapons = this.weapons;
    const objective = this.getObjectiveView();

    let zoneX = 0;
    let zoneZ = 20;
    if (player) {
      zoneX = player.position.x;
      zoneZ = player.position.z;
    }
    const zone = this.map.getZoneAt(zoneX, zoneZ);

    const minimapEnemies: MinimapEnemy[] = [];
    if (this.state === 'playing' || this.state === 'paused') {
      for (const enemy of this.enemies.getEnemies()) {
        if (enemy.state === 'dead') continue;
        if (minimapEnemies.length >= 48) break;
        minimapEnemies.push({
          x: enemy.position.x,
          z: enemy.position.z,
          boss: enemy.boss,
          aggro: enemy.aggro,
          kind: enemy.kind,
        });
      }
    }

    const interactables: MinimapInteractable[] = [];
    for (const item of this.map.getInteractables()) {
      if (!item.active || item.type === 'helipad') continue;
      const kind = item.type === 'crate' ? String(item.data.kind ?? 'supply') : item.type;
      interactables.push({
        x: item.position.x,
        z: item.position.z,
        kind,
        active: item.active,
        dynamic: item.dynamic === true,
      });
    }

    const markers: MinimapMarker[] = [];
    if (objective && objective.markerX !== null && objective.markerZ !== null) {
      markers.push({
        x: objective.markerX,
        z: objective.markerZ,
        label: objective.markerLabel,
        kind: objective.step === `${this.objectiveSteps.length}/${this.objectiveSteps.length}` ? 'extract' : 'primary',
      });
    }
    if (this.mode === 'defense') {
      markers.push({
        x: this.map.helipadPosition.x,
        z: this.map.helipadPosition.z,
        label: 'TRẠM QUÂN Y',
        kind: 'extract',
      });
    }

    const renderInfo = this.engine.renderer.info;
    const perfFps = Math.round(this.fpsSmooth);
    const perfMs = Math.round(this.msSmooth * 10) / 10;

    onHud({
      state: this.state,
      mode: this.mode,
      health: player ? Math.max(0, Math.round(player.health)) : 0,
      maxHealth: player ? player.maxHealth : 100,
      stamina: player ? player.stamina : 0,
      maxStamina: player ? player.maxStamina : 100,
      medkits: player ? player.medkits : 0,
      grenades: player ? player.grenades : 0,
      crouching: player ? player.crouching : false,
      sprinting: player ? player.sprinting : false,
      staminaLow: player ? player.stamina <= 24 : false,
      x: player ? player.position.x : 0,
      y: player ? player.position.y : 0,
      z: player ? player.position.z : 0,
      yaw: player ? player.yaw : 0,
      zoneName: zone.name,
      zoneSubtitle: zone.subtitle,
      zoneDanger: zone.danger,
      zoneColor: zone.color,
      weapon: weapons ? weapons.getUiState() : null,
      salvage: this.profile.salvage,
      runSalvage: this.runSalvage,
      kills: this.kills,
      headshots: this.headshots,
      runTime: this.runTime,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      objective,
      defense: this.getDefenseView(),
      boss: this.getBossView(),
      prompt: this.state === 'playing' && !this.uiBlocked ? this.currentPrompt : null,
      vehicle: player?.currentVehicle ? this.vehicles.getHudView(player) : null,
      enemies: minimapEnemies,
      interactables,
      markers,
      perfFps,
      perfMs,
      perfDrawCalls: renderInfo.render.calls,
      perfTriangles: renderInfo.render.triangles,
      lowHP: player ? player.alive && player.health <= 35 : false,
      extractedUnlocked: this.extractedUnlocked,
      uiBlocked: this.uiBlocked,
    });
  }

  // -------------------------------------------------------------------------
  // Per-frame simulation helpers
  // -------------------------------------------------------------------------

  private updateLowHp(dt: number, player: Player): void {
    const target = player.alive ? THREE.MathUtils.clamp((38 - player.health) / 30, 0, 1) : 1;
    this.lowHpBlend += (target - this.lowHpBlend) * Math.min(1, dt * 4.5);
    this.post.setLowHP(this.lowHpBlend);
    const low = player.alive && player.health <= 35;
    if (low !== this.lowHpAudio) {
      this.lowHpAudio = low;
      this.audio.setLowHP(low);
    }
  }

  private updateSprintNoise(dt: number): void {
    const player = this.player;
    if (!player || player.currentVehicle) return;
    if (player.sprinting && player.grounded) {
      this.footstepNoiseTimer -= dt;
      if (this.footstepNoiseTimer <= 0) {
        this.footstepNoiseTimer = 0.42;
        this.enemies.alertNoise(player.position, 7.5);
      }
    } else {
      this.footstepNoiseTimer = 0;
    }
  }

  private updateAdaptive(rawMs: number): void {
    const settings = this.settings.data;
    if (settings.quality !== 'auto' || this.state !== 'playing' || this.uiBlocked) return;
    this.adaptiveTimer += rawMs / 1000;
    this.adaptiveFrames += 1;
    this.adaptiveFrameTime += rawMs;
    if (this.adaptiveTimer < 1.6) return;
    const avgMs = this.adaptiveFrameTime / Math.max(1, this.adaptiveFrames);
    this.adaptiveTimer = 0;
    this.adaptiveFrames = 0;
    this.adaptiveFrameTime = 0;
    let next = this.adaptiveScale;
    if (avgMs > 24 && next > 0.62) next = Math.max(0.62, next - 0.09);
    else if (avgMs < 15.5 && next < 1) next = Math.min(1, next + 0.05);
    if (Math.abs(next - this.adaptiveScale) > 0.001) {
      this.adaptiveScale = next;
      this.applyAutoResolution();
    }
  }

  private applyAutoResolution(): void {
    const data = this.settings.data;
    if (data.quality !== 'auto') return;
    const scale = THREE.MathUtils.clamp(data.resolutionScale * this.adaptiveScale, 0.5, 1.25);
    this.engine.setResolutionScale(scale);
    this.post.setSize(
      Math.max(1, window.innerWidth),
      Math.max(1, window.innerHeight),
      this.engine.renderer.getPixelRatio(),
    );
  }

  private updateTitleCamera(elapsed: number): void {
    const camera = this.engine.camera;
    const angle = elapsed * 0.045 + 0.35;
    const radius = 62;
    const cx = 2;
    const cz = 2;
    camera.position.set(
      cx + Math.cos(angle) * radius,
      25 + Math.sin(elapsed * 0.12) * 3.2,
      cz + Math.sin(angle) * radius,
    );
    camera.lookAt(
      cx + Math.cos(angle + 1.2) * 6,
      6.5 + Math.sin(elapsed * 0.2) * 1.2,
      cz + Math.sin(angle + 1.2) * 6,
    );
  }

  // -------------------------------------------------------------------------
  // Run lifecycle
  // -------------------------------------------------------------------------

  private cleanupRun(): void {
    this.input.clearMouseButtons();
    this.input.keys.clear();
    this.input.setMobileMove(0, 0);
    this.input.mobile.fire = false;
    this.input.mobile.aim = false;
    this.audio.setLowHP(false);
    this.lowHpAudio = false;
    if (this.player?.currentVehicle) this.vehicles.exit(this.player, true);
    this.vehicles.releaseAll();

    if (this.weapons) {
      this.weapons.dispose();
      this.weapons = null;
    }
    if (this.player) {
      this.player.dispose();
      this.player = null;
    }
    this.enemies.clearAll();

    for (const grenade of this.grenades) {
      grenade.active = false;
      grenade.mesh.visible = false;
    }
    for (const spark of this.sparks) {
      spark.active = false;
      spark.sprite.visible = false;
      spark.material.opacity = 0;
    }
    for (const fx of this.explosions) {
      fx.active = false;
      fx.sprite.visible = false;
      fx.light.visible = false;
      fx.light.intensity = 0;
    }

    this.currentInteractable = null;
    this.currentPrompt = null;
    this.defenseQueue = [];
    this.lowHpBlend = 0;
    this.hudAccum = 0;
    this.post.setLowHP(0);

    const camera = this.engine.camera;
    camera.position.set(0, 1.7, 70);
    camera.rotation.set(0, 0, 0);
    camera.fov = this.settings.data.fov;
    camera.updateProjectionMatrix();
  }

  private resetMapState(): void {
    for (const item of [...this.map.getInteractables()]) {
      if (item.dynamic) this.map.removeInteractable(item.id);
    }
    for (const init of this.initialInteractables) {
      this.map.setInteractableActive(init.id, init.active);
    }
  }

  private endRun(outcome: 'death' | 'extract'): void {
    if (this.state !== 'playing') return;
    this.state = 'gameover';
    if (this.player?.currentVehicle) this.vehicles.exit(this.player, true);
    this.input.exitPointerLock();
    this.input.clearMouseButtons();
    this.input.keys.clear();
    this.audio.setLowHP(false);
    this.audio.setVehicleState(null);
    this.lowHpAudio = false;
    this.post.setLowHP(0);

    if (outcome === 'extract') this.objectivesCompleted += 1;
    const accuracy =
      this.shotsFired > 0 ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100)) : 0;
    this.profile.stats.runs += 1;
    this.profile.stats.kills += this.kills;
    this.profile.stats.headshots += this.headshots;
    if (outcome === 'extract') this.profile.stats.extractions += 1;
    this.profile.stats.bestWave = Math.max(this.profile.stats.bestWave, this.wavesCleared);
    saveProfile(this.profile);

    const summary: RunSummary = {
      mode: this.mode,
      outcome,
      runTime: this.runTime,
      kills: this.kills,
      headshots: this.headshots,
      wavesCleared: this.wavesCleared,
      salvageEarned: this.runSalvage,
      objectivesCompleted: this.objectivesCompleted,
      bossKilled: this.bossWasKilled,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      accuracy,
      profileSalvage: this.profile.salvage,
      bestWave: this.profile.stats.bestWave,
    };

    if (outcome === 'death') {
      this.hooks.onBanner?.('BẠN ĐÃ GỤC NGÃ', 'Màn đêm phố cũ nhấn chìm tất cả...', 'danger');
    }
    this.emitHud();
    this.hooks.onSummary?.(summary);
    this.hooks.onStateChange?.('gameover');
  }

  // -------------------------------------------------------------------------
  // Main loop
  // -------------------------------------------------------------------------

  private frame = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.frame);
    const now = performance.now();
    let dt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(dt, 0.05);
    this.elapsed += dt;
    this.frameCounter += 1;

    const rawMs = dt * 1000;
    this.msSmooth += (rawMs - this.msSmooth) * 0.08;
    this.fpsSmooth = 1000 / Math.max(1, this.msSmooth);
    this.updateAdaptive(rawMs);

    const settings = this.settings.data;
    const player = this.player;
    const weapons = this.weapons;
    const input = this.input;

    if (this.state === 'playing') {
      if (player && weapons && !this.uiBlocked) {
        if (input.wasPressed('Escape') && now >= this.escapeGuardUntil) {
          this.pause();
        }
        if (this.state === 'playing') {
          if (input.wasPressed('KeyM')) this.openTacticalMap();
        }
        if (this.state === 'playing' && !this.uiBlocked) {
          const driving = player.currentVehicle !== null;
          let exitedVehicle = false;
          if (input.wasPressed('KeyH')) {
            if (driving) this.vehicles.horn(player);
            else this.hooks.onToggleHud?.();
          }
          if (input.wasPressed('KeyF')) {
            if (driving) this.vehicles.toggleHeadlights(player);
            else {
              player.toggleFlashlight();
              this.audio.interact();
            }
          }
          if (input.wasPressed('KeyQ')) {
            if (!player.useMedkit() && player.medkits <= 0) this.audio.empty();
          }
          if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
          if (input.wasPressed('KeyV')) {
            if (driving) this.vehicles.toggleCamera();
            else this.tryMelee();
          }
          if (input.wasPressed('KeyC') && driving) this.vehicles.toggleCamera();
          if (input.wasPressed('KeyG')) {
            if (driving) this.vehicles.horn(player);
            else this.tryThrowGrenade();
          }
          if (driving && input.wasPressed('KeyE')) {
            exitedVehicle = this.vehicles.exit(player);
          }

          player.update(dt, this.elapsed, settings);
          this.post.setAiming(player.aiming);
          this.post.setSprint(player.sprinting);

          if (player.alive) {
            this.vehicles.update(dt, this.elapsed, settings, player, input);
            weapons.update(dt, this.elapsed, settings);
            if (this.state === 'playing') {
              this.updateInteractionPrompt();
              // The same E key-down that just got the driver out must not
              // immediately re-seat them into the vehicle they left behind.
              if (this.currentInteractable && input.wasPressed('KeyE') && !exitedVehicle) {
                const target = this.currentInteractable;
                this.interact(target);
              }
            }
            if (this.state === 'playing' && !this.uiBlocked && player.alive) {
              this.enemies.update(dt, this.elapsed, player, settings);
              this.updateGrenades(dt);
              this.updateFx(dt);
              this.runTime += dt;
              if (this.mode === 'survival') this.updateSurvivalAmbience(dt);
              else this.updateDefense(dt);
              this.updateSprintNoise(dt);
              this.updateLowHp(dt, player);
            } else {
              this.updateFx(dt * 0.35);
            }
          } else {
            this.updateFx(dt * 0.35);
          }
        }
      } else if (this.uiBlocked) {
        this.currentPrompt = null;
      }
    } else if (this.state === 'title') {
      this.updateTitleCamera(this.elapsed);
    } else if (this.state === 'gameover' && player && !player.alive) {
      // Keep the death camera settling while the summary is shown.
      player.update(dt, this.elapsed, settings);
      this.updateFx(dt * 0.4);
    }

    this.weather.update(dt, this.elapsed, this.engine.camera, settings);
    this.map.update(dt, this.elapsed);
    this.engine.update(dt, this.elapsed);
    this.post.update(dt, this.elapsed);

    this.hudAccum += dt;
    this.engine.renderer.info.reset();
    this.post.render();

    const wantHud = this.state === 'playing' || this.state === 'paused' || this.state === 'gameover';
    if (wantHud && this.hudAccum >= 0.033) {
      this.hudAccum = 0;
      this.emitHud();
    }
    input.endFrame();
  };

  // -------------------------------------------------------------------------
  // Teardown
  // -------------------------------------------------------------------------

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.unsubscribeSettings();
    for (const [type, listener] of this.windowListeners) {
      window.removeEventListener(type, listener);
    }
    this.windowListeners.length = 0;

    this.cleanupRun();
    this.weapons?.dispose();
    this.player?.dispose();
    this.weapons = null;
    this.player = null;
    this.vehicles.dispose();
    this.enemies.dispose();
    this.weather.dispose();
    this.map.dispose();
    this.input.dispose();
    this.post.dispose();
    this.engine.dispose();
    this.audio.dispose();

    for (const geometry of this.poolGeometries) geometry.dispose();
    for (const material of this.poolMaterials) material.dispose();
    this.poolGeometries.length = 0;
    this.poolMaterials.length = 0;
    for (const spark of this.sparks) spark.material.dispose();
    for (const fx of this.explosions) fx.material.dispose();
    this.sparks.length = 0;
    this.explosions.length = 0;
    this.grenades.length = 0;
  }
}

function easeOutQuad(t: number): number {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return 1 - (1 - x) * (1 - x);
}
