export type QualityPreset = 'auto' | 'ultra' | 'high' | 'medium' | 'performance' | 'custom';
export type ShadowQuality = 'off' | 'low' | 'high';
export type RainDensity = 'low' | 'medium' | 'heavy';

export interface SettingsData {
  quality: QualityPreset;
  resolutionScale: number;
  shadowQuality: ShadowQuality;
  bloom: boolean;
  lensRain: boolean;
  rainDensity: RainDensity;
  fov: number;
  sensitivity: number;
  masterVolume: number;
  reducedLightning: boolean;
  showPerf: boolean;
  invertY: boolean;
  crosshair: boolean;
  motionBlur: boolean;
  /** Screen-Space Ambient Occlusion (GTAOPass) — UE5 Mode only. */
  gtao: boolean;
  /** SMAA anti-aliasing — UE5 Mode only. */
  msaa: boolean;
  /** Screen-space reflections (SSRPass) for wet road / puddle mirroring. */
  planarReflections: boolean;
}

const STORAGE_KEY = 'black-rain-settings-v1';

/** Defaults mirror PRESET_SETTINGS.high so a fresh profile matches the "Cao (High)" preset. */
export const DEFAULT_SETTINGS: SettingsData = {
  quality: 'high',
  resolutionScale: 1,
  shadowQuality: 'high',
  bloom: true,
  lensRain: true,
  rainDensity: 'heavy',
  fov: 82,
  sensitivity: 1,
  masterVolume: 0.8,
  reducedLightning: false,
  showPerf: false,
  invertY: false,
  crosshair: true,
  motionBlur: true,
  gtao: true,
  msaa: true,
  planarReflections: true,
};

export const PRESET_SETTINGS: Record<Exclude<QualityPreset, 'custom'>, Partial<SettingsData>> = {
  auto: {
    resolutionScale: 0.9,
    shadowQuality: 'high',
    bloom: true,
    lensRain: true,
    rainDensity: 'heavy',
    motionBlur: true,
    gtao: false,
    msaa: false,
    planarReflections: false,
  },
  ultra: {
    resolutionScale: 1.25,
    shadowQuality: 'high',
    bloom: true,
    lensRain: true,
    rainDensity: 'heavy',
    motionBlur: true,
    gtao: true,
    msaa: true,
    planarReflections: true,
  },
  high: {
    resolutionScale: 1,
    shadowQuality: 'high',
    bloom: true,
    lensRain: true,
    rainDensity: 'heavy',
    motionBlur: true,
    gtao: true,
    msaa: true,
    planarReflections: true,
  },
  medium: {
    resolutionScale: 0.85,
    shadowQuality: 'low',
    bloom: true,
    lensRain: true,
    rainDensity: 'medium',
    motionBlur: false,
    gtao: false,
    msaa: false,
    planarReflections: false,
  },
  performance: {
    resolutionScale: 0.65,
    shadowQuality: 'off',
    bloom: false,
    lensRain: false,
    rainDensity: 'low',
    motionBlur: false,
    gtao: false,
    msaa: false,
    planarReflections: false,
  },
};

export const QUALITY_LABELS: Record<QualityPreset, string> = {
  auto: 'Tự Động (Adaptive)',
  ultra: 'Cực Cao (Ultra)',
  high: 'Cao (High)',
  medium: 'Trung Bình (Medium)',
  performance: 'Hiệu Năng (Performance)',
  custom: 'Tùy Chỉnh',
};

export class SettingsStore {
  data: SettingsData;
  private listeners = new Set<(data: SettingsData) => void>();

  constructor() {
    this.data = this.load();
  }

  private load(): SettingsData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<SettingsData>;
      return this.sanitize({ ...DEFAULT_SETTINGS, ...parsed });
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private sanitize(value: SettingsData): SettingsData {
    const data = { ...value };
    data.resolutionScale = clamp(data.resolutionScale, 0.5, 1.25);
    data.fov = clamp(data.fov, 65, 105);
    data.sensitivity = clamp(data.sensitivity, 0.25, 2.5);
    data.masterVolume = clamp(data.masterVolume, 0, 1);
    if (!['off', 'low', 'high'].includes(data.shadowQuality)) data.shadowQuality = 'high';
    if (!['low', 'medium', 'heavy'].includes(data.rainDensity)) data.rainDensity = 'heavy';
    if (!['auto', 'ultra', 'high', 'medium', 'performance', 'custom'].includes(data.quality)) data.quality = 'high';
    data.gtao = data.gtao === true;
    data.msaa = data.msaa === true;
    data.planarReflections = data.planarReflections === true;
    return data;
  }

  get(): SettingsData {
    return this.data;
  }

  set<K extends keyof SettingsData>(key: K, value: SettingsData[K]): void {
    this.data[key] = value;
    // Any rendering toggle (including gtao / msaa / planarReflections) leaves the preset and
    // marks the configuration as custom; pure UI/gameplay prefs keep the current preset.
    if (key !== 'quality' && key !== 'showPerf' && key !== 'invertY' && key !== 'crosshair') {
      this.data.quality = 'custom';
    }
    this.commit();
  }

  applyPreset(preset: QualityPreset): void {
    this.data.quality = preset;
    if (preset !== 'custom') {
      Object.assign(this.data, PRESET_SETTINGS[preset]);
    }
    this.commit();
  }

  update(partial: Partial<SettingsData>): void {
    Object.assign(this.data, partial);
    this.data = this.sanitize(this.data);
    this.commit();
  }

  private commit(): void {
    this.data = this.sanitize(this.data);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      /* Storage can be unavailable in private mode. The game keeps running with in-memory settings. */
    }
    for (const listener of this.listeners) listener(this.data);
  }

  subscribe(listener: (data: SettingsData) => void): () => void {
    this.listeners.add(listener);
    listener(this.data);
    return () => this.listeners.delete(listener);
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
