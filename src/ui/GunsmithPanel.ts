import type { Game } from '../game/Game';
import {
  ATTACHMENT_CATEGORIES,
  CATEGORY_LABELS,
  WEAPON_BASES,
  WEAPON_IDS,
  computeWeaponStats,
  getAttachment,
  getAttachmentsByCategory,
  type AttachmentCategory,
  type AttachmentDef,
  type AttachmentEffects,
  type EquippedAttachments,
  type WeaponId,
  type WeaponLoadout,
  type WeaponStats,
} from '../game/WeaponData';
import type { WeaponSoundKind } from '../game/AudioManager';
import { GunsmithPreview } from './GunsmithPreview';

const CATEGORY_CODES: Record<AttachmentCategory, string> = {
  optic: 'OP',
  muzzle: 'MZ',
  underbarrel: 'UB',
  magazine: 'MG',
  skin: 'SK',
};

const SOUND_LABELS: Record<WeaponSoundKind, string> = {
  rifle: 'SÚNG TRƯỜNG',
  shotgun: 'SHOTGUN',
  smg: 'TIỂU LIÊN',
  pistol: 'SÚNG NGẮN',
};

interface StatMetric {
  label: string;
  cur: number;
  base: number;
  display: (value: number) => string;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function requireEl<T extends HTMLElement>(root: ParentNode, id: string): T {
  const el = root.querySelector<T>(`#${id}`);
  if (!el) throw new Error(`Gunsmith markup is missing #${id}`);
  return el;
}

function formatPercentMult(value: number): string {
  const delta = Math.round((value - 1) * 100);
  return `${delta > 0 ? '+' : ''}${delta}%`;
}

/** Turns attachment effects into human-readable Vietnamese chips with good/bad colouring. */
function describeEffects(effects: AttachmentEffects): string {
  const chips: string[] = [];
  const add = (text: string, good: boolean): void => {
    chips.push(`<span class="fx-chip ${good ? 'good' : 'bad'}">${text}</span>`);
  };
  if (effects.damageMult !== undefined) add(`Sát thương ${formatPercentMult(effects.damageMult)}`, effects.damageMult >= 1);
  if (effects.spreadHipMult !== undefined) add(`Tản hông ${formatPercentMult(effects.spreadHipMult)}`, effects.spreadHipMult <= 1);
  if (effects.spreadAdsMult !== undefined) add(`Tản ADS ${formatPercentMult(effects.spreadAdsMult)}`, effects.spreadAdsMult <= 1);
  if (effects.recoilMult !== undefined) add(`Độ giật ${formatPercentMult(effects.recoilMult)}`, effects.recoilMult <= 1);
  if (effects.adsZoomMult !== undefined) add(`Phóng đại ${formatPercentMult(effects.adsZoomMult)}`, effects.adsZoomMult >= 1);
  if (effects.adsSpeedMult !== undefined) add(`Vào ngắm ${formatPercentMult(effects.adsSpeedMult)}`, effects.adsSpeedMult >= 1);
  if (effects.reloadMult !== undefined) add(`Thời gian nạp ${formatPercentMult(effects.reloadMult)}`, effects.reloadMult <= 1);
  if (effects.magMult !== undefined) add(`Băng đạn ${formatPercentMult(effects.magMult)}`, effects.magMult >= 1);
  if (effects.reserveBonus !== undefined) add(`Dự trữ +${effects.reserveBonus}`, effects.reserveBonus > 0);
  if (effects.rangeMult !== undefined) add(`Tầm xa ${formatPercentMult(effects.rangeMult)}`, effects.rangeMult >= 1);
  if (effects.moveMult !== undefined) add(`Cơ động ${formatPercentMult(effects.moveMult)}`, effects.moveMult >= 1);
  if (effects.suppressed) add('Giảm thanh', true);
  if (effects.laser) add('Laser hồng ngoại', true);
  if (chips.length === 0) chips.push('<span class="fx-chip neutral">Không đổi thông số</span>');
  return chips.join('');
}

/**
 * Full gunsmith screen: weapon picker, 5 attachment categories, 3D turntable
 * preview, stat comparison bars, sound profile and localStorage persistence.
 */
export class GunsmithPanel {
  isOpen = false;

