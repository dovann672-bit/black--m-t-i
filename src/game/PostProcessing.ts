import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SSRPass } from 'three/addons/postprocessing/SSRPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import type { SettingsData } from './Settings';

const UE5CinematicShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uDamage: { value: 0 },
    uDamageDir: { value: new THREE.Vector2(1, 0) },
    uLowHP: { value: 0 },
    uLensRain: { value: 1 },
    uWet: { value: 0.7 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uFlash: { value: 0 },
    uGrain: { value: 1 },
    uVignette: { value: 1 },
    uDoF: { value: 0 },
    uSprint: { value: 0 },
    uFocus: { value: new THREE.Vector2(0.5, 0.5) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDamage;
    uniform vec2 uDamageDir;
    uniform float uLowHP;
    uniform float uLensRain;
    uniform float uWet;
    uniform vec2 uResolution;
    uniform float uFlash;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uDoF;
    uniform float uSprint;
    uniform vec2 uFocus;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = p * 2.07 + 13.7;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 c = centered * vec2(aspect, 1.0);
      float edge = smoothstep(0.24, 0.8, length(c));

      vec2 offset = vec2(0.0);
      if (uLensRain > 0.001 && uWet > 0.001) {
        vec2 ruv = uv * vec2(aspect, 1.0) * 6.5;
        vec2 id = floor(ruv);
        vec2 f = fract(ruv) - 0.5;
        vec2 dropCenter = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.58;
        float drop = smoothstep(0.22, 0.0, length(f - dropCenter));
        float wobble = noise(id + vec2(uTime * 0.06, -uTime * 0.04));
        offset += (vec2(wobble, hash21(id + 9.2)) - 0.5) * drop * 0.0075;

        float streakNoise = noise(vec2(uv.x * 82.0 + hash21(id) * 4.0, uv.y * 5.0 - uTime * 1.25));
        float streak = smoothstep(0.63, 0.94, streakNoise) * smoothstep(0.02, 0.4, uv.y) * (1.0 - smoothstep(0.6, 0.98, uv.y));
        offset.x += (noise(vec2(uv.x * 130.0, uv.y * 2.2 + uTime * 0.3)) - 0.5) * streak * 0.011;
        offset.y += streak * 0.0025;
        offset *= uLensRain * uWet * mix(0.3, 1.0, edge);
      }
      uv += offset;

      float aberration = uDamage * 0.005 + uFlash * 0.0012 + uSprint * 0.003;
      vec2 ca = normalize(centered + 0.0001) * aberration;
      float r = texture2D(tDiffuse, uv + ca).r;
      vec4 base = texture2D(tDiffuse, uv);
      float b = texture2D(tDiffuse, uv - ca).b;
      vec3 color = vec3(r, base.g, b);

      vec2 damageDir = normalize(uDamageDir + vec2(0.0001, 0.0));
      vec2 screenDir = normalize(centered + vec2(0.0001, 0.0));
      float directional = smoothstep(-0.25, 1.0, dot(screenDir, damageDir));
      float blood = uDamage * edge * (0.55 + directional * 0.45);
      color = mix(color, vec3(0.26, 0.012, 0.016), clamp(blood * 0.78, 0.0, 0.9));
      color.r += blood * 0.035;

      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(color, vec3(luma) * vec3(0.82, 0.88, 0.95), uLowHP * 0.62);
      color = mix(color, vec3(0.13, 0.005, 0.008) + color * 0.56, uLowHP * edge * 0.32);

      // Lens dirt: subtle radial darkening near the glass edges.
      float dirt = smoothstep(0.78, 0.99, length(c));
      color *= mix(1.0, 0.72, dirt * (0.4 + 0.6 * edge));

      // Depth of field: bokeh around the focus point (weapon edges / ADS center).
      if (uDoF > 0.001) {
        vec2 focusPoint = uFocus;
        float dFocus = length(uv - focusPoint);
        float dofRadius = uDoF * (1.0 - dFocus) * 0.09;
        if (dofRadius > 0.001) {
          vec2 off = vec2(dofRadius * 0.5, dofRadius * 0.28);
          vec4 blurred = texture2D(tDiffuse, uv + off) + texture2D(tDiffuse, uv - off) + texture2D(tDiffuse, uv + vec2(-off.x, off.y)) + texture2D(tDiffuse, uv - vec2(-off.x, off.y));
          vec4 avg = blurred * 0.25;
          float dofMix = smoothstep(0.0, dofRadius, dFocus);
          color = mix(color, avg.rgb, dofMix);
        }
      }

      // UE5 cinematic grade: cold midnight-teal shadows + warm amber highlights (subtle split-toning).
      // ACES Filmic tone mapping + exposure are applied afterwards by OutputPass.
      float gradedLuma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      vec3 coldTint = vec3(0.024, 0.051, 0.09);
      vec3 hotTint = vec3(1.0, 0.667, 0.267);
      float shadowW = 1.0 - smoothstep(0.0, 0.26, gradedLuma);
      float highlightW = smoothstep(0.55, 1.4, gradedLuma);
      color = mix(color, color * 0.72 + coldTint * 0.42, shadowW * 0.55);
      color = mix(color, color + hotTint * 0.13, highlightW * 0.6);

      float vig = smoothstep(1.0, 0.32, length(c));
      color *= mix(1.0, mix(0.58, 1.0, vig), uVignette) * mix(1.0, 0.55, vig * uSprint);

      float grain = hash21(uv * uResolution + fract(uTime) * 91.7) - 0.5;
      color += grain * 0.038 * uGrain;

      float scan = sin((uv.y * uResolution.y) * 1.2 + uTime * 3.0) * 0.5 + 0.5;
      color *= 1.0 - scan * 0.006 * uGrain;

      color += vec3(0.52, 0.65, 0.9) * uFlash * 0.1;
      color.r *= 1.012;
      color.b *= 1.022;

      gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
    }
  `,
};

export class PostProcessing {
  readonly composer: EffectComposer;
  readonly bloomPass: UnrealBloomPass;
  readonly ue5CinematicPass: ShaderPass;
  private readonly outputPass: OutputPass;
  private readonly renderPass: RenderPass;
  private gtaoPass: GTAOPass | null = null;
  private ssrPass: SSRPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private damage = 0;
  private lowHP = 0;
  private flash = 0;
  private time = 0;
  private settings: SettingsData;
  private doF = 0;
  private sprint = 0;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    settings: SettingsData,
  ) {
    this.renderer = renderer;
    this.camera = camera;
    this.settings = settings;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: settings.quality === 'performance' ? 0 : 2,
      depthBuffer: true,
      stencilBuffer: false,
    });
    target.texture.colorSpace = THREE.LinearSRGBColorSpace;
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(window.innerWidth, window.innerHeight);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // Screen-Space Ambient Occlusion (UE5 Mode): grounds motorbike, stool and building corners.
    if (settings.gtao) {
      this.gtaoPass = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
      this.composer.addPass(this.gtaoPass);
    }

    // Screen-space reflections for wet road / puddle mirroring (planarReflections toggle).
    if (settings.planarReflections) {
      this.ssrPass = new SSRPass({
        renderer,
        scene,
        camera,
        width: window.innerWidth,
        height: window.innerHeight,
        selects: null,
        groundReflector: null,
      });
      this.composer.addPass(this.ssrPass);
    }

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.45, 0.78);
    this.bloomPass.enabled = settings.bloom;
    this.composer.addPass(this.bloomPass);

    // Custom UE5 cinematic pass: ACES grade, lens dirt, depth of field, chromatic aberration.
    this.ue5CinematicPass = new ShaderPass(UE5CinematicShader);
    this.ue5CinematicPass.uniforms.uLensRain.value = settings.lensRain ? 1 : 0;
    this.composer.addPass(this.ue5CinematicPass);

    // SMAA anti-aliasing (optional, must run before OutputPass).
    if (settings.msaa) {
      this.smaaPass = new SMAAPass();
      this.composer.addPass(this.smaaPass);
    }

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
    this.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
  }

  applySettings(settings: SettingsData): void {
    this.settings = settings;
    this.bloomPass.enabled = settings.bloom;
    if (this.gtaoPass) this.gtaoPass.enabled = settings.gtao;
    if (this.ssrPass) this.ssrPass.enabled = settings.planarReflections;
    if (this.smaaPass) this.smaaPass.enabled = settings.msaa;
    this.ue5CinematicPass.uniforms.uLensRain.value = settings.lensRain ? 1 : 0;
    this.ue5CinematicPass.uniforms.uGrain.value = settings.quality === 'performance' ? 0.55 : 1;
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(Math.max(1, width), Math.max(1, height));
    const buffer = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(buffer);
    this.ue5CinematicPass.uniforms.uResolution.value.set(buffer.x, buffer.y);
  }

  triggerDamage(amount: number, direction: THREE.Vector2): void {
    this.damage = Math.min(1.25, this.damage + amount);
    if (direction.lengthSq() > 0.001) {
      this.ue5CinematicPass.uniforms.uDamageDir.value.copy(direction.normalize());
    }
  }

  triggerFlash(amount: number): void {
    this.flash = Math.max(this.flash, amount);
  }

  setLowHP(value: number): void {
    this.lowHP = THREE.MathUtils.clamp(value, 0, 1);
    this.ue5CinematicPass.uniforms.uLowHP.value = this.lowHP;
  }

  setWet(value: number): void {
    this.ue5CinematicPass.uniforms.uWet.value = THREE.MathUtils.clamp(value, 0, 1);
  }

  update(dt: number, elapsed: number): void {
    this.time = elapsed;
    this.damage = Math.max(0, this.damage - dt * 1.55);
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.ue5CinematicPass.uniforms.uTime.value = this.time;
    this.ue5CinematicPass.uniforms.uDamage.value = this.damage;
    this.ue5CinematicPass.uniforms.uFlash.value = this.flash;
    this.ue5CinematicPass.uniforms.uLensRain.value = this.settings.lensRain ? 1 : 0;
    this.ue5CinematicPass.uniforms.uDoF.value = this.doF;
    this.ue5CinematicPass.uniforms.uSprint.value = this.sprint;
  }

  /** Enable chromatic aberration + vignette while sprinting. */
  setSprint(sprinting: boolean): void {
    this.sprint = sprinting ? 1 : 0;
  }

  /** Enable the depth-of-field bokeh around the focus while aiming down sights. */
  setAiming(aimed: boolean): void {
    this.doF = aimed ? 0.5 : 0;
  }

  render(): void {
    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
    this.bloomPass.dispose();
    this.ue5CinematicPass.dispose();
    if (this.gtaoPass) this.gtaoPass.dispose();
    if (this.ssrPass) this.ssrPass.dispose();
    if (this.smaaPass) this.smaaPass.dispose();
    this.outputPass.dispose();
    this.renderPass.dispose();
  }

  get cameraRef(): THREE.PerspectiveCamera {
    return this.camera;
  }
}
