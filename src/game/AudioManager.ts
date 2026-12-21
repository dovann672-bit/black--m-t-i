import type { RainDensity } from './Settings';
import type { VehicleKind } from './VehicleModels';

export type WeaponSoundKind = 'rifle' | 'shotgun' | 'smg' | 'pistol';
export type FootstepSurface = 'asphalt' | 'concrete' | 'metal' | 'puddle';
export type ZombieVoice = 'walker' | 'runner' | 'brute' | 'spitter';

interface NoiseOptions {
  duration: number;
  attack?: number;
  peak: number;
  filter?: BiquadFilterType;
  frequency?: number;
  endFrequency?: number;
  q?: number;
  pan?: number;
  wet?: number;
  playbackRate?: number;
}

interface ToneOptions {
  type?: OscillatorType;
  frequency: number;
  endFrequency?: number;
  duration: number;
  peak: number;
  attack?: number;
  pan?: number;
  wet?: number;
}

/**
 * Every sound in BLACK RAIN is synthesised at runtime with the Web Audio API.
 * There are no external audio files, which keeps the game deployable anywhere
 * and lets the weapon attachments change the actual acoustic signature.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbInput: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainLowGain: GainNode | null = null;
  private tinGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private ambienceSources: AudioScheduledSourceNode[] = [];
  private ambienceStarted = false;
  private timers: number[] = [];
  private heartbeatTimer: number | null = null;
  private lowHP = false;
  private volume = 0.8;
  private rainLevel: RainDensity = 'heavy';
  private lastGrowl = 0;
  // Vehicle engine loop (created lazily with the ambience graph).
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineHarmonicGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineKind: VehicleKind | null = null;
  private skidUntil = 0;

  get ready(): boolean {
    return this.ctx !== null;
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this.buildGraph(ctx);
      this.startAmbience();
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        /* Browsers can still refuse audio until the next gesture; the next call retries. */
      }
    }
    this.applyRainLevel();
  }

  private buildGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = this.volume;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.24;
    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.master = master;
    this.compressor = compressor;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createImpulse(ctx, 2.6, 2.4);
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    const reverbInput = ctx.createGain();
    reverbInput.gain.value = 1;
    reverbInput.connect(convolver);
    convolver.connect(wet);
    wet.connect(master);
    this.reverbInput = reverbInput;

    const length = Math.floor(ctx.sampleRate * 4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.02 * white) / 1.02;
      data[i] = white * 0.6 + brown * 2.2;
    }
    this.noiseBuffer = buffer;
  }

  private createImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const early = i < ctx.sampleRate * 0.08 ? Math.random() * 0.6 : 1;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * early;
      }
    }
    return impulse;
  }

  private startAmbience(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noiseBuffer || this.ambienceStarted) return;
    this.ambienceStarted = true;

    const ambience = ctx.createGain();
    ambience.gain.value = 0;
    ambience.connect(master);
    this.ambienceGain = ambience;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.22;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 360;
    const rainFilter2 = ctx.createBiquadFilter();
    rainFilter2.type = 'lowpass';
    rainFilter2.frequency.value = 8200;
    const rain = this.loopNoise();
    rain.connect(rainFilter);
    rainFilter.connect(rainFilter2);
    rainFilter2.connect(rainGain);
    rainGain.connect(ambience);
    this.rainGain = rainGain;

    const lowGain = ctx.createGain();
    lowGain.gain.value = 0.13;
    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.value = 260;
    const lowNoise = this.loopNoise();
    lowNoise.connect(lowFilter);
    lowFilter.connect(lowGain);
    lowGain.connect(ambience);
    this.rainLowGain = lowGain;

    const tinGain = ctx.createGain();
    tinGain.gain.value = 0.035;
    const tinFilter = ctx.createBiquadFilter();
    tinFilter.type = 'bandpass';
    tinFilter.frequency.value = 3400;
    tinFilter.Q.value = 1.4;
    const tinNoise = this.loopNoise();
    tinNoise.connect(tinFilter);
    tinFilter.connect(tinGain);
    tinGain.connect(ambience);
    this.tinGain = tinGain;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 6.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(tinGain.gain);
    lfo.start();
    this.ambienceSources.push(lfo);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.055;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.8;
    const windNoise = this.loopNoise();
    windNoise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ambience);
    this.windGain = windGain;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.09;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 240;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();
    this.ambienceSources.push(windLfo);

    ambience.gain.setTargetAtTime(0.9, ctx.currentTime, 1.2);
    this.applyRainLevel();
    this.startEngineLoop(ctx);
  }

  private startEngineLoop(ctx: AudioContext): void {
    if (this.engineOsc || !this.master) return;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 27;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 360;
    filter.Q.value = 1.1;
    const harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.38;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(filter);
    sub.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start();
    sub.start();
    this.engineOsc = osc;
    this.engineSub = sub;
    this.engineFilter = filter;
    this.engineHarmonicGain = harmonicGain;
    this.engineGain = gain;
  }

  /**
   * Continuous engine note. Call every frame while driving, or with
   * `kind = null` to fade the engine out (on foot / title / pause).
   */
  setVehicleState(kind: VehicleKind | null, speedRatio = 0, throttle = 0, nitro = false): void {
    const ctx = this.ctx;
    const osc = this.engineOsc;
    const sub = this.engineSub;
    const gain = this.engineGain;
    const filter = this.engineFilter;
    if (!ctx || !osc || !sub || !gain || !filter) {
      this.engineKind = kind;
      return;
    }
    const now = ctx.currentTime;
    if (!kind) {
      gain.gain.setTargetAtTime(0, now, 0.09);
      this.engineKind = null;
      return;
    }
    const speed = Math.min(1.4, Math.max(0, speedRatio));
    const thr = Math.min(1, Math.max(0, throttle));
    let base: number;
    let range: number;
    let harmonic: number;
    let filterBase: number;
    let filterRange: number;
    let level: number;
    if (kind === 'motorbike') {
      base = 74;
      range = 208;
      harmonic = 2.01;
      filterBase = 520;
      filterRange = 1500;
      level = 0.034;
      osc.type = 'sawtooth';
      sub.type = 'square';
    } else if (kind === 'sedan') {
      base = 36;
      range = 98;
      harmonic = 1.5;
      filterBase = 300;
      filterRange = 760;
      level = 0.046;
      osc.type = 'sawtooth';
      sub.type = 'triangle';
    } else {
      base = 32;
      range = 78;
      harmonic = 1.5;
      filterBase = 250;
      filterRange = 600;
      level = 0.052;
      osc.type = 'sawtooth';
      sub.type = 'triangle';
    }
    const boost = nitro ? 1 : 0;
    const freq = base + range * speed + thr * 14 + boost * 20;
    osc.frequency.setTargetAtTime(freq, now, 0.055);
    sub.frequency.setTargetAtTime(freq * harmonic, now, 0.055);
    filter.frequency.setTargetAtTime(filterBase + filterRange * speed + thr * 220 + boost * 280, now, 0.07);
    if (this.engineHarmonicGain) {
      this.engineHarmonicGain.gain.setTargetAtTime(kind === 'motorbike' ? 0.3 : 0.52, now, 0.1);
    }
    const target = level * (0.48 + 0.72 * speed + 0.34 * thr + boost * 0.25);
    gain.gain.setTargetAtTime(target, now, 0.07);
    this.engineKind = kind;
  }

  /** Horn / siren. Motorbike = short beep, sedan = dual horn, ambulance = wail. */
  vehicleHorn(kind: VehicleKind): void {
    if (!this.ctx) return;
    if (kind === 'motorbike') {
      this.tone({ type: 'square', frequency: 540, duration: 0.1, peak: 0.055, attack: 0.005, wet: 0.08 });
      this.tone({ type: 'square', frequency: 540, duration: 0.13, peak: 0.055, attack: 0.005, wet: 0.08 }, 0.16);
    } else if (kind === 'sedan') {
      this.tone({ type: 'sawtooth', frequency: 392, duration: 0.42, peak: 0.062, attack: 0.012, wet: 0.14 });
      this.tone({ type: 'square', frequency: 494, duration: 0.42, peak: 0.036, attack: 0.012, wet: 0.14 });
      this.tone({ type: 'sawtooth', frequency: 392, duration: 0.3, peak: 0.05, attack: 0.012, wet: 0.14 }, 0.52);
      this.tone({ type: 'square', frequency: 494, duration: 0.3, peak: 0.03, attack: 0.012, wet: 0.14 }, 0.52);
    } else {
      this.tone({ type: 'triangle', frequency: 640, endFrequency: 1010, duration: 0.46, peak: 0.085, attack: 0.04, wet: 0.22 });
      this.tone({ type: 'triangle', frequency: 1010, endFrequency: 690, duration: 0.58, peak: 0.08, attack: 0.03, wet: 0.22 }, 0.46);
      this.tone({ type: 'square', frequency: 322, duration: 1.02, peak: 0.024, attack: 0.05, wet: 0.18 });
    }
  }

  /** Tyre screech while handbrake drifting / hard braking. */
  vehicleSkid(intensity = 0.6): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now < this.skidUntil) return;
    this.skidUntil = now + 0.22;
    const power = Math.min(1, Math.max(0.15, intensity));
    this.noise({
      duration: 0.24,
      attack: 0.02,
      peak: 0.065 * power,
      filter: 'bandpass',
      frequency: 980,
      endFrequency: 1320,
      q: 1.6,
      pan: 0.05,
      wet: 0.06,
    });
    this.tone({ type: 'triangle', frequency: 760, endFrequency: 620, duration: 0.2, peak: 0.022 * power, attack: 0.02, wet: 0.05 });
  }

  /** Metal crunch when a vehicle hits walls or other vehicles. */
  vehicleImpact(intensity = 0.6): void {
    if (!this.ctx) return;
    const power = Math.min(1, Math.max(0.15, intensity));
    this.noise({ duration: 0.3, attack: 0.002, peak: 0.2 * power, filter: 'lowpass', frequency: 1900, endFrequency: 130, q: 0.8, wet: 0.16 });
    this.noise({ duration: 0.14, attack: 0.001, peak: 0.09 * power, filter: 'bandpass', frequency: 2700, q: 2.2, wet: 0.12 });
    this.tone({ type: 'sine', frequency: 98, endFrequency: 38, duration: 0.34, peak: 0.16 * power, wet: 0.1 });
    this.tone({ type: 'square', frequency: 420, endFrequency: 150, duration: 0.12, peak: 0.032 * power, wet: 0.08 });
  }

  private loopNoise(): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    source.start();
    this.ambienceSources.push(source);
    return source;
  }

  private applyRainLevel(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const levels: Record<RainDensity, [number, number, number, number]> = {
      low: [0.1, 0.06, 0.012, 0.03],
      medium: [0.18, 0.1, 0.024, 0.045],
      heavy: [0.29, 0.15, 0.04, 0.065],
    };
    const [rain, low, tin, wind] = levels[this.rainLevel];
    this.rainGain?.gain.setTargetAtTime(rain, now, 0.6);
    this.rainLowGain?.gain.setTargetAtTime(low, now, 0.6);
    this.tinGain?.gain.setTargetAtTime(tin, now, 0.6);
    this.windGain?.gain.setTargetAtTime(wind, now, 0.6);
  }

  setRainDensity(level: RainDensity): void {
    this.rainLevel = level;
    this.applyRainLevel();
  }

  setMasterVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.06);
    }
  }

  stopAmbience(): void {
    if (!this.ctx) return;
    this.ambienceGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
  }

  private later(callback: () => void, delaySeconds: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((timer) => timer !== id);
      callback();
    }, Math.max(0, delaySeconds * 1000));
    this.timers.push(id);
  }

  private outputNode(pan: number, wet: number): AudioNode {
    const ctx = this.ctx!;
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.min(1, Math.max(-1, pan));
    panner.connect(this.master!);
    if (wet > 0 && this.reverbInput) {
      const send = ctx.createGain();
      send.gain.value = wet;
      panner.connect(send);
      send.connect(this.reverbInput);
    }
    return panner;
  }

  private noise(options: NoiseOptions, when = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime + when;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.playbackRate.value = options.playbackRate ?? 1;
    const filter = ctx.createBiquadFilter();
    filter.type = options.filter ?? 'lowpass';
    filter.frequency.setValueAtTime(options.frequency ?? 1200, t);
    if (options.endFrequency !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFrequency), t + options.duration);
    }
    filter.Q.value = options.q ?? 0.8;
    const gain = ctx.createGain();
    const attack = Math.max(0.001, options.attack ?? 0.004);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, options.peak), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + options.duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.outputNode(options.pan ?? 0, options.wet ?? 0.1));
    source.start(t, Math.random() * 2);
    source.stop(t + options.duration + 0.05);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  private tone(options: ToneOptions, when = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(10, options.frequency), t);
    if (options.endFrequency !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(10, options.endFrequency), t + options.duration);
    }
    const gain = ctx.createGain();
    const attack = Math.max(0.001, options.attack ?? 0.006);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, options.peak), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + options.duration);
    osc.connect(gain);
    gain.connect(this.outputNode(options.pan ?? 0, options.wet ?? 0.08));
    osc.start(t);
    osc.stop(t + options.duration + 0.03);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  thunder(intensity = 1, delay = 1.6): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    this.later(() => {
      if (!this.ctx || this.ctx.state === 'closed') return;
      const pan = Math.random() * 1.2 - 0.6;
      const duration = 2.4 + intensity * 1.8;
      this.noise(
        {
          duration,
          attack: 0.08,
          peak: 0.34 * intensity,
          filter: 'lowpass',
          frequency: 520,
          endFrequency: 58,
          q: 0.7,
          pan,
          wet: 0.5,
          playbackRate: 0.62,
        },
        0,
      );
      this.tone(
        {
          type: 'sine',
          frequency: 54,
          endFrequency: 24,
          duration: 2.2 + intensity,
          peak: 0.17 * intensity,
          attack: 0.12,
          pan,
          wet: 0.25,
        },
        0.02,
      );
      if (intensity > 0.7) {
        this.noise(
          {
            duration: 0.35,
            attack: 0.002,
            peak: 0.18 * intensity,
            filter: 'highpass',
            frequency: 1400,
            endFrequency: 500,
            pan,
            wet: 0.4,
          },
          0,
        );
      }
      if (ctx.state === 'suspended') void ctx.resume();
    }, delay);
  }

  playShot(kind: WeaponSoundKind, suppressed: boolean): void {
    if (!this.ctx) return;
    const profiles: Record<WeaponSoundKind, { dur: number; freq: number; peak: number; thump: number; thumpEnd: number; body: number }> = {
      rifle: { dur: 0.11, freq: 1900, peak: 0.52, thump: 105, thumpEnd: 42, body: 0.3 },
      shotgun: { dur: 0.24, freq: 2400, peak: 0.68, thump: 76, thumpEnd: 30, body: 0.4 },
      smg: { dur: 0.07, freq: 2300, peak: 0.34, thump: 150, thumpEnd: 72, body: 0.2 },
      pistol: { dur: 0.08, freq: 2600, peak: 0.4, thump: 170, thumpEnd: 82, body: 0.22 },
    };
    const p = profiles[kind];
    if (suppressed) {
      this.noise({ duration: 0.065, attack: 0.002, peak: 0.12, filter: 'lowpass', frequency: 1200, endFrequency: 240, q: 1.6, pan: 0.06, wet: 0.02 });
      this.tone({ type: 'triangle', frequency: p.thump * 1.2, endFrequency: p.thumpEnd, duration: 0.08, peak: 0.08, pan: 0.03, wet: 0.02 });
      this.noise({ duration: 0.012, attack: 0.001, peak: 0.08, filter: 'highpass', frequency: 3200, wet: 0.05 }, 0.004);
      return;
    }
    this.noise({ duration: p.dur, attack: 0.002, peak: p.peak, filter: 'bandpass', frequency: p.freq, endFrequency: p.freq * 0.3, q: 0.7, pan: 0.12, wet: 0.32 });
    this.noise({ duration: p.dur * 1.5, attack: 0.003, peak: p.body, filter: 'lowpass', frequency: 850, endFrequency: 160, q: 0.8, pan: 0.08, wet: 0.2 });
    this.tone({ type: 'sine', frequency: p.thump, endFrequency: p.thumpEnd, duration: p.dur * 1.5, peak: p.peak * 0.9, attack: 0.003, pan: 0.06, wet: 0.16 });
    this.noise({ duration: 0.02, attack: 0.001, peak: p.peak * 0.5, filter: 'highpass', frequency: 4200, wet: 0.35 }, 0.002);
  }

  shellClink(): void {
    if (!this.ctx) return;
    const pan = 0.3 + Math.random() * 0.3;
    this.tone({ type: 'triangle', frequency: 2900 + Math.random() * 500, endFrequency: 2200, duration: 0.09, peak: 0.035, pan, wet: 0.18 });
    this.tone({ type: 'sine', frequency: 4300 + Math.random() * 700, duration: 0.05, peak: 0.02, pan, wet: 0.2 }, 0.02);
  }

  reload(kind: WeaponSoundKind, shell = false): void {
    if (!this.ctx) return;
    const weight = kind === 'shotgun' ? 0.11 : 0.075;
    this.noise({ duration: 0.045, attack: 0.001, peak: weight, filter: 'bandpass', frequency: 1600, q: 2.4, pan: 0.05, wet: 0.08 });
    this.tone({ type: 'square', frequency: 220, endFrequency: 130, duration: 0.035, peak: 0.025, pan: 0.05, wet: 0.04 }, 0.015);
    if (shell) {
      this.noise({ duration: 0.05, attack: 0.001, peak: 0.06, filter: 'bandpass', frequency: 2300, q: 2, pan: 0.1, wet: 0.06 }, 0.16);
    }
    this.noise({ duration: 0.06, attack: 0.002, peak: weight * 0.8, filter: 'bandpass', frequency: 2600, q: 1.8, pan: -0.04, wet: 0.1 }, 0.34);
    this.tone({ type: 'square', frequency: 420, endFrequency: 260, duration: 0.03, peak: 0.02, pan: -0.04, wet: 0.03 }, 0.36);
  }

  melee(): void {
    if (!this.ctx) return;
    this.noise({ duration: 0.22, attack: 0.02, peak: 0.1, filter: 'bandpass', frequency: 700, endFrequency: 2600, q: 0.9, pan: 0.2, wet: 0.1 });
    this.noise({ duration: 0.16, attack: 0.002, peak: 0.32, filter: 'lowpass', frequency: 480, endFrequency: 90, pan: 0.1, wet: 0.16 }, 0.12);
    this.tone({ type: 'sine', frequency: 92, endFrequency: 42, duration: 0.18, peak: 0.22, pan: 0.08, wet: 0.12 }, 0.12);
  }

  footstep(surface: FootstepSurface, sprint = false): void {
    if (!this.ctx) return;
    const gain = sprint ? 0.085 : 0.055;
    if (surface === 'puddle') {
      this.noise({ duration: 0.16, attack: 0.003, peak: gain * 1.4, filter: 'highpass', frequency: 950, endFrequency: 2600, q: 0.8, pan: Math.random() * 0.3 - 0.15, wet: 0.05 });
      this.noise({ duration: 0.1, attack: 0.002, peak: gain, filter: 'bandpass', frequency: 500, q: 1.2, pan: 0, wet: 0.04 }, 0.02);
    } else if (surface === 'metal') {
      this.tone({ type: 'triangle', frequency: 380 + Math.random() * 80, endFrequency: 210, duration: 0.14, peak: gain * 0.7, wet: 0.12 });
      this.noise({ duration: 0.07, attack: 0.001, peak: gain, filter: 'bandpass', frequency: 1800, q: 1.5, wet: 0.08 });
    } else if (surface === 'concrete') {
      this.noise({ duration: 0.08, attack: 0.002, peak: gain, filter: 'bandpass', frequency: 1250, q: 1.2, pan: 0, wet: 0.08 });
      this.tone({ type: 'sine', frequency: 120, endFrequency: 62, duration: 0.07, peak: gain * 0.8, wet: 0.03 });
    } else {
      this.noise({ duration: 0.09, attack: 0.002, peak: gain, filter: 'lowpass', frequency: 780, endFrequency: 250, pan: 0, wet: 0.06 });
      this.tone({ type: 'sine', frequency: 88, endFrequency: 52, duration: 0.06, peak: gain * 0.7, wet: 0.03 });
    }
  }

  growl(kind: ZombieVoice): void {
    if (!this.ctx) return;
    const now = performance.now();
    if (now - this.lastGrowl < 220) return;
    this.lastGrowl = now;
    const base = kind === 'brute' ? 42 : kind === 'runner' ? 92 : kind === 'spitter' ? 78 : 62;
    const pan = Math.random() * 1.6 - 0.8;
    const dur = kind === 'brute' ? 1.1 : 0.7;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const t = this.ctx.currentTime;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.linearRampToValueAtTime(base * 1.3, t + dur * 0.35);
    osc.frequency.exponentialRampToValueAtTime(base * 0.62, t + dur);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 7 + Math.random() * 4;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 11;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, t);
    filter.frequency.exponentialRampToValueAtTime(190, t + dur);
    filter.Q.value = 3.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.06, t + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.outputNode(pan, 0.12));
    lfo.start(t);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
    this.noise({ duration: dur * 0.8, attack: 0.06, peak: 0.025, filter: 'bandpass', frequency: 320, q: 1.8, pan, wet: 0.08 });
  }

  death(kind: ZombieVoice): void {
    if (!this.ctx) return;
    const base = kind === 'brute' ? 55 : 80;
    this.tone({ type: 'sawtooth', frequency: base, endFrequency: base * 0.4, duration: 0.9, peak: 0.07, pan: Math.random() * 0.6 - 0.3, wet: 0.18 });
    this.noise({ duration: 0.5, attack: 0.03, peak: 0.05, filter: 'lowpass', frequency: 420, endFrequency: 90, wet: 0.16 }, 0.1);
  }

  headshot(): void {
    if (!this.ctx) return;
    this.noise({ duration: 0.08, attack: 0.001, peak: 0.2, filter: 'bandpass', frequency: 700, q: 2.2, pan: 0.1, wet: 0.12 });
    this.tone({ type: 'triangle', frequency: 1700, endFrequency: 1200, duration: 0.09, peak: 0.05, pan: 0.12, wet: 0.18 });
    this.tone({ type: 'sine', frequency: 3200, duration: 0.05, peak: 0.03, pan: 0.12, wet: 0.2 }, 0.015);
  }

  hitmarker(headshot: boolean): void {
    if (!this.ctx) return;
    this.tone({ type: 'square', frequency: headshot ? 1650 : 980, duration: 0.035, peak: 0.02, pan: 0.08, wet: 0.02 });
  }

  setLowHP(active: boolean): void {
    if (this.lowHP === active) return;
    this.lowHP = active;
    if (active) {
      this.startHeartbeat();
    } else {
      this.stopHeartbeat();
    }
  }

  private startHeartbeat(): void {
    if (!this.ctx || this.heartbeatTimer !== null) return;
    const beat = (): void => {
      if (!this.ctx || !this.lowHP) return;
      this.tone({ type: 'sine', frequency: 58, endFrequency: 38, duration: 0.16, peak: 0.14, attack: 0.01, wet: 0.02 });
      this.tone({ type: 'sine', frequency: 48, endFrequency: 32, duration: 0.14, peak: 0.1, attack: 0.01, wet: 0.02 }, 0.18);
    };
    beat();
    this.heartbeatTimer = window.setInterval(beat, 920);
    this.timers.push(this.heartbeatTimer);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.timers = this.timers.filter((id) => id !== this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  explosion(): void {
    if (!this.ctx) return;
    this.noise({ duration: 1.6, attack: 0.004, peak: 0.8, filter: 'lowpass', frequency: 1800, endFrequency: 70, q: 0.7, wet: 0.55, playbackRate: 0.8 });
    this.tone({ type: 'sine', frequency: 72, endFrequency: 24, duration: 1.4, peak: 0.5, attack: 0.01, wet: 0.35 });
    this.noise({ duration: 0.16, attack: 0.001, peak: 0.4, filter: 'highpass', frequency: 1800, wet: 0.4 });
  }

  flashbang(): void {
    if (!this.ctx) return;
    this.noise({ duration: 0.5, attack: 0.002, peak: 0.3, filter: 'highpass', frequency: 2200, wet: 0.3 });
    this.tone({ type: 'sine', frequency: 3200, endFrequency: 420, duration: 1.3, peak: 0.12, wet: 0.25 });
  }

  pickup(): void {
    if (!this.ctx) return;
    this.tone({ type: 'sine', frequency: 880, duration: 0.18, peak: 0.06, wet: 0.16 });
    this.tone({ type: 'sine', frequency: 1320, duration: 0.22, peak: 0.05, wet: 0.18 }, 0.09);
    this.tone({ type: 'triangle', frequency: 1760, duration: 0.3, peak: 0.04, wet: 0.2 }, 0.18);
  }

  interact(): void {
    if (!this.ctx) return;
    this.tone({ type: 'square', frequency: 520, endFrequency: 660, duration: 0.06, peak: 0.025, wet: 0.03 });
  }

  heal(): void {
    if (!this.ctx) return;
    this.noise({ duration: 0.25, attack: 0.04, peak: 0.05, filter: 'bandpass', frequency: 1200, q: 0.8, wet: 0.06 });
    this.tone({ type: 'sine', frequency: 330, endFrequency: 660, duration: 0.45, peak: 0.045, wet: 0.1 });
  }

  empty(): void {
    if (!this.ctx) return;
    this.noise({ duration: 0.03, attack: 0.001, peak: 0.06, filter: 'bandpass', frequency: 2400, q: 3, pan: 0.05, wet: 0.02 });
    this.tone({ type: 'square', frequency: 320, endFrequency: 210, duration: 0.03, peak: 0.02, pan: 0.05, wet: 0.02 }, 0.01);
  }

  weaponSwitch(): void {
    if (!this.ctx) return;
    this.noise({ duration: 0.04, attack: 0.001, peak: 0.05, filter: 'bandpass', frequency: 1900, q: 2, wet: 0.04 });
    this.noise({ duration: 0.06, attack: 0.001, peak: 0.06, filter: 'bandpass', frequency: 1300, q: 1.6, wet: 0.05 }, 0.1);
  }

  objectiveComplete(): void {
    if (!this.ctx) return;
    this.tone({ type: 'triangle', frequency: 392, duration: 0.4, peak: 0.05, wet: 0.2 });
    this.tone({ type: 'triangle', frequency: 523, duration: 0.45, peak: 0.05, wet: 0.2 }, 0.16);
    this.tone({ type: 'sine', frequency: 784, duration: 0.6, peak: 0.04, wet: 0.24 }, 0.32);
  }

  spit(): void {
    if (!this.ctx) return;
    this.noise({ duration: 0.32, attack: 0.01, peak: 0.07, filter: 'bandpass', frequency: 600, endFrequency: 2200, q: 1.3, pan: Math.random() * 0.5 - 0.25, wet: 0.08 });
  }

  grenadeBounce(): void {
    if (!this.ctx) return;
    this.tone({ type: 'triangle', frequency: 620 + Math.random() * 180, endFrequency: 380, duration: 0.08, peak: 0.03, pan: Math.random() * 0.8 - 0.4, wet: 0.1 });
  }

  damage(): void {
    if (!this.ctx) return;
    this.noise({ duration: 0.18, attack: 0.002, peak: 0.1, filter: 'lowpass', frequency: 700, endFrequency: 140, wet: 0.08 });
    this.tone({ type: 'sine', frequency: 78, endFrequency: 42, duration: 0.22, peak: 0.1, wet: 0.05 });
  }

  dispose(): void {
    this.stopHeartbeat();
    for (const timer of this.timers) window.clearTimeout(timer);
    this.timers.length = 0;
    for (const source of this.ambienceSources) {
      try {
        source.stop();
      } catch {
        /* Already stopped. */
      }
      source.disconnect();
    }
    this.ambienceSources.length = 0;
    for (const osc of [this.engineOsc, this.engineSub]) {
      if (!osc) continue;
      try {
        osc.stop();
      } catch {
        /* Already stopped. */
      }
      osc.disconnect();
    }
    this.engineOsc = null;
    this.engineSub = null;
    this.engineFilter?.disconnect();
    this.engineHarmonicGain?.disconnect();
    this.engineGain?.disconnect();
    this.engineFilter = null;
    this.engineHarmonicGain = null;
    this.engineGain = null;
    this.engineKind = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.master = null;
    this.compressor = null;
    this.reverbInput = null;
    this.noiseBuffer = null;
    this.ambienceGain = null;
    this.rainGain = null;
    this.rainLowGain = null;
    this.tinGain = null;
    this.windGain = null;
    this.ambienceStarted = false;
  }
}
