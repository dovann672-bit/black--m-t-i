import * as THREE from 'three';
import type { SettingsData } from './Settings';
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
  private readonly baseFog = new THREE.Color(0x070d16);
  private readonly flashFog = new THREE.Color(0x9db7d6);
  private readonly envTarget: THREE.WebGLRenderTarget;
  private settings: SettingsData;
  private resolutionScale = 1;
  private width = 1;
  private height = 1;
  private lightning = 0;
  private disposed = false;

  constructor(container: HTMLElement, settings: SettingsData) {
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false,
    });
    this.renderer.setClearColor(0x05080d, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * settings.resolutionScale);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.className = 'game-canvas';

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x070d16, 0.024);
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
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 240;
    this.sun.shadow.camera.left = -92;
    this.sun.shadow.camera.right = 92;
    this.sun.shadow.camera.top = 92;
    this.sun.shadow.camera.bottom = -92;
    this.sun.shadow.bias = -0.00045;
    this.sun.shadow.normalBias = 0.035;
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
    this.scene.environmentIntensity = 0.8;

    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applySettings(settings);
  }

  private buildEnvironment(): THREE.WebGLRenderTarget {
    const envScene = new THREE.Scene();
    const envMaterial = this.skyMaterial.clone();
    envMaterial.uniforms = {
      uTime: { value: 0.5 },
      uLightning: { value: 0.25 },
    };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 28), envMaterial);
    envScene.add(sky);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(240, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0x05070a) }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    envScene.add(ground);

    const cityColors = [
      new THREE.Color(3.4, 1.5, 0.45),
      new THREE.Color(0.4, 1.35, 2.1),
      new THREE.Color(2.1, 0.3, 0.35),
      new THREE.Color(2.6, 1.8, 0.7),
    ];
    for (let i = 0; i < 22; i++) {
      const angle = (i / 22) * Math.PI * 2 + Math.sin(i * 12.7) * 0.08;
      const radius = 125 + (i % 4) * 7;
      const width = 3 + (i % 5) * 1.7;
      const height = 1.5 + (i % 3) * 1.4;
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ color: cityColors[i % cityColors.length], side: THREE.DoubleSide }),
      );
      panel.position.set(Math.cos(angle) * radius, 3 + (i % 5) * 3.6, Math.sin(angle) * radius);
      panel.lookAt(0, panel.position.y, 0);
      envScene.add(panel);
    }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileCubemapShader();
    const target = pmrem.fromScene(envScene, 0.035, 0.1, 500);
    pmrem.dispose();

    envScene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
    });
    sky.geometry.dispose();
    envMaterial.dispose();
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
    const size = settings.shadowQuality === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    this.sun.shadow.needsUpdate = true;
    this.renderer.toneMappingExposure = settings.quality === 'performance' ? 1.05 : 1.15;
  }

  setResolutionScale(scale: number): void {
    this.resolutionScale = Math.min(1.25, Math.max(0.5, scale));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * this.resolutionScale);
    this.renderer.setSize(this.width, this.height, false);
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
    this.lightning *= Math.exp(-dt * 6.2);
    if (this.lightning < 0.001) this.lightning = 0;
    const flash = this.lightning;

    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.skyMaterial.uniforms.uLightning.value = flash;
    this.sky.position.copy(this.camera.position);
    this.sky.position.y = Math.max(0, this.camera.position.y - 10);

    this.fog.color.copy(this.baseFog).lerp(this.flashFog, flash * 0.68);
    this.fog.density = 0.024 - flash * 0.004;

    this.sun.intensity = 1.15 + flash * 4.6;
    this.hemi.intensity = 0.55 + flash * 1.4;
    this.ambient.intensity = 0.35 + flash * 0.7;
    this.lightningLight.intensity = flash * 7.5;

    if (this.settings.quality !== 'performance') {
      this.renderer.toneMappingExposure = 1.15 + flash * 0.12;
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
