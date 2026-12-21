import type {
  Game,
  GameMode,
  GameState,
  HudSnapshot,
  RunSummary,
  ToastTone,
} from '../game/Game';
import type { SettingsStore } from '../game/Settings';
import {
  ATTACHMENT_CATEGORIES,
  CATEGORY_LABELS,
  WEAPON_BASES,
  WEAPON_IDS,
  getAttachment,
  type AttachmentCategory,
  type EquippedAttachments,
  type WeaponId,
} from '../game/WeaponData';
import { MinimapRenderer } from './Minimap';
import { GunsmithPanel } from './GunsmithPanel';
import { SettingsPanel } from './SettingsPanel';
import { UI_TEMPLATE } from './template';

interface CompassPoint {
  deg: number;
  short: string;
  name: string;
}

const COMPASS_POINTS: CompassPoint[] = [
  { deg: 0, short: 'B', name: 'BẮC' },
  { deg: 45, short: 'ĐB', name: 'ĐÔNG BẮC' },
  { deg: 90, short: 'Đ', name: 'ĐÔNG' },
  { deg: 135, short: 'ĐN', name: 'ĐÔNG NAM' },
  { deg: 180, short: 'N', name: 'NAM' },
  { deg: 225, short: 'TN', name: 'TÂY NAM' },
  { deg: 270, short: 'T', name: 'TÂY' },
  { deg: 315, short: 'TB', name: 'TÂY BẮC' },
];

const COMPASS_PX_PER_DEG = 3.6;

const ATTACHMENT_SHORT: Record<AttachmentCategory, string> = {
  optic: 'KÍNH',
  muzzle: 'NÒNG',
  underbarrel: 'DƯỚI',
  magazine: 'BĂNG',
  skin: 'SƠN',
};

const MODE_KEY = 'black-rain-mode-v1';

type HoldAction = 'fire' | 'aim' | 'reload' | 'heal' | 'interact' | 'sprint';

interface UiElements {
  title: HTMLElement;
  titleSalvage: HTMLElement;
  titleKills: HTMLElement;
  titleBestWave: HTMLElement;
  titleExtractions: HTMLElement;
  titleModeNote: HTMLElement;
  btnStart: HTMLButtonElement;
  btnGunsmith: HTMLButtonElement;
  btnSettings: HTMLButtonElement;
  modeCards: HTMLButtonElement[];

  hud: HTMLElement;
  lowHpFx: HTMLElement;
  perfOverlay: HTMLElement;
  perfText: HTMLElement;
  zoneChip: HTMLElement;
  zoneName: HTMLElement;
  zoneSub: HTMLElement;
  zoneDanger: HTMLElement;
  objectivePanel: HTMLElement;
  objStep: HTMLElement;
  objOptional: HTMLElement;
  objTitle: HTMLElement;
  objDesc: HTMLElement;
  objProgress: HTMLElement;
  objDist: HTMLElement;
  defensePanel: HTMLElement;
  defBoss: HTMLElement;
  defWave: HTMLElement;
  defPhase: HTMLElement;
  defTimer: HTMLElement;
  defRemaining: HTMLElement;
  defAlive: HTMLElement;
  compassWindow: HTMLElement;
  compassStrip: HTMLElement;
  compassDir: HTMLElement;
  compassDeg: HTMLElement;
  bossBar: HTMLElement;
  bossName: HTMLElement;
  bossEnraged: HTMLElement;
  bossHpText: HTMLElement;
  bossFill: HTMLElement;
  banner: HTMLElement;
  bannerTitle: HTMLElement;
  bannerSub: HTMLElement;
  hudMinimap: HTMLCanvasElement;
  toastStack: HTMLElement;
  healthBar: HTMLElement;
  healthFill: HTMLElement;
  healthText: HTMLElement;
  staminaBar: HTMLElement;
  staminaFill: HTMLElement;
  staminaText: HTMLElement;
  medkitCount: HTMLElement;
  grenadeCount: HTMLElement;
  salvageRun: HTMLElement;
  salvageTotal: HTMLElement;
  moveState: HTMLElement;
  weaponQuickState: HTMLElement;
  weaponName: HTMLElement;
  weaponSub: HTMLElement;
  fireModeText: HTMLElement;
  ammoBox: HTMLElement;
  ammoMag: HTMLElement;
  ammoReserve: HTMLElement;
  reloadWrap: HTMLElement;
  reloadLabel: HTMLElement;
  reloadPct: HTMLElement;
  reloadFill: HTMLElement;
  weaponTags: HTMLElement;
  attachmentsList: HTMLElement;
  weaponSlots: HTMLElement;
  crosshair: HTMLElement;
  hitmarker: HTMLElement;
  interactPrompt: HTMLElement;
  promptKey: HTMLElement;
  promptTitle: HTMLElement;
  promptSub: HTMLElement;
  lockHint: HTMLElement;
  vehicleHud: HTMLElement;
  vehName: HTMLElement;
  vehSpeedWrap: HTMLElement;
  vehSpeed: HTMLElement;
  vehHpBar: HTMLElement;
  vehHpFill: HTMLElement;
  vehHpText: HTMLElement;
  vehFuelBar: HTMLElement;
  vehFuelFill: HTMLElement;
  vehFuelText: HTMLElement;
  vehView: HTMLElement;
  vehLights: HTMLElement;
  vehNitro: HTMLElement;
  vehBrake: HTMLElement;
  vehExitText: HTMLElement;
  mobileControls: HTMLElement;
  mobileJoystick: HTMLElement;
  mobileKnob: HTMLElement;
  mobileHealCount: HTMLElement;
  mobileCrouchBtn: HTMLButtonElement;

  pause: HTMLElement;
  pauseMode: HTMLElement;
  pauseZone: HTMLElement;
  pauseTime: HTMLElement;
  pauseKills: HTMLElement;
  pauseSalvage: HTMLElement;
  btnResume: HTMLButtonElement;
  btnPauseSettings: HTMLButtonElement;
  btnPauseRestart: HTMLButtonElement;
  btnPauseTitle: HTMLButtonElement;

  summary: HTMLElement;
  summarySeal: HTMLElement;
  summaryMode: HTMLElement;
  summaryTitle: HTMLElement;
  summarySub: HTMLElement;
  summaryStats: HTMLElement;
  summarySalvage: HTMLElement;
  btnSummaryGunsmith: HTMLButtonElement;
  btnSummaryTitle: HTMLButtonElement;
  btnSummaryRestart: HTMLButtonElement;

  tactical: HTMLElement;
  tacticalClose: HTMLButtonElement;
  tacticalCanvas: HTMLCanvasElement;
  tacticalObjective: HTMLElement;
  tacticalZones: HTMLElement;

  gunsmithRoot: HTMLElement;
  settingsRoot: HTMLElement;
}

function byId<T extends HTMLElement = HTMLElement>(root: ParentNode, id: string): T {
  const el = root.querySelector<T>(`#${id}`);
  if (!el) throw new Error(`UI markup is missing #${id}`);
  return el;
}

function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
}

