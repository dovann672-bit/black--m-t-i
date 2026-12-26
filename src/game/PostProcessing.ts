import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SSRPass } from 'three/addons/postprocessing/SSRPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import type { Pass } from 'three/addons/postprocessing/Pass.js';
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
    uGrade: { value: 1 },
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
    uniform float uGrade;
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

      // Depth of field (ADS bokeh): the focus point stays razor sharp and defocus grows
      // with distance from it, so the reticle centre is never blurred while the periphery is.
      if (uDoF > 0.001) {
        vec2 focusPoint = uFocus;
        float dFocus = length((uv - focusPoint) * vec2(min(aspect, 1.6), 1.0));
        float dofRadius = uDoF * smoothstep(0.08, 0.62, dFocus) * 0.085;
        if (dofRadius > 0.0005) {
          vec2 off = vec2(dofRadius * 0.55, dofRadius * 0.42);
          vec4 blurred =
            texture2D(tDiffuse, uv + off) +
            texture2D(tDiffuse, uv - off) +
            texture2D(tDiffuse, uv + vec2(-off.x, off.y)) +
            texture2D(tDiffuse, uv + vec2(off.x, -off.y)) +
            texture2D(tDiffuse, uv + vec2(off.x * 1.85, 0.0)) * 0.5 +
            texture2D(tDiffuse, uv - vec2(off.x * 1.85, 0.0)) * 0.5 +
            texture2D(tDiffuse, uv + vec2(0.0, off.y * 1.85)) * 0.5 +
            texture2D(tDiffuse, uv - vec2(0.0, off.y * 1.85)) * 0.5;
          vec4 avg = blurred / 6.0;
          float dofMix = smoothstep(0.1, 0.55, dFocus) * 0.92;
          color = mix(color, avg.rgb, dofMix);
        }
      }

      // UE5 Rainy Night Saigon grade: cool night-blue shadows (#060d18) + warm sodium highlights (#ffaa44).
      // ACES Filmic tone mapping + exposure are applied afterwards by OutputPass.
      float gradedLuma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      vec3 coldTint = vec3(0.018, 0.042, 0.088);
      vec3 hotTint = vec3(1.0, 0.667, 0.267);
      float shadowW = 1.0 - smoothstep(0.0, 0.24, gradedLuma);
      float highlightW = smoothstep(0.58, 1.45, gradedLuma);
      color = mix(color, color * 0.76 + coldTint * 0.42, shadowW * 0.48 * uGrade);
      color = mix(color, color + hotTint * 0.11, highlightW * 0.42 * uGrade);

      float vig = smoothstep(1.0, 0.34, length(c));
      color *= mix(1.0, mix(0.64, 1.0, vig), uVignette) * mix(1.0, 0.58, vig * uSprint);

      float grain = hash21(uv * uResolution + fract(uTime) * 91.7) - 0.5;
      color += grain * 0.038 * uGrain;

      // NOTE: the old 1-pixel scanline sine was removed — at 2× HiDPI it aliased into a
      // crawling moiré pattern. Film grain + vignette carry the analog texture instead.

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
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private reflectiveMeshes: THREE.Mesh[] = [];
  private width = 1;
  private height = 1;
  /** Drawing-buffer size in device pixels (width × pixelRatio). */
  private bufferWidth = 1;
  private bufferHeight = 1;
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
    this.scene = scene;
    this.camera = camera;
    this.settings = settings;
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.bufferWidth = Math.max(1, Math.round(size.x));
    this.bufferHeight = Math.max(1, Math.round(size.y));
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: settings.quality === 'performance' ? 0 : 2,
      depthBuffer: true,
      stencilBuffer: false,
    });
    target.texture.colorSpace = THREE.LinearSRGBColorSpace;
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(this.width, this.height);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // Base chain: RenderPass → [GTAO] → [SSR] → Bloom → UE5 cinematic → [SMAA] → OutputPass.
    // Optional UE5 passes are created lazily by applySettings() so runtime toggles work.
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.38, 0.45, 0.82);
    this.composer.addPass(this.bloomPass);

    // Custom UE5 cinematic pass: ACES grade, lens dirt, depth of field, chromatic aberration.
    this.ue5CinematicPass = new ShaderPass(UE5CinematicShader);
    this.composer.addPass(this.ue5CinematicPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.applySettings(settings);
  }

  applySettings(settings: SettingsData): void {
    this.settings = settings;
    this.bloomPass.enabled = settings.bloom;
    const quality = settings.quality;
    if (quality === 'ultra') {
      this.bloomPass.strength = 0.42;
      this.bloomPass.radius = 0.46;
      this.bloomPass.threshold = 0.8;
      this.ue5CinematicPass.uniforms.uGrade.value = 1.08;
      this.ue5CinematicPass.uniforms.uVignette.value = 1.0;
      this.ue5CinematicPass.uniforms.uGrain.value = 1.0;
    } else if (quality === 'medium') {
      this.bloomPass.strength = 0.32;
      this.bloomPass.radius = 0.42;
      this.bloomPass.threshold = 0.86;
      this.ue5CinematicPass.uniforms.uGrade.value = 0.85;
      this.ue5CinematicPass.uniforms.uVignette.value = 0.84;
      this.ue5CinematicPass.uniforms.uGrain.value = 0.8;
    } else if (quality === 'performance') {
      this.bloomPass.strength = 0.32;
      this.bloomPass.radius = 0.4;
      this.bloomPass.threshold = 0.88;
      this.ue5CinematicPass.uniforms.uGrade.value = 0.65;
      this.ue5CinematicPass.uniforms.uVignette.value = 0.7;
      this.ue5CinematicPass.uniforms.uGrain.value = 0.55;
    } else {
      this.bloomPass.strength = 0.38;
      this.bloomPass.radius = 0.45;
      this.bloomPass.threshold = 0.82;
      this.ue5CinematicPass.uniforms.uGrade.value = 1.0;
      this.ue5CinematicPass.uniforms.uVignette.value = 0.94;
      this.ue5CinematicPass.uniforms.uGrain.value = 1.0;
    }
    // Performance / Medium disable the heavy screen-space passes entirely, even if a
    // stale flag is still set; post-processing falls back to Render → Bloom → Cinematic.
    const lightPreset = quality === 'performance' || quality === 'medium';
    this.syncGtao(!lightPreset && settings.gtao);
    this.syncSsr(!lightPreset && settings.planarReflections);
    this.syncSmaa(settings.msaa);
    this.ue5CinematicPass.uniforms.uLensRain.value = settings.lensRain ? 1 : 0;
    this.setSize(this.width, this.height, this.renderer.getPixelRatio());
  }

  /** Only the wet road and puddle meshes are traced by SSR. */
  setReflectiveMeshes(meshes: THREE.Mesh[]): void {
    this.reflectiveMeshes = meshes;
    if (this.ssrPass) this.ssrPass.selects = meshes;
  }

  private halfWidth(): number {
    return Math.max(1, Math.round(this.bufferWidth / 2));
  }

  private halfHeight(): number {
    return Math.max(1, Math.round(this.bufferHeight / 2));
  }

  private insertPassBefore(pass: Pass, before: Pass): void {
    const passes = this.composer.passes;
    const index = passes.indexOf(before);
    if (index >= 0) passes.splice(index, 0, pass);
    else passes.push(pass);
  }

  private removePass(pass: Pass): void {
    const passes = this.composer.passes;
    const index = passes.indexOf(pass);
    if (index >= 0) passes.splice(index, 1);
    pass.dispose();
  }

  private syncGtao(enabled: boolean): void {
    if (!enabled) {
      if (this.gtaoPass) {
        this.gtaoPass.enabled = false;
        this.removePass(this.gtaoPass);
        this.gtaoPass = null;
      }
      return;
    }
    if (!this.gtaoPass) {
      // Screen-Space Ambient Occlusion (UE5 Mode): grounds motorbike, stool and building
      // corners at half resolution (width/2 × height/2) to cut fill-rate cost.
      const pass = new GTAOPass(this.scene, this.camera, this.halfWidth(), this.halfHeight());
      this.insertPassBefore(pass, this.ssrPass ?? this.bloomPass);
      this.gtaoPass = pass;
    }
    this.gtaoPass.enabled = true;
  }

  private syncSsr(enabled: boolean): void {
    if (!enabled) {
      if (this.ssrPass) {
        this.ssrPass.enabled = false;
        this.removePass(this.ssrPass);
        this.ssrPass = null;
      }
      return;
    }
    if (!this.ssrPass) {
      const pass = new SSRPass({
        renderer: this.renderer,
        scene: this.scene,
        camera: this.camera,
        width: this.halfWidth(),
        height: this.halfHeight(),
        selects: this.reflectiveMeshes,
        groundReflector: null,
      });
      // The pass renders beauty/normals/SSR/blur at width/2 × height/2; keep its internal
      // resolutionScale at 1 so the targets are not halved a second time.
      pass.maxDistance = 90;
      pass.opacity = 0.6;
      pass.blur = true;
      this.insertPassBefore(pass, this.bloomPass);
      this.ssrPass = pass;
    }
    this.ssrPass.enabled = true;
  }

  private syncSmaa(enabled: boolean): void {
    if (enabled && !this.smaaPass) {
      // SMAA anti-aliasing (must run before OutputPass).
      const pass = new SMAAPass();
      this.insertPassBefore(pass, this.outputPass);
      this.smaaPass = pass;
    }
    if (this.smaaPass) this.smaaPass.enabled = enabled;
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(this.width, this.height);
    const buffer = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(buffer);
    this.bufferWidth = Math.max(1, Math.round(buffer.x));
    this.bufferHeight = Math.max(1, Math.round(buffer.y));
    // EffectComposer resizes every pass to the full buffer; put SSR/GTAO back at
    // half resolution (width/2 × height/2) after each resize.
    const halfW = this.halfWidth();
    const halfH = this.halfHeight();
    if (this.gtaoPass) this.gtaoPass.setSize(halfW, halfH);
    if (this.ssrPass) this.ssrPass.setSize(halfW, halfH);
    this.ue5CinematicPass.uniforms.uResolution.value.set(this.bufferWidth, this.bufferHeight);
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