  private readonly root: HTMLElement;
  private readonly game: Game;
  private readonly onClosed: (source: 'title' | 'armory') => void;
  private readonly preview: GunsmithPreview | null = null;

  private readonly salvageEl: HTMLElement;
  private readonly weaponTabsEl: HTMLElement;
  private readonly catsEl: HTMLElement;
  private readonly catNameEl: HTMLElement;
  private readonly catCountEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly weaponSubEl: HTMLElement;
  private readonly weaponNameEl: HTMLElement;
  private readonly weaponDescEl: HTMLElement;
  private readonly statsBarsEl: HTMLElement;
  private readonly soundTagsEl: HTMLElement;
  private readonly noiseTextEl: HTMLElement;
  private readonly noiseFillEl: HTMLElement;
  private readonly loadoutSummaryEl: HTMLElement;
  private readonly noticeEl: HTMLElement;
  private readonly testFireBtn: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;

  private source: 'title' | 'armory' = 'title';
  private weaponId: WeaponId = 'stv380';
  private category: AttachmentCategory = 'optic';
  private noticeTimer = 0;

  constructor(root: HTMLElement, game: Game, onClosed: (source: 'title' | 'armory') => void) {
    this.root = root;
    this.game = game;
    this.onClosed = onClosed;

    this.salvageEl = requireEl(root, 'gs-salvage');
    this.weaponTabsEl = requireEl(root, 'gs-weapon-tabs');
    this.catsEl = requireEl(root, 'gs-cats');
    this.catNameEl = requireEl(root, 'gs-cat-name');
    this.catCountEl = requireEl(root, 'gs-cat-count');
    this.listEl = requireEl(root, 'gs-attachment-list');
    this.weaponSubEl = requireEl(root, 'gs-weapon-sub');
    this.weaponNameEl = requireEl(root, 'gs-weapon-name');
    this.weaponDescEl = requireEl(root, 'gs-weapon-desc');
    this.statsBarsEl = requireEl(root, 'gs-stats-bars');
    this.soundTagsEl = requireEl(root, 'gs-sound-tags');
    this.noiseTextEl = requireEl(root, 'gs-noise-text');
    this.noiseFillEl = requireEl(root, 'gs-noise-fill');
    this.loadoutSummaryEl = requireEl(root, 'gs-loadout-summary');
    this.noticeEl = requireEl(root, 'gs-notice');
    this.testFireBtn = requireEl<HTMLButtonElement>(root, 'gs-test-fire');
    this.closeBtn = requireEl<HTMLButtonElement>(root, 'gs-close');

    const canvas = requireEl<HTMLCanvasElement>(root, 'gs-preview-canvas');
    try {
      this.preview = new GunsmithPreview(canvas);
    } catch (error) {
      console.warn('[Gunsmith] Unable to start the 3D preview renderer.', error);
      const wrap = canvas.parentElement;
      if (wrap) {
        canvas.hidden = true;
        const fallback = document.createElement('div');
        fallback.className = 'gs-preview-fallback';
        fallback.textContent = 'Không thể khởi tạo 3D preview trên thiết bị này — thông số và phụ kiện vẫn hoạt động bình thường.';
        wrap.appendChild(fallback);
      }
    }

    this.renderWeaponTabs();
    this.bindEvents();
  }

  open(source: 'title' | 'armory'): void {
    this.source = source;
    if (source === 'armory' && this.game.weapons) {
      this.weaponId = this.game.weapons.getCurrentWeapon();
    }
    const categories = getAttachmentsByCategory(this.category, this.weaponId);
    if (categories.length === 0) this.category = 'optic';

    this.isOpen = true;
    this.hideNotice();
    this.root.hidden = false;
    void this.game.audio.unlock();
    this.refreshAll();
    this.preview?.open();
  }

