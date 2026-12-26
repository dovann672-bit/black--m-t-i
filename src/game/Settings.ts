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

const MOBILE_UA_PATTERN =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Windows Phone/i;
/** Software renderers and older integrated/mobile GPUs that struggle with the high preset. */
const WEAK_GPU_PATTERN =
  /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|gma|hd graphics (2|3|4|5)\d{2}\b|uhd graphics 6\d{2}\b|iris\(tm\) graphics 5\d{2}|mali-[4t]|adreno \(tm\) [23]\d{2}|powervr|videocore|apple a[6-9]\b/i;

let mobileCache: boolean | null = null;
let weakGpuCache: boolean | null = null;

/** True on phones/tablets: coarse primary pointer without a fine pointer, or a mobile UA. */
export function isMobileDevice(): boolean {
  if (mobileCache !== null) return mobileCache;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    mobileCache = false;
    return mobileCache;
  }
  let coarsePointer = false;
  try {
    if (typeof window.matchMedia === 'function') {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const fineAny = window.matchMedia('(any-pointer: fine)').matches;
      const hoverNone = window.matchMedia('(hover: none)').matches;
      coarsePointer = coarse && (!fineAny || hoverNone);
    }
  } catch {
    coarsePointer = false;
  }
  mobileCache = coarsePointer || MOBILE_UA_PATTERN.test(navigator.userAgent || '');
  return mobileCache;
}

/** True when WebGL reports a software renderer or an older low-end integrated/mobile GPU. */
export function isWeakGpu(): boolean {
  if (weakGpuCache !== null) return weakGpuCache;
  if (typeof document === 'undefined') {
    weakGpuCache = false;
    return weakGpuCache;
  }
  let weak = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) {
      weak = true;
    } else {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = debugInfo
        ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
      weak = WEAK_GPU_PATTERN.test(String(rendererName ?? ''));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    weak = false;
  }
  weakGpuCache = weak;
  return weakGpuCache;
}

/**
 * Device-aware default preset: phones/tablets get medium (performance when the GPU is weak),
 * weak desktop GPUs get medium, and capable desktops keep high.
 */
export function getRecommendedPreset(): Exclude<QualityPreset, 'auto' | 'custom'> {
  if (isMobileDevice()) return isWeakGpu() ? 'performance' : 'medium';
  return isWeakGpu() ? 'medium' : 'high';
}

const BASE_SETTINGS: SettingsData = {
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

function withPreset(base: SettingsData, preset: Exclude<QualityPreset, 'custom'>): SettingsData {
  return { ...base, ...PRESET_SETTINGS[preset], quality: preset };
}

/**
 * Defaults mirror the recommended preset for the current device: high on a capable desktop,
 * medium on phones/weak GPUs, and performance on phones with a weak GPU.
 */
export const DEFAULT_SETTINGS: SettingsData = withPreset(BASE_SETTINGS, getRecommendedPreset());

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
    const fallback = withPreset(BASE_SETTINGS, getRecommendedPreset());
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<SettingsData>;
      const merged = this.sanitize({ ...fallback, ...parsed });
      // Phones and weak GPUs should not stay on the heavy presets saved by older builds,
      // and "auto" resolves to the light preset there instead of running full effects.
      const mobile = isMobileDevice();
      const weak = isWeakGpu();
      const downgradeAuto = merged.quality === 'auto' && (mobile || weak);
      const downgradeHeavyMobile = mobile && (merged.quality === 'high' || merged.quality === 'ultra');
      if (downgradeAuto || downgradeHeavyMobile) {
        const preset = getRecommendedPreset();
        return this.sanitize({ ...merged, ...PRESET_SETTINGS[preset], quality: preset });
      }
      return merged;
    } catch {
      return fallback;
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
    // Auto / Medium / Performance keep the expensive screen-space passes off.
    if (data.quality === 'auto' || data.quality === 'medium' || data.quality === 'performance') {
      data.gtao = false;
      data.msaa = false;
      data.planarReflections = false;
    }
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
    // "auto" falls back to the light preset on phones/weak GPUs instead of full effects.
    const resolved =
      preset === 'auto' && (isMobileDevice() || isWeakGpu()) ? getRecommendedPreset() : preset;
    this.data.quality = resolved;
    if (resolved !== 'custom') {
      Object.assign(this.data, PRESET_SETTINGS[resolved]);
    }
    this.commit();
  }

  update(partial: Partial<SettingsData>): void {
    Object.assign(this.data, partial);
    if (this.data.quality === 'auto' && (isMobileDevice() || isWeakGpu())) {
      const preset = getRecommendedPreset();
      this.data.quality = preset;
      Object.assign(this.data, PRESET_SETTINGS[preset]);
    }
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