function formatTriangles(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(0)}K`;
  return String(Math.max(0, Math.round(count)));
}

function formatNumber(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString('vi-VN');
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Root UI controller: title screen, HUD, pause, summary, tactical map, toasts,
 * banners, mobile touch controls and the wiring between Game hooks and all
 * overlay panels (gunsmith + settings).
 */
export class UI {
  private readonly game: Game;
  private readonly settings: SettingsStore;
  private readonly root: HTMLElement;
  private readonly els: UiElements;
  private readonly minimap: MinimapRenderer;
  private readonly gunsmith: GunsmithPanel;
  private readonly settingsPanel: SettingsPanel;

  private currentState: GameState = 'title';
  private selectedMode: GameMode = 'survival';
  private latestHud: HudSnapshot | null = null;
  private pendingSummary: RunSummary | null = null;
  private hudHidden = false;
  private tacticalOpen = false;
  private disposed = false;

  private bannerTimer = 0;
  private hitmarkerTimer = 0;
  private readonly toastTimers = new Set<number>();

  private lastWeaponId: WeaponId | '' = '';
  private lastAttachmentSig = '';
  private lastWeaponTagSig = '';
  private lastReloading = false;

  private readonly isTouch: boolean;
  private mobileCrouch = false;
  private joystickPointerId: number | null = null;

  private readonly handleKeyDownBound: (event: KeyboardEvent) => void;
  private readonly handleTitleClickBound: () => void;

  constructor(game: Game, settings: SettingsStore, root: HTMLElement) {
    this.game = game;
    this.settings = settings;
    this.root = root;
    this.isTouch = game.input.isTouchDevice;
    if (this.isTouch) document.body.classList.add('is-touch');

    this.root.innerHTML = UI_TEMPLATE;
    this.els = this.cacheElements();
    this.minimap = new MinimapRenderer(game.map.getMinimapData());

    this.gunsmith = new GunsmithPanel(this.els.gunsmithRoot, game, (source) => this.onGunsmithClosed(source));
    this.settingsPanel = new SettingsPanel(this.els.settingsRoot, settings, () => this.onSettingsClosed());

    this.game.hooks = {
      onStateChange: (state) => this.handleStateChange(state),
      onHud: (hud) => this.handleHud(hud),
      onSummary: (summary) => this.handleSummary(summary),
      onToast: (message, tone) => this.pushToast(message, tone),
      onBanner: (title, subtitle, tone) => this.showBanner(title, subtitle, tone),
      onHitmarker: (headshot, killed) => this.showHitmarker(headshot, killed),
      onOpenTacticalMap: () => this.openTactical(),
      onOpenGunsmith: (source) => this.openGunsmith(source),
      onToggleHud: () => this.toggleHud(),
    };

    this.buildCompass();
    this.buildWeaponSlots();
    this.buildTacticalZones();
    this.buildTitleStats();
    this.bindTitleEvents();
    this.bindOverlayEvents();
    this.bindPointerLock();
    this.bindMobileControls();

    this.handleKeyDownBound = (event) => this.handleKeyDown(event);
    window.addEventListener('keydown', this.handleKeyDownBound);
    this.handleTitleClickBound = () => {
      void this.game.audio.unlock();
    };
    this.els.title.addEventListener('click', this.handleTitleClickBound);

    this.selectedMode = this.loadSavedMode();
    this.setSelectedMode(this.selectedMode, false);
    this.refreshTitleProfile();
    this.applyState('title');
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener('keydown', this.handleKeyDownBound);
    this.els.title.removeEventListener('click', this.handleTitleClickBound);
    window.clearTimeout(this.bannerTimer);
    window.clearTimeout(this.hitmarkerTimer);
    this.clearToasts();
    this.gunsmith.dispose();
    this.settingsPanel.dispose();
  }

  // -------------------------------------------------------------------------
  // DOM lookup
  // -------------------------------------------------------------------------

  private cacheElements(): UiElements {
    const r = this.root;
    const modeCards = Array.from(r.querySelectorAll<HTMLButtonElement>('.mode-card'));
    return {
      title: byId(r, 'screen-title'),
      titleSalvage: byId(r, 'title-salvage'),
      titleKills: byId(r, 'title-kills'),
      titleBestWave: byId(r, 'title-best-wave'),
      titleExtractions: byId(r, 'title-extractions'),
      titleModeNote: byId(r, 'title-mode-note'),
      btnStart: byId<HTMLButtonElement>(r, 'btn-start'),
      btnGunsmith: byId<HTMLButtonElement>(r, 'btn-gunsmith'),
      btnSettings: byId<HTMLButtonElement>(r, 'btn-settings'),
      modeCards,

      hud: byId(r, 'screen-hud'),
      lowHpFx: byId(r, 'low-hp-fx'),
      perfOverlay: byId(r, 'perf-overlay'),
      perfText: byId(r, 'perf-text'),
      zoneChip: byId(r, 'zone-chip'),
      zoneName: byId(r, 'zone-name'),
      zoneSub: byId(r, 'zone-sub'),
      zoneDanger: byId(r, 'zone-danger'),
      objectivePanel: byId(r, 'objective-panel'),
      objStep: byId(r, 'obj-step'),
      objOptional: byId(r, 'obj-optional'),
      objTitle: byId(r, 'obj-title'),
      objDesc: byId(r, 'obj-desc'),
      objProgress: byId(r, 'obj-progress'),
      objDist: byId(r, 'obj-dist'),
      defensePanel: byId(r, 'defense-panel'),
      defBoss: byId(r, 'def-boss'),
      defWave: byId(r, 'def-wave'),
      defPhase: byId(r, 'def-phase'),
      defTimer: byId(r, 'def-timer'),
      defRemaining: byId(r, 'def-remaining'),
      defAlive: byId(r, 'def-alive'),
      compassWindow: byId(r, 'compass-window'),
      compassStrip: byId(r, 'compass-strip'),
      compassDir: byId(r, 'compass-dir'),
      compassDeg: byId(r, 'compass-deg'),
      bossBar: byId(r, 'boss-bar'),
      bossName: byId(r, 'boss-name'),
      bossEnraged: byId(r, 'boss-enraged'),
      bossHpText: byId(r, 'boss-hp-text'),
      bossFill: byId(r, 'boss-fill'),
      banner: byId(r, 'banner'),
      bannerTitle: byId(r, 'banner-title'),
      bannerSub: byId(r, 'banner-sub'),
      hudMinimap: byId<HTMLCanvasElement>(r, 'hud-minimap'),
      toastStack: byId(r, 'toast-stack'),
      healthBar: byId(r, 'health-bar'),
      healthFill: byId(r, 'health-fill'),
      healthText: byId(r, 'health-text'),
      staminaBar: byId(r, 'stamina-bar'),
      staminaFill: byId(r, 'stamina-fill'),
      staminaText: byId(r, 'stamina-text'),
      medkitCount: byId(r, 'medkit-count'),
      grenadeCount: byId(r, 'grenade-count'),
      salvageRun: byId(r, 'salvage-run'),
      salvageTotal: byId(r, 'salvage-total'),
      moveState: byId(r, 'move-state'),
      weaponQuickState: byId(r, 'weapon-quick-state'),
      weaponName: byId(r, 'weapon-name'),
      weaponSub: byId(r, 'weapon-sub'),
      fireModeText: byId(r, 'fire-mode-text'),
      ammoBox: byId(r, 'ammo-box'),
      ammoMag: byId(r, 'ammo-mag'),
      ammoReserve: byId(r, 'ammo-reserve'),
      reloadWrap: byId(r, 'reload-wrap'),
      reloadLabel: byId(r, 'reload-label'),
      reloadPct: byId(r, 'reload-pct'),
      reloadFill: byId(r, 'reload-fill'),
      weaponTags: byId(r, 'weapon-tags'),
      attachmentsList: byId(r, 'attachments-list'),
      weaponSlots: byId(r, 'weapon-slots'),
      crosshair: byId(r, 'crosshair'),
      hitmarker: byId(r, 'hitmarker'),
      interactPrompt: byId(r, 'interact-prompt'),
      promptKey: byId(r, 'prompt-key'),
      promptTitle: byId(r, 'prompt-title'),
      promptSub: byId(r, 'prompt-sub'),
      lockHint: byId(r, 'lock-hint'),
      vehicleHud: byId(r, 'vehicle-hud'),
      vehName: byId(r, 'veh-name'),
      vehSpeedWrap: byId(r, 'veh-speed-wrap'),
      vehSpeed: byId(r, 'veh-speed'),
      vehHpBar: byId(r, 'veh-hp-bar'),
      vehHpFill: byId(r, 'veh-hp-fill'),
      vehHpText: byId(r, 'veh-hp-text'),
      vehFuelBar: byId(r, 'veh-fuel-bar'),
      vehFuelFill: byId(r, 'veh-fuel-fill'),
      vehFuelText: byId(r, 'veh-fuel-text'),
      vehView: byId(r, 'veh-view'),
      vehLights: byId(r, 'veh-lights'),
      vehNitro: byId(r, 'veh-nitro'),
      vehBrake: byId(r, 'veh-brake'),
      vehExitText: byId(r, 'veh-exit-text'),
      mobileControls: byId(r, 'mobile-controls'),
      mobileJoystick: byId(r, 'mobile-joystick'),
      mobileKnob: byId(r, 'mobile-knob'),
      mobileHealCount: byId(r, 'mobile-heal-count'),
      mobileCrouchBtn: byId<HTMLButtonElement>(r, 'mobile-crouch-btn'),

      pause: byId(r, 'screen-pause'),
      pauseMode: byId(r, 'pause-mode'),
      pauseZone: byId(r, 'pause-zone'),
      pauseTime: byId(r, 'pause-time'),
      pauseKills: byId(r, 'pause-kills'),
      pauseSalvage: byId(r, 'pause-salvage'),
      btnResume: byId<HTMLButtonElement>(r, 'btn-resume'),
      btnPauseSettings: byId<HTMLButtonElement>(r, 'btn-pause-settings'),
      btnPauseRestart: byId<HTMLButtonElement>(r, 'btn-pause-restart'),
      btnPauseTitle: byId<HTMLButtonElement>(r, 'btn-pause-title'),

      summary: byId(r, 'screen-summary'),
      summarySeal: byId(r, 'summary-seal'),
      summaryMode: byId(r, 'summary-mode'),
      summaryTitle: byId(r, 'summary-title'),
      summarySub: byId(r, 'summary-sub'),
      summaryStats: byId(r, 'summary-stats'),
      summarySalvage: byId(r, 'summary-salvage'),
      btnSummaryGunsmith: byId<HTMLButtonElement>(r, 'btn-summary-gunsmith'),
      btnSummaryTitle: byId<HTMLButtonElement>(r, 'btn-summary-title'),
      btnSummaryRestart: byId<HTMLButtonElement>(r, 'btn-summary-restart'),

      tactical: byId(r, 'screen-tactical'),
      tacticalClose: byId<HTMLButtonElement>(r, 'tactical-close'),
      tacticalCanvas: byId<HTMLCanvasElement>(r, 'tactical-canvas'),
      tacticalObjective: byId(r, 'tactical-objective'),
      tacticalZones: byId(r, 'tactical-zones'),

      gunsmithRoot: byId(r, 'screen-gunsmith'),
      settingsRoot: byId(r, 'screen-settings'),
    };
  }

  // -------------------------------------------------------------------------
  // Setup helpers
  // -------------------------------------------------------------------------

  private buildCompass(): void {
    const parts: string[] = [];
    for (let deg = 0; deg <= 1080; deg += 15) {
      const norm = ((deg % 360) + 360) % 360;
      const point = COMPASS_POINTS.find((item) => item.deg === norm);
      let cls = 'compass-tick minor';
      let label = '';
      if (point) {
        cls = norm % 90 === 0 ? 'compass-tick cardinal' : 'compass-tick inter';
        label = point.short;
      } else if (norm % 30 === 0) {
        cls = 'compass-tick numbered';
        label = String(norm);
      }
      parts.push(
        `<span class="${cls}" style="left:${(deg * COMPASS_PX_PER_DEG).toFixed(1)}px">${
          label ? `<i>${label}</i>` : ''
        }</span>`,
      );
    }
    this.els.compassStrip.innerHTML = parts.join('');
  }

  private buildWeaponSlots(): void {
    this.els.weaponSlots.innerHTML = WEAPON_IDS.map((id, index) => {
      const base = WEAPON_BASES[id];
      return `<button type="button" class="weapon-slot" data-slot="${index}" data-weapon="${id}" title="${base.name} — ${base.subtitle}">
        <span class="slot-key">${index + 1}</span>
        <span class="slot-name">${base.name}</span>
      </button>`;
    }).join('');
    this.els.weaponSlots.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest('button[data-slot]') as HTMLButtonElement | null;
      if (!button) return;
      const index = Number(button.dataset.slot);
      if (Number.isFinite(index) && index >= 0 && index < WEAPON_IDS.length) {
        this.game.input.simulatePress(`Digit${index + 1}`);
      }
    });
  }

  private buildTacticalZones(): void {
    const data = this.game.map.getMinimapData();
    this.els.tacticalZones.innerHTML = `<div class="panel-kicker">KHU VỰC</div>${data.zones
      .filter((zone) => zone.id !== 'outer')
      .map(
        (zone) => `<div class="tactical-zone-row" style="--zc:${zone.color}">
          <i></i>
          <div><strong>${zone.name}</strong><span>${zone.danger} · ${zone.subtitle}</span></div>
        </div>`,
      )
      .join('')}`;
  }

  private buildTitleStats(): void {
    for (const card of this.els.modeCards) {
      card.addEventListener('click', () => {
        const mode = card.dataset.mode;
        if (mode === 'survival' || mode === 'defense') {
          this.setSelectedMode(mode, true);
        }
      });
    }
  }

  private bindTitleEvents(): void {
    this.els.btnStart.addEventListener('click', () => this.startRun(this.selectedMode));
    this.els.btnGunsmith.addEventListener('click', () => {
      void this.game.audio.unlock();
      this.openGunsmith('title');
    });
    this.els.btnSettings.addEventListener('click', () => {
      void this.game.audio.unlock();
      this.openSettings();
    });
  }

  private bindOverlayEvents(): void {
    // Pause menu
    this.els.btnResume.addEventListener('click', () => this.resumeGame());
    this.els.btnPauseSettings.addEventListener('click', () => this.openSettings());
    this.els.btnPauseRestart.addEventListener('click', () => this.restartRun());
    this.els.btnPauseTitle.addEventListener('click', () => this.goToTitle());

    // Summary
    this.els.btnSummaryRestart.addEventListener('click', () => this.restartRun());
    this.els.btnSummaryTitle.addEventListener('click', () => this.goToTitle());
    this.els.btnSummaryGunsmith.addEventListener('click', () => {
      void this.game.audio.unlock();
      this.openGunsmith('title');
    });

    // Tactical map
    this.els.tacticalClose.addEventListener('click', () => this.closeTactical());
    this.els.tactical.addEventListener('click', (event) => {
      if (event.target === this.els.tactical) this.closeTactical();
    });
  }

  private bindPointerLock(): void {
    const input = this.game.input;
    const previous = input.onPointerLockChange;
    input.onPointerLockChange = (locked: boolean) => {
      previous?.(locked);
      this.updateLockHint();
    };
  }

  // -------------------------------------------------------------------------
  // Title helpers
  // -------------------------------------------------------------------------

  private loadSavedMode(): GameMode {
    try {
      const raw = localStorage.getItem(MODE_KEY);
      if (raw === 'defense') return 'defense';
    } catch {
      /* localStorage may be blocked in private mode. */
    }
    return 'survival';
  }

  private setSelectedMode(mode: GameMode, save: boolean): void {
    this.selectedMode = mode;
    for (const card of this.els.modeCards) {
      const active = card.dataset.mode === mode;
      card.classList.toggle('selected', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    this.els.titleModeNote.textContent =
      mode === 'survival'
        ? 'SINH TỒN MỞ · KHU CÁCH LY SỐ 7'
        : 'CỐ THỦ ĐỢT QUÁI · TRẠM QUÂN Y';
    this.els.btnStart.classList.toggle('mode-defense', mode === 'defense');
    if (save) {
      try {
        localStorage.setItem(MODE_KEY, mode);
      } catch {
        /* ignore storage errors */
      }
      void this.game.audio.unlock().then(() => {
        if (this.currentState === 'title') this.game.audio.interact();
      });
    }
  }

  private refreshTitleProfile(): void {
    const profile = this.game.profile;
    this.els.titleSalvage.textContent = formatNumber(profile.salvage);
    this.els.titleKills.textContent = formatNumber(profile.stats.kills);
    this.els.titleBestWave.textContent = formatNumber(profile.stats.bestWave);
    this.els.titleExtractions.textContent = formatNumber(profile.stats.extractions);
  }

  // -------------------------------------------------------------------------
  // Game hooks: state / summary / toasts / banners / hitmarker
  // -------------------------------------------------------------------------

  private handleStateChange(state: GameState): void {
    if (this.disposed) return;
    this.applyState(state);
  }

  private applyState(state: GameState): void {
    const prev = this.currentState;
    this.currentState = state;

    // Close transient overlays that never survive a state transition.
    if (this.settingsPanel.isOpen) this.settingsPanel.close();
    if (this.gunsmith.isOpen) this.gunsmith.close(true);
    if (this.tacticalOpen) {
      this.tacticalOpen = false;
      this.els.tactical.hidden = true;
    }

    this.els.title.hidden = state !== 'title';
    this.els.pause.hidden = state !== 'paused';
    this.els.hud.hidden = state === 'title';
    if (state !== 'gameover') this.els.summary.hidden = true;

    if (state === 'title') {
      this.resetMobileInputs();
      this.hudHidden = false;
      this.els.hud.classList.remove('hud-hidden');
      this.els.lowHpFx.classList.remove('active');
      this.hideBanner();
      this.clearToasts();
      this.refreshTitleProfile();
      this.setSelectedMode(this.selectedMode, false);
      document.body.classList.remove('in-game');
      this.latestHud = null;
    } else if (state === 'playing') {
      if (prev !== 'paused') {
        this.hudHidden = false;
        this.els.hud.classList.remove('hud-hidden');
      }
      this.resetHitmarker();
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
      document.body.classList.add('in-game');
      if (prev === 'playing') this.resetMobileInputs();
    } else if (state === 'paused') {
      this.fillPauseMeta();
      this.resetMobileInputs();
      document.body.classList.remove('in-game');
      this.els.lowHpFx.classList.remove('active');
    } else if (state === 'gameover') {
      const summary = this.pendingSummary;
      if (summary) this.renderSummary(summary);
      this.els.summary.hidden = false;
      this.hudHidden = false;
      this.els.hud.classList.remove('hud-hidden');
      this.resetMobileInputs();
      this.els.lowHpFx.classList.remove('active');
      document.body.classList.remove('in-game');
    }
    this.updateLockHint();
  }

  private handleSummary(summary: RunSummary): void {
    this.pendingSummary = summary;
    this.renderSummary(summary);
  }

  private renderSummary(summary: RunSummary): void {
    const extracted = summary.outcome === 'extract';
    const modeLabel = summary.mode === 'survival' ? 'SINH TỒN MỞ' : 'CỐ THỦ ĐỢT QUÁI';
    this.els.summary.classList.toggle('extracted', extracted);
    this.els.summary.classList.toggle('dead', !extracted);
    this.els.summarySeal.textContent = extracted ? '✓' : '✕';
    this.els.summaryMode.textContent = `${modeLabel} · ${extracted ? 'DI TẢN THÀNH CÔNG' : 'KẾT THÚC LƯỢT'}`;
    this.els.summaryTitle.textContent = extracted ? 'DI TẢN THÀNH CÔNG' : 'BẠN ĐÃ GỤC NGÃ';
    this.els.summarySub.textContent = extracted
      ? 'Trực thăng tác chiến đã đưa bạn rời khỏi khu cách ly. Mưa vẫn rơi trên thành phố, nhưng bạn đã sống sót qua đêm nay.'
      : 'Màn đêm phố cũ nhấn chìm tất cả... Nhưng phế liệu bạn kiếm được vẫn được giữ lại cho lần trở lại.';

    const headPct = summary.kills > 0 ? Math.round((summary.headshots / summary.kills) * 100) : 0;
    const cards: Array<[string, string, string]> = [
      ['THỜI GIAN SỐNG SÓT', formatTime(summary.runTime), 'Đồng hồ đêm phố cũ'],
      ['HẠ GỤC', formatNumber(summary.kills), `${formatNumber(summary.headshots)} phát bắn đầu (${headPct}%)`],
      ['ĐỘ CHÍNH XÁC', `${summary.accuracy}%`, `${formatNumber(summary.shotsHit)} trúng / ${formatNumber(summary.shotsFired)} phát`],
    ];
    if (summary.mode === 'survival') {
      cards.push(
        ['MỤC TIÊU HOÀN THÀNH', `${summary.objectivesCompleted}`, 'Chuỗi nhiệm vụ sinh tồn'],
        ['CHỈ HUY ĐỘT BIẾN', summary.bossKilled ? 'ĐÃ HẠ GỤC' : 'CHƯA HẠ', summary.bossKilled ? 'Chiến công hiếm có' : 'Vẫn còn lang thang ngoài kia'],
      );
    } else {
      cards.push(
        ['ĐỢT ĐÃ VƯỢT QUA', formatNumber(summary.wavesCleared), `Kỷ lục cá nhân: đợt ${summary.bestWave}`],
        ['ĐỢT TRÙM', summary.wavesCleared >= 5 ? `ĐÃ QUA ĐỢT ${Math.floor(summary.wavesCleared / 5) * 5}` : 'CHƯA CHẠM', 'Mỗi 5 đợt xuất hiện một Chỉ Huy Đột Biến'],
      );
    }
    cards.push(['PHẾ LIỆU KIẾM ĐƯỢC', `+${formatNumber(summary.salvageEarned)}`, 'Dùng để mua phụ kiện tại Trạm Trang Bị']);

    this.els.summaryStats.innerHTML = cards
      .map(
        ([label, value, sub]) => `<div class="summary-stat">
          <span class="summary-stat-label">${label}</span>
          <strong class="summary-stat-value">${value}</strong>
          <span class="summary-stat-sub">${sub}</span>
        </div>`,
      )
      .join('');
    this.els.summarySalvage.textContent = formatNumber(summary.profileSalvage);
  }

  private pushToast(message: string, tone: ToastTone): void {
    if (this.disposed || this.game.state !== 'playing') return;
    const stack = this.els.toastStack;
    while (stack.children.length >= 5) stack.firstElementChild?.remove();
    const toast = document.createElement('div');
    toast.className = `toast glass-panel ${tone}`;
    const dot = document.createElement('span');
    dot.className = 'toast-dot';
    const text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = message;
    toast.append(dot, text);
    stack.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    const timer = window.setTimeout(() => {
      toast.classList.remove('show');
      window.setTimeout(() => toast.remove(), 280);
      this.toastTimers.delete(timer);
    }, 4300);
    this.toastTimers.add(timer);
  }

  private clearToasts(): void {
    for (const timer of this.toastTimers) window.clearTimeout(timer);
    this.toastTimers.clear();
    this.els.toastStack.replaceChildren();
  }

  private showBanner(title: string, subtitle: string, tone: ToastTone): void {
    if (this.disposed) return;
    window.clearTimeout(this.bannerTimer);
    const banner = this.els.banner;
    banner.className = `banner ${tone}`;
    banner.hidden = false;
    this.els.bannerTitle.textContent = title;
    this.els.bannerSub.textContent = subtitle;
    void banner.offsetWidth;
    banner.classList.add('show');
    this.bannerTimer = window.setTimeout(() => {
      banner.classList.remove('show');
      this.bannerTimer = window.setTimeout(() => {
        banner.hidden = true;
      }, 420);
    }, 4600);
  }

  private hideBanner(): void {
    window.clearTimeout(this.bannerTimer);
    const banner = this.els.banner;
    if (!banner) return;
    banner.classList.remove('show');
    banner.hidden = true;
  }

  private showHitmarker(headshot: boolean, killed: boolean): void {
    if (this.disposed) return;
    const el = this.els.hitmarker;
    window.clearTimeout(this.hitmarkerTimer);
    el.classList.remove('show', 'headshot', 'killed');
    void el.offsetWidth;
    el.classList.toggle('headshot', headshot);
    el.classList.toggle('killed', killed);
    el.classList.add('show');
    this.hitmarkerTimer = window.setTimeout(() => {
      el.classList.remove('show');
    }, killed ? 260 : 170);
  }

  private resetHitmarker(): void {
    window.clearTimeout(this.hitmarkerTimer);
    this.els.hitmarker.classList.remove('show', 'headshot', 'killed');
  }

  private toggleHud(): void {
    if (this.game.state !== 'playing' || this.game.isUiBlocked) return;
    this.hudHidden = !this.hudHidden;
    this.els.hud.classList.toggle('hud-hidden', this.hudHidden);
  }

  // -------------------------------------------------------------------------
  // Run controls
  // -------------------------------------------------------------------------

  private prepareRunStart(): void {
    this.clearToasts();
    this.hideBanner();
    this.resetHitmarker();
    this.hudHidden = false;
    this.els.hud.classList.remove('hud-hidden');
    this.resetMobileInputs();
  }

  private startRun(mode: GameMode): void {
    void this.game.audio.unlock();
    this.prepareRunStart();
    this.game.startRun(mode);
  }

  private restartRun(): void {
    void this.game.audio.unlock();
    this.prepareRunStart();
    this.game.restart();
  }

  private resumeGame(): void {
    if (this.game.state !== 'paused') return;
    void this.game.audio.unlock();
    this.game.resume();
  }

  private goToTitle(): void {
    this.hideBanner();
    this.clearToasts();
    this.game.showTitle();
  }

  private fillPauseMeta(): void {
    const hud = this.latestHud;
    const mode = hud?.mode ?? this.game.mode;
    this.els.pauseMode.textContent = mode === 'survival' ? 'SINH TỒN MỞ' : 'CỐ THỦ ĐỢT QUÁI';
    this.els.pauseZone.textContent = hud?.zoneName ?? '—';
    this.els.pauseTime.textContent = formatTime(hud?.runTime ?? 0);
    this.els.pauseKills.textContent = formatNumber(hud?.kills ?? 0);
    this.els.pauseSalvage.textContent = `+${formatNumber(hud?.runSalvage ?? 0)}`;
  }

  // -------------------------------------------------------------------------
  // Modals: settings, gunsmith, tactical map
  // -------------------------------------------------------------------------

  private openSettings(): void {
    this.settingsPanel.open();
  }

  private onSettingsClosed(): void {
    this.updateLockHint();
  }

  private openGunsmith(source: 'title' | 'armory'): void {
    this.gunsmith.open(source);
    this.updateLockHint();
  }

  private onGunsmithClosed(source: 'title' | 'armory'): void {
    this.game.handleGunsmithClosed(source);
    if (this.currentState === 'title' || this.currentState === 'gameover') this.refreshTitleProfile();
    if (this.currentState === 'playing' && this.latestHud) this.updateHudDom(this.latestHud);
    this.updateLockHint();
  }

  private openTactical(): void {
    if (this.tacticalOpen) return;
    this.tacticalOpen = true;
    this.els.tactical.hidden = false;
    this.renderTacticalChrome();
    if (this.latestHud) {
      this.minimap.draw(this.els.tacticalCanvas, this.latestHud, {
        tactical: true,
        time: performance.now() / 1000,
      });
    }
    this.updateLockHint();
  }

  private closeTactical(): void {
    if (!this.tacticalOpen) return;
    this.tacticalOpen = false;
    this.els.tactical.hidden = true;
    this.game.closeBlockingModal();
    this.updateLockHint();
  }

  private renderTacticalChrome(): void {
    const box = this.els.tacticalObjective;
    box.replaceChildren();
    const hud = this.latestHud;
    const kicker = document.createElement('div');
    kicker.className = 'panel-kicker';
    kicker.textContent = 'NHIỆM VỤ HIỆN TẠI';
    box.appendChild(kicker);

    const title = document.createElement('h3');
    title.className = 'tactical-obj-title';
    const desc = document.createElement('p');
    desc.className = 'tactical-obj-desc';
    const progress = document.createElement('div');
    progress.className = 'tactical-obj-progress';

    if (hud?.objective) {
      title.textContent = hud.objective.title;
      desc.textContent = hud.objective.description;
      progress.textContent = `BƯỚC ${hud.objective.step} · ${hud.objective.progress}`;
    } else if (hud?.defense) {
      title.textContent = `CỐ THỦ — ĐỢT ${hud.defense.wave}`;
      desc.textContent =
        hud.defense.phase === 'combat'
          ? 'Bảo vệ Trạm Quân Y và tiêu diệt toàn bộ quái vật trong đợt.'
          : 'Tận dụng thời gian nghỉ để nhặt hòm tiếp tế và nạp lại đạn dược.';
      progress.textContent = `${hud.defense.phaseLabel} · Còn lại ${hud.defense.remaining} · Đang sống ${hud.defense.enemiesAlive}`;
    } else {
      title.textContent = 'ĐANG TRONG KHU CÁCH LY';
      desc.textContent = 'Tiếp tục chiến đấu và sống sót qua đêm phố cũ.';
      progress.textContent = '—';
    }
    box.append(title, desc, progress);
  }

  // -------------------------------------------------------------------------
  // Keyboard handling for overlays (Game handles Esc while playing)
  // -------------------------------------------------------------------------

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.disposed) return;
    const code = event.code;
    if (event.repeat) return;

    if (this.settingsPanel.isOpen) {
      if (code === 'Escape') {
        event.preventDefault();
        this.game.input.clearPressed('Escape');
        this.settingsPanel.close();
      }
      return;
    }

    if (this.gunsmith.isOpen) {
      if (code === 'Escape') {
        event.preventDefault();
        this.game.input.clearPressed('Escape');
        this.gunsmith.close();
      }
      return;
    }

    if (this.tacticalOpen) {
      if (code === 'Escape' || code === 'KeyM') {
        event.preventDefault();
        this.game.input.clearPressed(code);
        this.closeTactical();
      }
      return;
    }

    if (this.game.state === 'paused' && code === 'Escape') {
      event.preventDefault();
      this.game.input.clearPressed('Escape');
      this.resumeGame();
      return;
    }

    // Convenience shortcuts: Enter starts from the title screen or restarts after a run.
    if (code === 'Enter' || code === 'NumpadEnter') {
      const active = document.activeElement;
      const focusedControl = active instanceof HTMLButtonElement || active instanceof HTMLInputElement;
      if (focusedControl) return;
      if (this.currentState === 'title') {
        event.preventDefault();
        this.game.input.clearPressed('Enter');
        this.startRun(this.selectedMode);
      } else if (this.currentState === 'gameover' && !this.els.summary.hidden) {
        event.preventDefault();
        this.game.input.clearPressed('Enter');
        this.restartRun();
      }
    }
  }

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------

  private handleHud(hud: HudSnapshot): void {
    if (this.disposed) return;
    this.latestHud = hud;
    if (this.currentState === 'title') return;

    const time = performance.now() / 1000;
    if (this.tacticalOpen) {
      this.minimap.draw(this.els.tacticalCanvas, hud, { tactical: true, time });
    }
    if (this.currentState === 'playing' || this.currentState === 'paused' || this.currentState === 'gameover') {
      this.updateHudDom(hud);
      this.minimap.draw(this.els.hudMinimap, hud, { tactical: false, time });
    }
  }

  private setText(el: HTMLElement, value: string): void {
    if (el.textContent !== value) el.textContent = value;
  }

  private updateHudDom(hud: HudSnapshot): void {
    const els = this.els;
    const playing = this.currentState === 'playing';

    // Low health vignette
    els.lowHpFx.classList.toggle('active', playing && hud.lowHP && !this.hudHidden);

    // Zone chip
    els.zoneChip.style.setProperty('--zone-color', hud.zoneColor);
    els.zoneChip.classList.toggle('safe', hud.zoneDanger === 'AN TOÀN');
    this.setText(els.zoneName, hud.zoneName);
    this.setText(els.zoneSub, hud.zoneSubtitle);
    this.setText(els.zoneDanger, hud.zoneDanger);

    // Performance overlay
    const showPerf = this.settings.get().showPerf;
    els.perfOverlay.hidden = !showPerf;
    if (showPerf) {
      this.setText(
        els.perfText,
        `FPS ${hud.perfFps} · ${hud.perfMs.toFixed(1)} ms · ${hud.perfDrawCalls} draw · ${formatTriangles(hud.perfTriangles)} tris`,
      );
      els.perfOverlay.classList.toggle('warn', hud.perfFps < 40);
    }

    // Objective / defense panels
    const objective = hud.mode === 'survival' ? hud.objective : null;
    const defense = hud.mode === 'defense' ? hud.defense : null;
    els.objectivePanel.hidden = !objective;
    els.defensePanel.hidden = !defense;
    if (objective) {
      this.setText(els.objStep, `BƯỚC ${objective.step}`);
      els.objOptional.hidden = !objective.optional;
      this.setText(els.objTitle, objective.title);
      this.setText(els.objDesc, objective.description);
      this.setText(els.objProgress, objective.progress);
      if (objective.markerX !== null && objective.markerZ !== null) {
        const dist = Math.hypot(hud.x - objective.markerX, hud.z - objective.markerZ);
        this.setText(els.objDist, `CÁCH ${Math.round(dist)}M · ${objective.markerLabel}`);
      } else {
        this.setText(els.objDist, '');
      }
      els.objectivePanel.classList.toggle('optional', objective.optional);
    }
    if (defense) {
      this.setText(els.defWave, String(defense.wave));
      this.setText(els.defPhase, defense.phaseLabel);
      this.setText(els.defTimer, formatClock(defense.timer));
      this.setText(els.defRemaining, String(defense.remaining));
      this.setText(els.defAlive, String(defense.enemiesAlive));
      els.defBoss.hidden = !defense.bossWave;
      els.defensePanel.classList.toggle('combat', defense.phase === 'combat');
      els.defensePanel.classList.toggle('boss-wave', defense.bossWave);
    }

    // Boss bar
    if (hud.boss) {
      els.bossBar.hidden = false;
      els.bossBar.classList.toggle('enraged', hud.boss.enraged);
      this.setText(els.bossName, hud.boss.name);
      els.bossEnraged.hidden = !hud.boss.enraged;
      this.setText(els.bossHpText, `${formatNumber(Math.ceil(hud.boss.health))} / ${formatNumber(hud.boss.maxHealth)}`);
      const ratio = clamp01(hud.boss.health / Math.max(1, hud.boss.maxHealth));
      els.bossFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    } else {
      els.bossBar.hidden = true;
    }

    // Compass
    const heading = (((-hud.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const h2 = heading + 360;
    const half = els.compassWindow.clientWidth / 2 || 170;
    els.compassStrip.style.transform = `translate3d(${(half - h2 * COMPASS_PX_PER_DEG).toFixed(2)}px, 0, 0)`;
    const point = COMPASS_POINTS[Math.round(heading / 45) % COMPASS_POINTS.length];
    this.setText(els.compassDir, point.name);
    this.setText(els.compassDeg, `${String(Math.round(heading) % 360).padStart(3, '0')}°`);

    // Vitals
    const healthPct = clamp01(hud.health / Math.max(1, hud.maxHealth)) * 100;
    els.healthFill.style.width = `${healthPct.toFixed(1)}%`;
    this.setText(els.healthText, `${Math.ceil(hud.health)} / ${Math.round(hud.maxHealth)}`);
    els.healthBar.classList.toggle('low', hud.health <= 35);
    els.healthBar.classList.toggle('mid', hud.health > 35 && hud.health <= 65);

    const staminaPct = clamp01(hud.stamina / Math.max(1, hud.maxStamina)) * 100;
    els.staminaFill.style.width = `${staminaPct.toFixed(1)}%`;
    this.setText(els.staminaText, String(Math.round(hud.stamina)));
    els.staminaBar.classList.toggle('low', hud.staminaLow);

    this.setText(els.medkitCount, String(hud.medkits));
    this.setText(els.grenadeCount, String(hud.grenades));
    this.setText(els.mobileHealCount, String(hud.medkits));
    this.setText(els.salvageRun, `+${formatNumber(hud.runSalvage)}`);
    this.setText(els.salvageTotal, `/ ${formatNumber(hud.salvage)}`);

    let moveText = 'ĐỨNG';
    if (hud.sprinting) moveText = 'CHẠY NƯỚC RÚT';
    else if (hud.crouching) moveText = 'ĐANG NGỒI';
    else if (hud.staminaLow) moveText = 'HỤT THỂ LỰC';
    this.setText(els.moveState, moveText);
    els.moveState.classList.toggle('active', hud.sprinting || hud.crouching);

    // Weapon panel
    const weapon = hud.weapon;
    if (weapon) {
      this.setText(els.weaponName, weapon.weaponName);
      this.setText(els.weaponSub, weapon.subtitle);
      this.setText(els.weaponQuickState, weapon.weaponName);
      this.setText(els.fireModeText, weapon.fireModeLabel);
      this.setText(els.ammoMag, String(weapon.ammoInMag));
      this.setText(els.ammoReserve, String(weapon.reserve));
      const lowAmmo = weapon.ammoInMag <= Math.max(1, Math.floor(weapon.magSize * 0.25));
      els.ammoBox.classList.toggle('low', lowAmmo);
      els.ammoBox.classList.toggle('reloading', weapon.reloading);
      els.ammoBox.classList.toggle('empty', weapon.ammoInMag === 0);

      if (weapon.reloading !== this.lastReloading) {
        this.lastReloading = weapon.reloading;
        els.reloadWrap.hidden = !weapon.reloading;
      }
      if (weapon.reloading) {
        const pct = Math.round(clamp01(weapon.reloadProgress) * 100);
        this.setText(els.reloadLabel, weapon.reloadLabel || 'ĐANG NẠP ĐẠN');
        this.setText(els.reloadPct, `${pct}%`);
        els.reloadFill.style.width = `${pct}%`;
      }

      const tagSig = `${weapon.suppressed ? 1 : 0}${weapon.laser ? 1 : 0}${weapon.reloading ? 1 : 0}`;
      if (tagSig !== this.lastWeaponTagSig) {
        this.lastWeaponTagSig = tagSig;
        const tags: string[] = [];
        if (weapon.suppressed) tags.push('<span class="wtag supp">GIẢM THANH</span>');
        if (weapon.laser) tags.push('<span class="wtag laser">LASER</span>');
        if (!weapon.suppressed && !weapon.laser) tags.push('<span class="wtag default">CHUẨN</span>');
        els.weaponTags.innerHTML = tags.join('');
      }

      const attSig = `${weapon.weaponId}|${JSON.stringify(weapon.equipped)}`;
      if (attSig !== this.lastAttachmentSig) {
        this.lastAttachmentSig = attSig;
        this.updateAttachmentBadges(weapon.weaponId, weapon.equipped);
      }

      if (weapon.weaponId !== this.lastWeaponId) {
        this.lastWeaponId = weapon.weaponId;
        this.updateWeaponSlotActive(weapon.weaponId);
      }

      // Crosshair spread responds to ADS blend and weapon type.
      const baseGap =
        weapon.weaponId === 'm870' ? 17 : weapon.weaponId === 'mpv9' ? 12 : weapon.weaponId === 'k54' ? 9 : 10;
      const gap = baseGap * (1 - weapon.ads * 0.55);
      els.crosshair.style.setProperty('--gap', `${gap.toFixed(1)}px`);
      els.crosshair.classList.toggle('ads', weapon.ads > 0.55);
      els.crosshair.classList.toggle('disabled', !this.settings.get().crosshair);
    }

    // Driving HUD
    const vehicle = hud.vehicle;
    els.hud.classList.toggle('driving', vehicle !== null);
    els.vehicleHud.hidden = vehicle === null;
    if (vehicle) {
      els.vehicleHud.classList.toggle('wrecked', vehicle.wrecked);
      els.vehicleHud.classList.toggle('nitro-on', vehicle.nitro);
      this.setText(els.vehName, vehicle.label.toUpperCase());
      this.setText(els.vehSpeed, String(Math.max(0, vehicle.speedKmh)));
      els.vehSpeedWrap.classList.toggle('fast', vehicle.speedKmh >= 55);
      els.vehSpeedWrap.classList.toggle('nitro', vehicle.nitro);
      const hpRatio = clamp01(vehicle.hp / Math.max(1, vehicle.maxHp));
      els.vehHpFill.style.width = `${(hpRatio * 100).toFixed(1)}%`;
      els.vehHpBar.classList.toggle('low', hpRatio <= 0.3);
      els.vehHpBar.classList.toggle('mid', hpRatio > 0.3 && hpRatio <= 0.6);
      this.setText(els.vehHpText, `${vehicle.hp}/${vehicle.maxHp}`);
      const fuelRatio = clamp01(vehicle.fuel / 100);
      els.vehFuelFill.style.width = `${(fuelRatio * 100).toFixed(1)}%`;
      els.vehFuelBar.classList.toggle('low', fuelRatio <= 0.2);
      this.setText(els.vehFuelText, `${vehicle.fuel}%`);
      this.setText(els.vehView, vehicle.firstPerson ? 'GÓC NHÌN: TRONG XE' : 'GÓC NHÌN: SAU XE');
      this.setText(els.vehLights, vehicle.headlightsOn ? 'ĐÈN PHA: BẬT' : 'ĐÈN PHA: TẮT');
      els.vehLights.classList.toggle('off', !vehicle.headlightsOn);
      els.vehNitro.hidden = !vehicle.nitro;
      els.vehBrake.hidden = !vehicle.handbrake;
      this.setText(els.vehExitText, vehicle.canExit ? 'Xuống xe' : 'Giảm tốc để xuống');
      els.vehExitText.classList.toggle('warn', !vehicle.canExit);
      this.setText(els.mobileCrouchBtn, 'GÓC NHÌN');
    } else {
      this.setText(els.mobileCrouchBtn, 'NGỒI');
    }

    // Interaction prompt
    const showPrompt = playing && !hud.uiBlocked && hud.prompt !== null;
    els.interactPrompt.hidden = !showPrompt;
    if (showPrompt && hud.prompt) {
      const prompt = hud.prompt;
      els.interactPrompt.className = `interact-prompt glass-panel tone-${prompt.tone}`;
      this.setText(els.promptKey, prompt.key);
      this.setText(els.promptTitle, prompt.title);
      this.setText(els.promptSub, prompt.subtitle);
    }

    this.updateLockHint();
  }

  private updateAttachmentBadges(weaponId: WeaponId, equipped: EquippedAttachments): void {
    void weaponId;
    this.els.attachmentsList.innerHTML = ATTACHMENT_CATEGORIES.map((category) => {
      const def = getAttachment(equipped[category]);
      const name = def ? def.name : 'Trống';
      const title = def ? `${CATEGORY_LABELS[category]}: ${def.name}` : `${CATEGORY_LABELS[category]}: chưa lắp`;
      return `<span class="att-badge ${def ? 'filled' : ''}" title="${title}">
        <small>${ATTACHMENT_SHORT[category]}</small>
        <strong>${name}</strong>
      </span>`;
    }).join('');
  }

  private updateWeaponSlotActive(weaponId: WeaponId): void {
    const slots = this.els.weaponSlots.querySelectorAll<HTMLButtonElement>('.weapon-slot');
    slots.forEach((slot) => {
      const active = slot.dataset.weapon === weaponId;
      slot.classList.toggle('active', active);
      slot.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  private updateLockHint(): void {
    if (!this.els) return;
    const shouldShow =
      this.currentState === 'playing' &&
      !this.game.isUiBlocked &&
      !this.isTouch &&
      !this.game.input.pointerLocked &&
      !this.gunsmith.isOpen &&
      !this.tacticalOpen &&
      !this.settingsPanel.isOpen;
    this.els.lockHint.hidden = !shouldShow;
  }

  // -------------------------------------------------------------------------
  // Mobile touch controls
  // -------------------------------------------------------------------------

  private bindMobileControls(): void {
    const joy = this.els.mobileJoystick;
    joy.addEventListener('pointerdown', (event) => {
      if (this.joystickPointerId !== null) return;
      this.joystickPointerId = event.pointerId;
      try {
        joy.setPointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
      joy.classList.add('active');
      this.updateJoystick(event);
      event.preventDefault();
    });
    joy.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.joystickPointerId) return;
      this.updateJoystick(event);
      event.preventDefault();
    });
    const releaseJoy = (event: PointerEvent): void => {
      if (event.pointerId !== this.joystickPointerId) return;
      this.joystickPointerId = null;
      joy.classList.remove('active');
      this.els.mobileKnob.style.transform = 'translate(-50%, -50%)';
      this.game.input.setMobileMove(0, 0);
    };
    joy.addEventListener('pointerup', releaseJoy);
    joy.addEventListener('pointercancel', releaseJoy);
    joy.addEventListener('lostpointercapture', releaseJoy);

    // One-shot keys (flashlight, melee, grenade, fire-mode)
    this.els.mobileControls.querySelectorAll<HTMLButtonElement>('[data-press]').forEach((button) => {
      const code = button.dataset.press;
      if (!code) return;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        this.game.input.simulatePress(code);
        button.classList.add('pressed');
        this.vibrate(8);
      });
      const release = (): void => button.classList.remove('pressed');
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('pointerleave', release);
    });

    // Hold / toggle / tap actions
    this.els.mobileControls.querySelectorAll<HTMLButtonElement>('[data-mobile]').forEach((button) => {
      const action = button.dataset.mobile;
      if (!action) return;

      if (action === 'crouch') {
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          if (this.latestHud?.vehicle) {
            this.game.input.simulatePress('KeyC');
            button.classList.add('pressed');
            window.setTimeout(() => button.classList.remove('pressed'), 140);
            this.vibrate(8);
            return;
          }
          this.mobileCrouch = !this.mobileCrouch;
          button.classList.toggle('active', this.mobileCrouch);
          this.game.input.setMobileButton('crouch', this.mobileCrouch);
          this.vibrate(8);
        });
        return;
      }

      if (action === 'jump' || action === 'swap') {
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          button.classList.add('pressed');
          this.vibrate(8);
          if (action === 'jump') {
            this.game.input.simulatePress('Space');
          } else {
            this.cycleWeaponForTouch();
          }
        });
        const releaseTap = (): void => button.classList.remove('pressed');
        button.addEventListener('pointerup', releaseTap);
        button.addEventListener('pointercancel', releaseTap);
        button.addEventListener('pointerleave', releaseTap);
        return;
      }

      if (action === 'fire' || action === 'aim' || action === 'reload' || action === 'heal' || action === 'interact' || action === 'sprint') {
        const holdAction: HoldAction = action;
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          try {
            button.setPointerCapture(event.pointerId);
          } catch {
            /* ignore */
          }
          button.classList.add('active');
          this.game.input.setMobileButton(holdAction, true);
          this.vibrate(holdAction === 'fire' ? 6 : 10);
        });
        const releaseHold = (): void => {
          button.classList.remove('active');
          this.game.input.setMobileButton(holdAction, false);
        };
        button.addEventListener('pointerup', releaseHold);
        button.addEventListener('pointercancel', releaseHold);
        button.addEventListener('lostpointercapture', releaseHold);
      }
    });
  }

  private updateJoystick(event: PointerEvent): void {
    const joy = this.els.mobileJoystick;
    const rect = joy.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.max(24, rect.width * 0.34);
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const length = Math.hypot(dx, dy);
    if (length > radius) {
      dx = (dx / length) * radius;
      dy = (dy / length) * radius;
    }
    this.els.mobileKnob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
    let moveX = dx / radius;
    let moveY = -dy / radius;
    const mag = Math.hypot(moveX, moveY);
    if (mag < 0.14) {
      moveX = 0;
      moveY = 0;
    } else if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }
    this.game.input.setMobileMove(moveX, moveY);
  }

  private cycleWeaponForTouch(): void {
    const current = this.latestHud?.weapon?.weaponId ?? 'stv380';
    const index = WEAPON_IDS.indexOf(current);
    const nextIndex = (index + 1) % WEAPON_IDS.length;
    this.game.input.simulatePress(`Digit${nextIndex + 1}`);
  }

  private resetMobileInputs(): void {
    this.joystickPointerId = null;
    this.mobileCrouch = false;
    const input = this.game.input;
    input.setMobileMove(0, 0);
    input.setMobileButton('fire', false);
    input.setMobileButton('aim', false);
    input.setMobileButton('reload', false);
    input.setMobileButton('heal', false);
    input.setMobileButton('interact', false);
    input.setMobileButton('sprint', false);
    input.setMobileButton('crouch', false);
    this.els.mobileKnob.style.transform = 'translate(-50%, -50%)';
    this.els.mobileControls.querySelectorAll<HTMLButtonElement>('.mobile-btn').forEach((button) => {
      if (button.dataset.mobile !== 'crouch') button.classList.remove('active', 'pressed');
      else button.classList.remove('active');
    });
  }

  private vibrate(ms: number): void {
    try {
      if (this.isTouch && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
    } catch {
      /* Vibration is optional. */
    }
  }
}