  /** Closes the gunsmith. When `silent` is true the game is not notified (state change cleanup). */
  close(silent = false): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.hideNotice();
    this.preview?.close();
    this.root.hidden = true;
    if (!silent) this.onClosed(this.source);
  }

  dispose(): void {
    window.clearTimeout(this.noticeTimer);
    this.preview?.dispose();
  }

  // -------------------------------------------------------------------------
  // Events
  // -------------------------------------------------------------------------

  private bindEvents(): void {
    this.closeBtn.addEventListener('click', () => this.close());

    this.weaponTabsEl.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest('button[data-weapon]') as HTMLButtonElement | null;
      if (!button) return;
      const next = button.dataset.weapon as WeaponId | undefined;
      if (!next || !WEAPON_IDS.includes(next) || next === this.weaponId) return;
      this.weaponId = next;
      this.playSound('switch');
      this.hideNotice();
      this.refreshAll();
    });

    this.catsEl.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest('button[data-cat]') as HTMLButtonElement | null;
      if (!button) return;
      const next = button.dataset.cat as AttachmentCategory | undefined;
      if (!next || !ATTACHMENT_CATEGORIES.includes(next) || next === this.category) return;
      this.category = next;
      this.hideNotice();
      this.renderCategories();
      this.renderAttachmentList();
    });

    this.listEl.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest('button[data-action]') as HTMLButtonElement | null;
      if (!button || button.disabled) return;
      const action = button.dataset.action;
      const id = button.dataset.id;
      if (!action || !id) return;
      this.handleAttachmentAction(action, id);
    });

    this.testFireBtn.addEventListener('click', () => {
      const base = WEAPON_BASES[this.weaponId];
      const stats = computeWeaponStats(this.weaponId, this.game.profile.weapons[this.weaponId].equipped);
      this.testFireBtn.classList.remove('firing');
      void this.testFireBtn.offsetWidth;
      this.testFireBtn.classList.add('firing');
      window.setTimeout(() => this.testFireBtn.classList.remove('firing'), 220);
      void this.game.audio.unlock().then(() => {
        this.game.audio.playShot(base.sound, stats.suppressed);
      });
    });
  }

  private handleAttachmentAction(action: string, id: string): void {
    const def = getAttachment(id);
    if (!def || def.category !== this.category) return;
    const loadout = this.game.profile.weapons[this.weaponId];
    const owned = loadout.owned.includes(id);

    if (action === 'buy') {
      this.buyAttachment(def, loadout);
      return;
    }

    if (action === 'equip') {
      if (!owned) {
        this.buyAttachment(def, loadout);
        return;
      }
      if (loadout.equipped[def.category] === def.id) return;
      loadout.equipped[def.category] = def.id;
      this.game.persistProfile();
      this.playSound('equip');
      this.setNotice(`Đã lắp ${def.name}.`, 'good');
      this.refreshAll();
      return;
    }

    if (action === 'unequip') {
      if (def.category === 'skin') return;
      if (loadout.equipped[def.category] !== def.id) return;
      delete loadout.equipped[def.category];
      this.game.persistProfile();
      this.playSound('unequip');
      this.setNotice(`Đã tháo ${def.name}.`, 'info');
      this.refreshAll();
    }
  }

  private buyAttachment(def: AttachmentDef, loadout: WeaponLoadout): void {
    const profile = this.game.profile;
    if (profile.salvage < def.cost) {
      const missing = def.cost - profile.salvage;
      this.setNotice(`Không đủ phế liệu — còn thiếu ${missing} để mua ${def.name}.`, 'error');
      this.shakeSalvage();
      this.playSound('empty');
      return;
    }
    profile.salvage -= def.cost;
    if (!loadout.owned.includes(def.id)) loadout.owned.push(def.id);
    loadout.equipped[def.category] = def.id;
    this.game.persistProfile();
    this.playSound('buy');
    this.setNotice(`Đã mua & lắp ${def.name} (−${def.cost} phế liệu).`, 'good');
    this.refreshAll();
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  private refreshAll(): void {
    const profile = this.game.profile;
    const loadout = profile.weapons[this.weaponId];
    const equipped: EquippedAttachments = loadout.equipped;
    const base = WEAPON_BASES[this.weaponId];
    const stats = computeWeaponStats(this.weaponId, equipped);

    this.salvageEl.textContent = profile.salvage.toLocaleString('vi-VN');
    this.weaponSubEl.textContent = base.subtitle;
    this.weaponNameEl.textContent = base.name;
    this.weaponDescEl.textContent = base.description;

    this.updateWeaponTabs();
    this.renderCategories();
    this.renderAttachmentList();
    this.renderStats(stats, loadout);
    this.renderSound(stats);
    this.renderLoadoutSummary(loadout);
    this.preview?.setWeapon(this.weaponId, equipped);
  }

  private renderWeaponTabs(): void {
    this.weaponTabsEl.innerHTML = WEAPON_IDS.map((id, index) => {
      const base = WEAPON_BASES[id];
      return `
        <button type="button" class="gs-weapon-tab" data-weapon="${id}">
          <span class="wt-index">${String(index + 1).padStart(2, '0')}</span>
          <span class="wt-text">
            <strong>${base.name}</strong>
            <small>${base.subtitle}</small>
          </span>
          <span class="wt-equipped" data-count="${id}">0/5</span>
        </button>`;
    }).join('');
  }

  private updateWeaponTabs(): void {
    const tabs = this.weaponTabsEl.querySelectorAll<HTMLButtonElement>('.gs-weapon-tab');
    tabs.forEach((tab) => {
      const id = tab.dataset.weapon as WeaponId;
      const active = id === this.weaponId;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-pressed', active ? 'true' : 'false');
      const loadout = this.game.profile.weapons[id];
      const count = ATTACHMENT_CATEGORIES.filter((cat) => Boolean(loadout.equipped[cat])).length;
      const counter = tab.querySelector<HTMLElement>('.wt-equipped');
      if (counter) counter.textContent = `${count}/5`;
    });
  }

  private renderCategories(): void {
    const equipped = this.game.profile.weapons[this.weaponId].equipped;
    this.catsEl.innerHTML = ATTACHMENT_CATEGORIES.map((cat) => {
      const active = cat === this.category;
      const hasItem = Boolean(equipped[cat]);
      return `
        <button type="button" class="gs-cat ${active ? 'active' : ''} ${hasItem ? 'has-item' : ''}" data-cat="${cat}" aria-pressed="${active ? 'true' : 'false'}">
          <span class="cat-code">${CATEGORY_CODES[cat]}</span>
          <span class="cat-label">${CATEGORY_LABELS[cat]}</span>
          <span class="cat-dot" aria-hidden="true"></span>
        </button>`;
    }).join('');
    this.catNameEl.textContent = CATEGORY_LABELS[this.category];
  }

  private renderAttachmentList(): void {
    const loadout = this.game.profile.weapons[this.weaponId];
    const items = getAttachmentsByCategory(this.category, this.weaponId);
    const equippedId = loadout.equipped[this.category];
    const salvage = this.game.profile.salvage;
    const ownedCount = items.filter((item) => loadout.owned.includes(item.id)).length;
    this.catCountEl.textContent = `${ownedCount}/${items.length} ĐÃ SỞ HỮU`;

    this.listEl.innerHTML = items
      .map((def) => {
        const isOwned = loadout.owned.includes(def.id);
        const isEquipped = equippedId === def.id;
        const affordable = salvage >= def.cost;
        const cardClass = isEquipped ? 'equipped' : isOwned ? 'owned' : 'locked';

        let state = '<span class="att-state locked">CHƯA MỞ KHÓA</span>';
        if (isEquipped) state = '<span class="att-state equipped">ĐANG LẮP</span>';
        else if (isOwned) state = '<span class="att-state owned">ĐÃ SỞ HỮU</span>';

        let action = '';
        if (isEquipped) {
          if (def.category === 'skin') {
            action = '<button type="button" class="btn btn-ghost btn-xs" disabled>ĐANG SỬ DỤNG</button>';
          } else {
            action = `<button type="button" class="btn btn-ghost btn-xs" data-action="unequip" data-id="${def.id}">THÁO PHỤ KIỆN</button>`;
          }
        } else if (isOwned) {
          action = `<button type="button" class="btn btn-primary btn-xs" data-action="equip" data-id="${def.id}">LẮP NGAY</button>`;
        } else {
          action = `<button type="button" class="btn btn-buy btn-xs ${affordable ? '' : 'cant'}" data-action="buy" data-id="${def.id}">
            <span class="salvage-dot" aria-hidden="true"></span> MUA · ${def.cost}
          </button>`;
        }

        const costLine = isOwned || def.cost === 0 ? '' : `<span class="att-cost ${affordable ? '' : 'short'}">${affordable ? `Giá ${def.cost} phế liệu` : `Thiếu ${def.cost - salvage} phế liệu`}</span>`;

        return `
          <article class="att-card ${cardClass}" data-id="${def.id}">
            <div class="att-card-head">
              ${state}
              ${costLine}
            </div>
            <h4>${def.name}</h4>
            <p>${def.description}</p>
            <div class="att-fx">${describeEffects(def.effects)}</div>
            <div class="att-card-foot">${action}</div>
          </article>`;
      })
      .join('');
  }

  private renderStats(stats: WeaponStats, loadout: WeaponLoadout): void {
    const baseEquipped: EquippedAttachments = { skin: loadout.equipped.skin ?? 'skin_factory' };
    const base = computeWeaponStats(this.weaponId, baseEquipped);
    const accuracy = (s: WeaponStats): number => 100 / Math.max(0.01, s.spreadHip * 0.55 + s.spreadAds * 0.45);
    const control = (s: WeaponStats): number => 100 / Math.max(0.01, (s.recoilV + s.recoilH) / 2);

    const metrics: StatMetric[] = [
      {
        label: 'Sát thương / phát',
        cur: stats.damage * stats.pellets,
        base: base.damage * base.pellets,
        display: (v) => `${Math.round(v)}`,
      },
      {
        label: 'Độ chính xác',
        cur: accuracy(stats),
        base: accuracy(base),
        display: (v) => `${Math.round(v)}`,
      },
      {
        label: 'Kiểm soát độ giật',
        cur: control(stats),
        base: control(base),
        display: (v) => `${Math.round(v)}`,
      },
      {
        label: 'Băng đạn',
        cur: stats.magSize,
        base: base.magSize,
        display: (v) => `${Math.round(v)} viên`,
      },
      {
        label: 'Tốc độ nạp đạn',
        cur: 100 / Math.max(0.05, stats.reloadTime),
        base: 100 / Math.max(0.05, base.reloadTime),
        display: (v) => `${Math.round(v)}`,
      },
      {
        label: 'Tầm xa hiệu quả',
        cur: stats.falloffEnd,
        base: base.falloffEnd,
        display: (v) => `${Math.round(v)}m`,
      },
      {
        label: 'Cơ động',
        cur: stats.moveMult,
        base: base.moveMult,
        display: (v) => `${Math.round(v * 100)}%`,
      },
    ];

    this.statsBarsEl.innerHTML = metrics
      .map((metric) => {
        const max = Math.max(metric.base * 1.45, metric.cur * 1.06, 0.0001);
        const fill = Math.max(2, clamp01(metric.cur / max) * 100);
        const basePct = clamp01(metric.base / max) * 100;
        const diff = metric.cur - metric.base;
        const neutral = Math.abs(diff) < 0.0005;
        const up = diff > 0;
        const tone = neutral ? 'neutral' : up ? 'up' : 'down';
        const deltaPct = metric.base === 0 ? 0 : (diff / metric.base) * 100;
        const rounded = Math.round(deltaPct * 10) / 10;
        const deltaText = neutral ? 'CHUẨN' : `${up ? '+' : ''}${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}%`;
        return `
          <div class="stat-compare">
            <div class="stat-head">
              <span class="stat-label">${metric.label}</span>
              <span class="stat-now">${metric.display(metric.cur)}</span>
            </div>
            <div class="stat-track">
              <div class="stat-fill ${tone}" style="width:${fill.toFixed(2)}%"></div>
              <div class="stat-base" style="left:${basePct.toFixed(2)}%" title="Chỉ số gốc"></div>
            </div>
            <div class="stat-foot">
              <span>Gốc ${metric.display(metric.base)}</span>
              <span class="stat-delta ${tone}">${deltaText}</span>
            </div>
          </div>`;
      })
      .join('');
  }

  private renderSound(stats: WeaponStats): void {
    const base = WEAPON_BASES[this.weaponId];
    const tags: string[] = [`<span class="gs-tag kind">${SOUND_LABELS[base.sound]}</span>`];
    if (stats.suppressed) {
      tags.push('<span class="gs-tag supp">ĐÃ GIẢM THANH</span>');
    } else {
      tags.push('<span class="gs-tag loud">TIẾNG NỔ LỚN</span>');
    }
    if (stats.laser) tags.push('<span class="gs-tag laser">LASER BẬT</span>');
    this.soundTagsEl.innerHTML = tags.join('');

    const radius = Math.round(stats.noiseRadius);
    this.noiseTextEl.textContent = stats.suppressed
      ? `Bán kính gây tiếng động ${radius}m — bọn chúng chỉ nghe thấy ở cự ly gần.`
      : `Bán kính gây tiếng động ${radius}m — tiếng súng sẽ kéo quái vật tới.`;
    this.noiseFillEl.style.width = `${Math.min(100, Math.max(8, (stats.noiseRadius / 46) * 100)).toFixed(1)}%`;
    this.noiseFillEl.classList.toggle('suppressed', stats.suppressed);
    this.noiseFillEl.classList.toggle('loud', !stats.suppressed);
  }

  private renderLoadoutSummary(loadout: WeaponLoadout): void {
    const chips = ATTACHMENT_CATEGORIES.map((cat) => {
      const def = getAttachment(loadout.equipped[cat]);
      return `
        <span class="gs-loadout-chip ${def ? 'filled' : ''}">
          <small>${CATEGORY_LABELS[cat]}</small>
          <strong>${def ? def.name : 'Trống'}</strong>
        </span>`;
    });
    this.loadoutSummaryEl.innerHTML = `<div class="loadout-summary-title">CẤU HÌNH ĐANG LẮP</div><div class="loadout-summary-grid">${chips.join('')}</div>`;
  }

  // -------------------------------------------------------------------------
  // Feedback helpers
  // -------------------------------------------------------------------------

  private playSound(kind: 'buy' | 'equip' | 'unequip' | 'empty' | 'switch'): void {
    const audio = this.game.audio;
    void audio.unlock().then(() => {
      if (!this.isOpen) return;
      if (kind === 'buy') audio.pickup();
      else if (kind === 'equip') audio.weaponSwitch();
      else if (kind === 'unequip') audio.shellClink();
      else if (kind === 'empty') audio.empty();
      else audio.reload('rifle', false);
    });
  }

  private setNotice(text: string, tone: 'good' | 'info' | 'error'): void {
    window.clearTimeout(this.noticeTimer);
    this.noticeEl.textContent = text;
    this.noticeEl.className = `gs-notice show ${tone}`;
    this.noticeEl.hidden = false;
    this.noticeTimer = window.setTimeout(() => {
      this.noticeEl.classList.remove('show');
      this.noticeTimer = window.setTimeout(() => {
        this.noticeEl.hidden = true;
      }, 220);
    }, 3200);
  }

  private hideNotice(): void {
    window.clearTimeout(this.noticeTimer);
    this.noticeEl.classList.remove('show');
    this.noticeEl.hidden = true;
  }

  private shakeSalvage(): void {
    const box = this.salvageEl.parentElement;
    if (!box) return;
    box.classList.remove('shake');
    void box.offsetWidth;
    box.classList.add('shake');
    window.setTimeout(() => box.classList.remove('shake'), 420);
  }
}
