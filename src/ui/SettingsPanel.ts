import {
  DEFAULT_SETTINGS,
  QUALITY_LABELS,
  type QualityPreset,
  type RainDensity,
  type SettingsData,
  type SettingsStore,
  type ShadowQuality,
} from '../game/Settings';

type SliderKey = 'resolutionScale' | 'fov' | 'sensitivity' | 'masterVolume';

const TOGGLE_KEYS = [
  'bloom',
  'lensRain',
  'reducedLightning',
  'showPerf',
  'invertY',
  'crosshair',
  'motionBlur',
  'gtao',
  'msaa',
  'planarReflections',
] as const;
type ToggleKey = (typeof TOGGLE_KEYS)[number];

const PRESET_ORDER: QualityPreset[] = ['auto', 'ultra', 'high', 'medium', 'performance', 'custom'];

const PRESET_NOTES: Record<QualityPreset, string> = {
  auto: 'Tự động cân bằng độ phân giải theo FPS thời gian thực. Khuyên dùng cho hầu hết máy.',
  ultra: 'Độ phân giải siêu cao 1.25×, bóng đổ đầy đủ, mưa dày và bloom tối đa.',
  high: 'Trải nghiệm tiêu chuẩn: 1.0×, bóng đổ cao, mưa lớn, đèn và phản xạ ướt đầy đủ.',
  medium: '0.85×, bóng đổ thấp, mưa vừa và tắt nhòe chuyển động — cân bằng cho GPU phổ thông.',
  performance: '0.65×, tắt bóng đổ, bloom, mưa thưa — ưu tiên FPS ổn định trên máy yếu.',
  custom: 'Bạn đang tinh chỉnh thủ công. Chọn một preset để quay lại cấu hình tối ưu sẵn có.',
};

