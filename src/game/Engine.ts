import * as THREE from 'three';
import { isMobileDevice, type SettingsData } from './Settings';
import { TextureFactory } from './TextureFactory';

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const SKY_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uLightning;
varying vec3 vDir;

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
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    value += amplitude * noise(p);
    p = p * 2.03 + 17.1;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y, -1.0, 1.0);
  float az = atan(dir.z, dir.x);

  vec3 zenith = vec3(0.004, 0.009, 0.022);
  vec3 horizon = vec3(0.085, 0.052, 0.026);
  vec3 cold = vec3(0.016, 0.040, 0.062);
  vec3 color = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.42));
  color += cold * exp(-abs(h) * 8.0) * 0.85;

  float glowNoise = fbm(vec2(az * 2.4 + 4.0, h * 5.0 - uTime * 0.002));
  float cityGlow = smoothstep(0.34, 0.86, glowNoise) * exp(-max(h, 0.0) * 7.0);
  color += vec3(0.16, 0.085, 0.028) * cityGlow;
  color += vec3(0.01, 0.035, 0.05) * smoothstep(0.25, 0.7, fbm(vec2(az * 1.3, h * 3.0 + 9.0))) * exp(-max(h, 0.0) * 4.0);

  vec2 cloudUv = dir.xz / max(0.06, dir.y + 0.28);
  float clouds = fbm(cloudUv * 1.35 + vec2(uTime * 0.004, uTime * 0.0015));
  clouds = smoothstep(0.32, 0.82, clouds);
  vec3 cloudColor = mix(vec3(0.020, 0.028, 0.040), vec3(0.055, 0.066, 0.082), glowNoise);
  color = mix(color, cloudColor, clouds * 0.8);

  float band = smoothstep(0.55, 0.9, fbm(cloudUv * 2.6 + vec2(uTime * 0.008, 3.0)));
  color += vec3(0.32, 0.45, 0.66) * band * uLightning * (0.25 + clouds * 0.9);

  float horizonHaze = exp(-max(h, 0.0) * 18.0);
  color += vec3(0.055, 0.04, 0.026) * horizonHaze;
  color += vec3(0.004, 0.008, 0.012) * smoothstep(0.0, 0.18, h);

  gl_FragColor = vec4(color, 1.0);
}
`;

/** Hard ceilings for the device pixel ratio: 1.5× desktop, 1.2× phones/tablets. */
const MAX_PIXEL_RATIO_DESKTOP = 1.5;
const MAX_PIXEL_RATIO_MOBILE = 1.2;
/** Half-size of the sun's orthographic shadow frustum, which tracks the player/camera. */
const SHADOW_HALF_EXTENT = 34;
/** World-space offset from the shadow focus point to the sun; keeps the light direction fixed. */
const SUN_OFFSET = new THREE.Vector3(-55, 78, -42);
const SUN_BACK_DISTANCE = SUN_OFFSET.length();
const WORLD_UP = new THREE.Vector3(0, 1, 0);

/**
 * Owns the renderer, camera, scene, storm lighting and the procedural HDR
 * environment. The environment is generated from the same storm sky that the
 * player sees, so puddles and gunmetal reflect the actual weather.
 */
export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly clock = new THREE.Clock();
  readonly textures: TextureFactory;
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly ambient: THREE.AmbientLight;
  readonly fog: THREE.FogExp2;
  readonly sky: THREE.Mesh;
  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly lightningLight: THREE.DirectionalLight;
  private readonly baseFog = new THREE.Color(0x060d18);
  private readonly flashFog = new THREE.Color(0x9db7d6);
  private readonly envTarget: THREE.WebGLRenderTarget;
  private settings: SettingsData;
  private resolutionScale = 1;
  private width = 1;
  private height = 1;
  private lightning = 0;
  private baseExposure = 1.14;
  private baseFogDensity = 0.014;
  private disposed = false;
  private readonly shadowBack = SUN_OFFSET.clone().normalize();
  private readonly shadowRight = new THREE.Vector3();
  private readonly shadowUp = new THREE.Vector3();
  private readonly shadowFocus = new THREE.Vector3();

  constructor(container: HTMLElement, settings: SettingsData) {
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false,
    });
    this.renderer.setClearColor(0x060d18, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.baseExposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.computePixelRatio(settings.resolutionScale));
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.className = 'game-canvas';

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x060d18, this.baseFogDensity);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.05, 420);
    this.camera.position.set(0, 1.7, 70);
    this.scene.add(this.camera);

    this.textures = new TextureFactory(this.renderer);

    this.hemi = new THREE.HemisphereLight(0x3a5068, 0x080a0c, 0.55);
    this.scene.add(this.hemi);

    this.ambient = new THREE.AmbientLight(0x1b2a3a, 0.35);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xa9c0e6, 1.15);
    this.sun.position.set(-55, 78, -42);
    this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true;
    const initialShadowSize = this.shadowMapSize(settings);
    this.sun.shadow.mapSize.set(initialShadowSize, initialShadowSize);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 240;
    this.sun.shadow.camera.left = -SHADOW_HALF_EXTENT;
    this.sun.shadow.camera.right = SHADOW_HALF_EXTENT;
    this.sun.shadow.camera.top = SHADOW_HALF_EXTENT;
    this.sun.shadow.camera.bottom = -SHADOW_HALF_EXTENT;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.bias = -0.00045;
    this.sun.shadow.normalBias = 0.035;
    this.updateSunShadowFrustum();
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.lightningLight = new THREE.DirectionalLight(0xc2d8ff, 0);
    this.lightningLight.position.set(35, 70, 20);
    this.scene.add(this.lightningLight);

    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uLightning: { value: 0 },
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), this.skyMaterial);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    this.envTarget = this.buildEnvironment();
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.9;

    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applySettings(settings);
  }

  private buildEnvironment(): THREE.WebGLRenderTarget {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x060d18);

    const envMaterial = this.skyMaterial.clone();
    envMaterial.uniforms = {
      uTime: { value: 0.5 },
      uLightning: { value: 0.18 },
    };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 28), envMaterial);
    envScene.add(sky);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(240, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0x060d18) }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    envScene.add(ground);

    // Wide sodium-amber (#ffaa44) and crimson-neon (#d93829) light bands simulate Saigon streetlamps
    // and signage so wet asphalt, glass, and gunmetal show cinematic reflections even without SSR.
    const sodiumBandMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffaa44).multiplyScalar(2.8),
      side: THREE.DoubleSide,
    });
    const neonBandMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xd93829).multiplyScalar(2.4),
      side: THREE.DoubleSide,
    });
    const coolBandMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x2d6d9e).multiplyScalar(1.6),
      side: THREE.DoubleSide,
    });
    const bandGeo = new THREE.PlaneGeometry(1, 1);

    // Horizon reflection strips along opposite corridors.
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const mat = i % 3 === 0 ? sodiumBandMat : i % 3 === 1 ? neonBandMat : coolBandMat;
      const strip = new THREE.Mesh(bandGeo, mat);
      const radius = 118;
      strip.scale.set(i % 3 === 0 ? 44 : 28, i % 3 === 0 ? 4.5 : 3.2, 1);
      strip.position.set(Math.cos(angle) * radius, 7 + (i % 3) * 4.5, Math.sin(angle) * radius);
      strip.lookAt(0, strip.position.y, 0);
      envScene.add(strip);
    }

    // Overhead diffuse sodium streetlamp rows for long vertical road streaks.
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI * 0.12;
      const overhead = new THREE.Mesh(bandGeo, i % 2 === 0 ? sodiumBandMat : coolBandMat);
      overhead.scale.set(32, 3.6, 1);
      overhead.position.set(Math.cos(angle) * 58, 34, Math.sin(angle) * 58);
      overhead.lookAt(0, 0, 0);
      envScene.add(overhead);
    }

    // Scattered storefront panels (warm amber, red neon, cyan-teal accents).
    const cityColors = [
      new THREE.Color(0xffaa44).multiplyScalar(3.2),
      new THREE.Color(0xd93829).multiplyScalar(2.6),
      new THREE.Color(0x3a92c4).multiplyScalar(1.9),
      new THREE.Color(0xffc97a).multiplyScalar(2.5),
    ];
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2 + Math.sin(i * 12.7) * 0.08;
      const radius = 128 + (i % 4) * 7;
      const width = 4 + (i % 5) * 2.1;
      const height = 1.6 + (i % 3) * 1.4;
      const panel = new THREE.Mesh(
        bandGeo,
        new THREE.MeshBasicMaterial({ color: cityColors[i % cityColors.length], side: THREE.DoubleSide }),
      );
      panel.scale.set(width, height, 1);
      panel.position.set(Math.cos(angle) * radius, 3 + (i % 5) * 3.8, Math.sin(angle) * radius);
      panel.lookAt(0, panel.position.y, 0);
      envScene.add(panel);
    }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileCubemapShader();
    const target = pmrem.fromScene(envScene, 0.03, 0.1, 500);
    pmrem.dispose();

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    envScene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        geometries.add(object.geometry);
        const mats = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of mats) materials.add(material);
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    return target;
  }

  applySettings(settings: SettingsData): void {
    this.settings = settings;
    this.camera.fov = settings.fov;
    this.camera.updateProjectionMatrix();
    this.setResolutionScale(settings.resolutionScale);
    const enabled = settings.shadowQuality !== 'off';
    this.renderer.shadowMap.enabled = enabled;
    this.sun.castShadow = enabled;
    const size = this.shadowMapSize(settings);
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    this.sun.shadow.needsUpdate = true;

    const quality = settings.quality;
    if (quality === 'performance') {
      this.baseExposure = 1.06;
      this.baseFogDensity = 0.011;
      this.scene.environmentIntensity = 0.78;
    } else if (quality === 'medium') {
      this.baseExposure = 1.1;
      this.baseFogDensity = 0.0125;
      this.scene.environmentIntensity = 0.85;
    } else if (quality === 'ultra') {
      this.baseExposure = 1.16;
      this.baseFogDensity = 0.015;
      this.scene.environmentIntensity = 0.96;
    } else {
      this.baseExposure = 1.14;
      this.baseFogDensity = 0.014;
      this.scene.environmentIntensity = 0.9;
    }
    this.renderer.toneMappingExposure = this.baseExposure;
    this.fog.density = this.baseFogDensity;
  }

  /** 2048 only on capable desktops; phones and performance/medium presets use 1024. */
  private shadowMapSize(settings: SettingsData): number {
    const lightPreset = settings.quality === 'performance' || settings.quality === 'medium';
    if (lightPreset || isMobileDevice() || settings.shadowQuality !== 'high') return 1024;
    return 2048;
  }

  private computePixelRatio(scale: number): number {
    const cap = isMobileDevice() ? MAX_PIXEL_RATIO_MOBILE : MAX_PIXEL_RATIO_DESKTOP;
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    return Math.min(cap, Math.max(0.5, dpr * scale));
  }

  setResolutionScale(scale: number): void {
    this.resolutionScale = Math.min(1.25, Math.max(0.5, scale));
    this.renderer.setPixelRatio(this.computePixelRatio(this.resolutionScale));
    this.renderer.setSize(this.width, this.height, false);
  }

  /**
   * Keeps the sun's orthographic shadow map centred on the player/camera with a tight 68 m
   * frustum (≈ 3× the texel density of the old 184 m box) and snaps it to the texel grid in
   * light space so moving shadows do not shimmer.
   */
  private updateSunShadowFrustum(): void {
    const cam = this.camera.position;
    this.shadowFocus.set(cam.x, 0, cam.z);
    const mapSize = Math.max(1, this.sun.shadow.mapSize.x || 2048);
    const texel = (SHADOW_HALF_EXTENT * 2) / mapSize;
    this.shadowRight.crossVectors(WORLD_UP, this.shadowBack).normalize();
    this.shadowUp.crossVectors(this.shadowBack, this.shadowRight).normalize();
    const rx = Math.round(this.shadowFocus.dot(this.shadowRight) / texel) * texel;
    const uy = Math.round(this.shadowFocus.dot(this.shadowUp) / texel) * texel;
    const along = this.shadowFocus.dot(this.shadowBack);
    this.sun.target.position
      .set(0, 0, 0)
      .addScaledVector(this.shadowRight, rx)
      .addScaledVector(this.shadowUp, uy)
      .addScaledVector(this.shadowBack, along);
    this.sun.position.copy(this.shadowBack).multiplyScalar(SUN_BACK_DISTANCE).add(this.sun.target.position);
    this.sun.target.updateMatrixWorld();
  }

  getResolutionScale(): number {
    return this.resolutionScale;
  }

  setBaseFov(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height, false);
  }

  flashLightning(amount: number): void {
    this.lightning = Math.max(this.lightning, Math.max(0, Math.min(1.4, amount)));
  }

  get lightningLevel(): number {
    return this.lightning;
  }

  update(dt: number, elapsed: number): void {
    // Follow the player so the high-resolution shadow frustum stays sharp nearby.
    this.updateSunShadowFrustum();
    this.lightning *= Math.exp(-dt * 6.2);
    if (this.lightning < 0.001) this.lightning = 0;
    const flash = this.lightning;

    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.skyMaterial.uniforms.uLightning.value = flash;
    this.sky.position.copy(this.camera.position);
    this.sky.position.y = Math.max(0, this.camera.position.y - 10);

    this.fog.color.copy(this.baseFog).lerp(this.flashFog, flash * 0.68);
    this.fog.density = Math.max(0.008, this.baseFogDensity - flash * 0.0025);

    this.sun.intensity = 1.15 + flash * 4.6;
    this.hemi.intensity = 0.55 + flash * 1.4;
    this.ambient.intensity = 0.35 + flash * 0.7;
    this.lightningLight.intensity = flash * 7.5;

    if (this.settings.quality !== 'performance') {
      this.renderer.toneMappingExposure = Math.min(1.24, this.baseExposure + flash * 0.08);
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.envTarget.dispose();
    this.scene.environment = null;
    this.sky.geometry.dispose();
    this.skyMaterial.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