function requireEl<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Settings markup is missing ${selector}`);
  return el;
}

function isToggleKey(value: string): value is ToggleKey {
  return (TOGGLE_KEYS as readonly string[]).includes(value);
}

/**
 * Glassmorphic settings modal shared by the title screen and pause menu.
 * Every control writes straight into the SettingsStore, which persists to
 * localStorage and live-applies renderer / post-processing / audio changes.
 */
export class SettingsPanel {
  isOpen = false;

  private readonly root: HTMLElement;
  private readonly store: SettingsStore;
  private readonly onClose: () => void;
  private readonly unsubscribe: () => void;

  private readonly presetNoteEl: HTMLElement;
  private readonly presetNameEl: HTMLElement;
  private readonly resSlider: HTMLInputElement;
  private readonly fovSlider: HTMLInputElement;
  private readonly sensSlider: HTMLInputElement;
  private readonly volSlider: HTMLInputElement;
  private readonly resVal: HTMLElement;
  private readonly fovVal: HTMLElement;
  private readonly sensVal: HTMLElement;
  private readonly volVal: HTMLElement;
  private readonly sliderHint: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly resetBtn: HTMLButtonElement;

  private readonly sliderHints: Record<SliderKey, string> = {
    resolutionScale: 'Tỷ lệ độ phân giải nội bộ so với màn hình. Giảm xuống 0.5×–0.85× nếu GPU yếu.',
    fov: 'Góc nhìn của camera. 82° là giá trị cân bằng; tăng lên giúp quan sát rộng hơn.',
    sensitivity: 'Độ nhạy chuột / kéo cảm ứng. Nhân với chuyển động thực tế của tay.',
    masterVolume: 'Âm lượng tổng của mưa, sấm, súng, quái vật và giao diện.',
  };

  constructor(root: HTMLElement, store: SettingsStore, onClose: () => void) {
    this.root = root;
    this.store = store;
    this.onClose = onClose;

    this.presetNoteEl = requireEl(root, '#set-preset-note');
    this.presetNameEl = requireEl(root, '#set-current-preset');
    this.resSlider = requireEl<HTMLInputElement>(root, '#set-res');
    this.fovSlider = requireEl<HTMLInputElement>(root, '#set-fov');
    this.sensSlider = requireEl<HTMLInputElement>(root, '#set-sens');
    this.volSlider = requireEl<HTMLInputElement>(root, '#set-vol');
    this.resVal = requireEl(root, '#set-res-val');
    this.fovVal = requireEl(root, '#set-fov-val');
    this.sensVal = requireEl(root, '#set-sens-val');
    this.volVal = requireEl(root, '#set-vol-val');
    this.sliderHint = requireEl(root, '#set-slider-hint');
    this.closeBtn = requireEl<HTMLButtonElement>(root, '#set-close');
    this.resetBtn = requireEl<HTMLButtonElement>(root, '#set-reset');

    this.bindEvents();
    this.unsubscribe = store.subscribe((data) => {
      if (this.isOpen) this.sync(data);
    });
    this.sync(store.get());
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.sync(this.store.get());
    this.root.hidden = false;
    requestAnimationFrame(() => this.root.classList.add('visible'));
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.classList.remove('visible');
    this.root.hidden = true;
    this.onClose();
  }

  dispose(): void {
    this.unsubscribe();
  }

  // -------------------------------------------------------------------------

  private bindEvents(): void {
    this.closeBtn.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (event) => {
      if (event.target === this.root) this.close();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((button) => {
      button.addEventListener('click', () => {
        const preset = button.dataset.preset as QualityPreset | undefined;
        if (!preset || !PRESET_ORDER.includes(preset)) return;
        this.store.applyPreset(preset);
        void this.store; // store subscription updates the UI on the next tick
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-shadow]').forEach((button) => {
      button.addEventListener('click', () => {
        const value = button.dataset.shadow as ShadowQuality | undefined;
        if (value === 'off' || value === 'low' || value === 'high') this.store.set('shadowQuality', value);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-rain]').forEach((button) => {
      button.addEventListener('click', () => {
        const value = button.dataset.rain as RainDensity | undefined;
        if (value === 'low' || value === 'medium' || value === 'heavy') this.store.set('rainDensity', value);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.toggle;
        if (!key || !isToggleKey(key)) return;
        const current = this.store.get()[key];
        this.store.set(key, !current);
      });
    });

    this.resSlider.addEventListener('input', () => {
      this.store.set('resolutionScale', Number(this.resSlider.value));
    });
    this.fovSlider.addEventListener('input', () => {
      this.store.set('fov', Number(this.fovSlider.value));
    });
    this.sensSlider.addEventListener('input', () => {
      this.store.set('sensitivity', Number(this.sensSlider.value));
    });
    this.volSlider.addEventListener('input', () => {
      this.store.set('masterVolume', Number(this.volSlider.value));
    });

    for (const [slider, key] of [
      [this.resSlider, 'resolutionScale'],
      [this.fovSlider, 'fov'],
      [this.sensSlider, 'sensitivity'],
      [this.volSlider, 'masterVolume'],
    ] as Array<[HTMLInputElement, SliderKey]>) {
      slider.addEventListener('pointerenter', () => {
        this.sliderHint.textContent = this.sliderHints[key];
      });
      slider.addEventListener('focus', () => {
        this.sliderHint.textContent = this.sliderHints[key];
      });
    }

    this.resetBtn.addEventListener('click', () => {
      this.store.update({ ...DEFAULT_SETTINGS });
    });
  }

  private sync(data: SettingsData): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((button) => {
      const active = button.dataset.preset === data.quality;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    this.presetNameEl.textContent = QUALITY_LABELS[data.quality];
    this.presetNoteEl.textContent = PRESET_NOTES[data.quality];

    this.root.querySelectorAll<HTMLButtonElement>('[data-shadow]').forEach((button) => {
      const active = button.dataset.shadow === data.shadowQuality;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-rain]').forEach((button) => {
      const active = button.dataset.rain === data.rainDensity;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-toggle]').forEach((button) => {
      const key = button.dataset.toggle;
      if (!key || !isToggleKey(key)) return;
      const on = Boolean(data[key]);
      button.classList.toggle('on', on);
      button.setAttribute('aria-checked', on ? 'true' : 'false');
    });

    this.resSlider.value = String(data.resolutionScale);
    this.fovSlider.value = String(data.fov);
    this.sensSlider.value = String(data.sensitivity);
    this.volSlider.value = String(data.masterVolume);

    this.resVal.textContent = `×${data.resolutionScale.toFixed(2)}`;
    this.fovVal.textContent = `${Math.round(data.fov)}°`;
    this.sensVal.textContent = `×${data.sensitivity.toFixed(2)}`;
    this.volVal.textContent = `${Math.round(data.masterVolume * 100)}%`;

    const setFill = (input: HTMLInputElement): void => {
      const min = Number(input.min);
      const max = Number(input.max);
      const value = Number(input.value);
      const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
      input.style.setProperty('--fill', `${pct.toFixed(1)}%`);
    };
    setFill(this.resSlider);
    setFill(this.fovSlider);
    setFill(this.sensSlider);
    setFill(this.volSlider);
  }
}
