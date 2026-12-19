import * as THREE from 'three';
import type { Engine } from './Engine';
import type { AudioManager } from './AudioManager';
import type { RainDensity, SettingsData } from './Settings';

const NEAR_MAX = 3600;
const FAR_MAX = 4800;
const SPLASH_MAX = 950;

const RAIN_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uFall;
  uniform float uBox;
  uniform float uHeight;
  uniform vec3 uCamera;
  uniform vec2 uWind;
  uniform float uOpacity;
  uniform float uLightning;
  attribute float aEnd;
  attribute float aSpeed;
  attribute float aLen;
  varying float vAlpha;

  void main() {
    float y = mod(position.y - uTime * aSpeed, uHeight);
    vec2 windShift = uWind * (uHeight - y) / uFall;
    vec2 xz = mod(position.xz + windShift - uCamera.xz, uBox) - uBox * 0.5 + uCamera.xz;
    vec3 basePos = vec3(xz.x, uCamera.y - 4.0 + y, xz.y);
    vec3 velocity = normalize(vec3(uWind.x, -uFall, uWind.y));
    vec3 world = basePos + velocity * aLen * aEnd;
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float distanceToCamera = length(xz - uCamera.xz);
    float edgeFade = 1.0 - smoothstep(uBox * 0.3, uBox * 0.5, distanceToCamera);
    float topFade = smoothstep(0.0, 1.2, y);
    vAlpha = uOpacity * edgeFade * topFade * mix(1.0, 0.35, aEnd) * (0.72 + uLightning * 1.8);
  }
`;

const RAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uLightning;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.005) discard;
    gl_FragColor = vec4(uColor * (1.0 + uLightning * 1.35), vAlpha);
  }
`;

const SPLASH_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uBox;
  uniform float uPixelRatio;
  uniform float uOpacity;
  uniform float uLightning;
  uniform float uSize;
  uniform vec3 uCamera;
  attribute float aPhase;
  attribute float aRate;
  varying float vCycle;
  varying float vAlpha;

  void main() {
    float cycle = fract(uTime * aRate + aPhase);
    vec2 xz = mod(position.xz - uCamera.xz, uBox) - uBox * 0.5 + uCamera.xz;
    vec3 world = vec3(xz.x, 0.055, xz.y);
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float depth = max(1.0, -mvPosition.z);
    gl_PointSize = uSize * (0.35 + cycle * 1.65) * uPixelRatio * (92.0 / depth);
    float edgeFade = 1.0 - smoothstep(uBox * 0.3, uBox * 0.5, length(xz - uCamera.xz));
    vCycle = cycle;
    vAlpha = (1.0 - cycle) * (0.55 + 0.95 * uLightning) * uOpacity * edgeFade;
  }
`;

const SPLASH_FRAGMENT = /* glsl */ `
  uniform float uLightning;
  varying float vCycle;
  varying float vAlpha;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p) * 2.0;
    float radius = 0.12 + vCycle * 0.74;
    float ring = smoothstep(0.17, 0.0, abs(d - radius));
    float core = smoothstep(0.22, 0.0, d) * (1.0 - smoothstep(0.0, 0.32, vCycle));
    float alpha = (ring * 0.85 + core * 0.9) * vAlpha;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(vec3(0.6, 0.73, 0.9) * (1.0 + uLightning * 1.5), alpha);
  }
`;

interface PendingFlash {
  delay: number;
  amount: number;
}

interface RainLayer {
  lines: THREE.LineSegments;
  material: THREE.ShaderMaterial;
  maxDrops: number;
  baseOpacity: number;
  box: number;
}

/**
 * Tropical storm director: two GPU-animated rain layers, ground splash
 * points, procedural forked lightning with double-flash timing and delayed
 * thunder. Every particle is positioned in the vertex shader relative to the
 * camera so the storm is effectively infinite at a fixed GPU cost.
 */
export class WeatherSystem {
  readonly root = new THREE.Group();
  onStrike: ((distance: number, intensity: number) => void) | null = null;

  private readonly engine: Engine;
  private readonly audio: AudioManager;
  private readonly nearLayer: RainLayer;
  private readonly farLayer: RainLayer;
  private readonly splashPoints: THREE.Points;
  private readonly splashMaterial: THREE.ShaderMaterial;
  private readonly boltMain: THREE.LineSegments;
  private readonly boltBranch: THREE.LineSegments;
  private readonly boltMainMaterial: THREE.LineBasicMaterial;
  private readonly boltBranchMaterial: THREE.LineBasicMaterial;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private pendingFlashes: PendingFlash[] = [];
  private density: RainDensity = 'heavy';
  private reducedLightning = false;
  private nextStrike = 7;
  private boltLife = 0;
  private boltDuration = 0.28;
  private disposed = false;

  constructor(engine: Engine, audio: AudioManager) {
    this.engine = engine;
    this.audio = audio;
    this.root.name = 'WEATHER_SYSTEM';
    this.engine.scene.add(this.root);

    const wind = new THREE.Vector2(2.4, 0.8);
    this.nearLayer = this.createRainLayer(NEAR_MAX, 26, 21, 18, 1.25, 0.34, wind);
    this.farLayer = this.createRainLayer(FAR_MAX, 74, 34, 22, 2.5, 0.2, wind);

    const splashGeometry = new THREE.BufferGeometry();
    const splashPositions = new Float32Array(SPLASH_MAX * 3);
    const splashPhase = new Float32Array(SPLASH_MAX);
    const splashRate = new Float32Array(SPLASH_MAX);
    const splashBox = 40;
    for (let i = 0; i < SPLASH_MAX; i++) {
      splashPositions[i * 3] = Math.random() * splashBox;
      splashPositions[i * 3 + 1] = 0;
      splashPositions[i * 3 + 2] = Math.random() * splashBox;
      splashPhase[i] = Math.random();
      splashRate[i] = 1.1 + Math.random() * 1.4;
    }
    splashGeometry.setAttribute('position', new THREE.BufferAttribute(splashPositions, 3));
    splashGeometry.setAttribute('aPhase', new THREE.BufferAttribute(splashPhase, 1));
    splashGeometry.setAttribute('aRate', new THREE.BufferAttribute(splashRate, 1));
    splashGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400);
    this.ownedGeometries.push(splashGeometry);

    this.splashMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBox: { value: splashBox },
        uPixelRatio: { value: engine.renderer.getPixelRatio() },
        uOpacity: { value: 0.55 },
        uLightning: { value: 0 },
        uSize: { value: 1.55 },
        uCamera: { value: new THREE.Vector3() },
      },
      vertexShader: SPLASH_VERTEX,
      fragmentShader: SPLASH_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.splashPoints = new THREE.Points(splashGeometry, this.splashMaterial);
    this.splashPoints.frustumCulled = false;
    this.splashPoints.renderOrder = 3;
    this.root.add(this.splashPoints);

    this.boltMainMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(2.6, 3.4, 5.0),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    this.boltBranchMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(1.15, 1.5, 2.3),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    const emptyGeometry = new THREE.BufferGeometry();
    emptyGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.boltMain = new THREE.LineSegments(emptyGeometry.clone(), this.boltMainMaterial);
    this.boltBranch = new THREE.LineSegments(emptyGeometry.clone(), this.boltBranchMaterial);
    this.ownedGeometries.push(emptyGeometry);
    this.ownedGeometries.push(this.boltMain.geometry, this.boltBranch.geometry);
    this.boltMain.frustumCulled = false;
    this.boltBranch.frustumCulled = false;
    this.boltMain.visible = false;
    this.boltBranch.visible = false;
    this.boltMain.renderOrder = 4;
    this.boltBranch.renderOrder = 4;
    this.root.add(this.boltMain, this.boltBranch);

    this.nextStrike = 5 + Math.random() * 6;
  }

  private createRainLayer(
    maxDrops: number,
    box: number,
    height: number,
    fallSpeed: number,
    streakLength: number,
    baseOpacity: number,
    wind: THREE.Vector2,
  ): RainLayer {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(maxDrops * 2 * 3);
    const ends = new Float32Array(maxDrops * 2);
    const speeds = new Float32Array(maxDrops * 2);
    const lengths = new Float32Array(maxDrops * 2);
    for (let i = 0; i < maxDrops; i++) {
      const x = Math.random() * box;
      const y = Math.random() * height;
      const z = Math.random() * box;
      const speed = fallSpeed * (0.82 + Math.random() * 0.36);
      const length = streakLength * (0.55 + Math.random() * 0.85);
      for (let end = 0; end < 2; end++) {
        const index = i * 2 + end;
        positions[index * 3] = x;
        positions[index * 3 + 1] = y;
        positions[index * 3 + 2] = z;
        ends[index] = end;
        speeds[index] = speed;
        lengths[index] = length;
      }
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geometry.setAttribute('aLen', new THREE.BufferAttribute(lengths, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    this.ownedGeometries.push(geometry);

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFall: { value: fallSpeed },
        uBox: { value: box },
        uHeight: { value: height },
        uCamera: { value: new THREE.Vector3() },
        uWind: { value: wind },
        uOpacity: { value: baseOpacity },
        uLightning: { value: 0 },
        uColor: { value: new THREE.Color(0.56, 0.7, 0.9) },
      },
      vertexShader: RAIN_VERTEX,
      fragmentShader: RAIN_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const lines = new THREE.LineSegments(geometry, material);
    lines.frustumCulled = false;
    lines.renderOrder = 2;
    this.root.add(lines);
    return { lines, material, maxDrops, baseOpacity, box };
  }

  setDensity(level: RainDensity): void {
    this.density = level;
    const factor = level === 'heavy' ? 1 : level === 'medium' ? 0.66 : 0.36;
    for (const layer of [this.nearLayer, this.farLayer]) {
      const visibleDrops = Math.max(1, Math.floor(layer.maxDrops * factor));
      layer.lines.geometry.setDrawRange(0, visibleDrops * 2);
      (layer.material.uniforms.uOpacity as { value: number }).value =
        layer.baseOpacity * (level === 'low' ? 0.85 : 1);
    }
    const splashVisible = Math.max(1, Math.floor(SPLASH_MAX * factor));
    this.splashPoints.geometry.setDrawRange(0, splashVisible);
    (this.splashMaterial.uniforms.uOpacity as { value: number }).value = level === 'heavy' ? 0.58 : 0.45;
    this.audio.setRainDensity(level);
  }

  getDensity(): RainDensity {
    return this.density;
  }

  setReducedLightning(reduced: boolean): void {
    this.reducedLightning = reduced;
    if (reduced && this.nextStrike > 34) {
      this.nextStrike = 22 + Math.random() * 14;
    }
  }

  triggerLightning(intensity = 1): void {
    if (this.disposed) return;
    this.strike(intensity);
  }

  private strike(strengthOverride?: number): void {
    const camera = this.engine.camera;
    const strength = strengthOverride ?? (this.reducedLightning ? 0.5 : 0.85 + Math.random() * 0.25);
    const angle = Math.random() * Math.PI * 2;
    const distance = 30 + Math.random() * 42;
    const start = new THREE.Vector3(
      camera.position.x + Math.cos(angle) * distance,
      55 + Math.random() * 12,
      camera.position.z + Math.sin(angle) * distance,
    );
    const end = new THREE.Vector3(
      start.x + (Math.random() - 0.5) * 26,
      0.4,
      start.z + (Math.random() - 0.5) * 26,
    );
    this.buildBolt(start, end, strength >= 0.6 ? 4 : 2);
    this.boltLife = this.boltDuration;
    this.boltMain.visible = true;
    this.boltBranch.visible = true;
    this.boltMainMaterial.opacity = 1;
    this.boltBranchMaterial.opacity = 0.9;

    this.pendingFlashes = [
      { delay: 0, amount: strength * 1.15 },
      { delay: 0.085, amount: strength * 0.72 },
      { delay: 0.19, amount: strength * 0.42 },
    ];
    const delay = 0.55 + distance * 0.022 + Math.random() * 0.3;
    this.audio.thunder(strength, delay);
    if (this.onStrike) this.onStrike(distance, strength);
  }

  private buildBolt(start: THREE.Vector3, end: THREE.Vector3, branchCount: number): void {
    const segments = 14;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const point = start.clone().lerp(end, t);
      const spread = Math.sin(Math.PI * t) * (3.4 + Math.random() * 3.6) * (0.25 + t * 0.75);
      point.x += (Math.random() - 0.5) * spread * 2.2;
      point.z += (Math.random() - 0.5) * spread * 2.2;
      point.y += (Math.random() - 0.5) * spread * 0.4;
      points.push(point);
    }
    const mainPositions: number[] = [];
    for (let i = 0; i < segments; i++) {
      mainPositions.push(points[i].x, points[i].y, points[i].z, points[i + 1].x, points[i + 1].y, points[i + 1].z);
    }
    const branchPositions: number[] = [];
    for (let b = 0; b < branchCount; b++) {
      const index = 2 + Math.floor(Math.random() * (segments - 5));
      const origin = points[index];
      const towardCamera = Math.atan2(origin.z - end.z, origin.x - end.x);
      const branchAngle = towardCamera + (Math.random() - 0.5) * 2.4;
      let current = origin.clone();
      const steps = 4 + Math.floor(Math.random() * 3);
      const stepLength = 2.4 + Math.random() * 4.2;
      for (let s = 0; s < steps; s++) {
        const next = current.clone().add(
          new THREE.Vector3(
            Math.cos(branchAngle) * stepLength + (Math.random() - 0.5) * 2.4,
            -(0.9 + Math.random() * 2.6),
            Math.sin(branchAngle) * stepLength + (Math.random() - 0.5) * 2.4,
          ),
        );
        next.y = Math.max(0.6, next.y);
        branchPositions.push(current.x, current.y, current.z, next.x, next.y, next.z);
        current = next;
      }
    }

    const swapGeometry = (mesh: THREE.LineSegments, values: number[]): void => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(values, 3));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 600);
      mesh.geometry.dispose();
      mesh.geometry = geometry;
      this.ownedGeometries.push(geometry);
    };
    swapGeometry(this.boltMain, mainPositions);
    swapGeometry(this.boltBranch, branchPositions);
  }

  update(delta: number, elapsed: number, camera: THREE.PerspectiveCamera, settings: SettingsData): void {
    if (this.disposed) return;
    if (settings.rainDensity !== this.density) this.setDensity(settings.rainDensity);
    this.reducedLightning = settings.reducedLightning;

    const gust = Math.sin(elapsed * 0.27) * 0.9 + Math.sin(elapsed * 0.73) * 0.35;
    const windX = 2.2 + gust;
    const windZ = 0.75 + Math.cos(elapsed * 0.21) * 0.6;
    const lightning = Math.min(1.5, this.engine.lightningLevel);
    const pixelRatio = this.engine.renderer.getPixelRatio();

    for (const layer of [this.nearLayer, this.farLayer]) {
      const uniforms = layer.material.uniforms;
      (uniforms.uTime as { value: number }).value = elapsed;
      (uniforms.uCamera as { value: THREE.Vector3 }).value.copy(camera.position);
      const wind = uniforms.uWind as { value: THREE.Vector2 };
      wind.value.set(windX, windZ);
      (uniforms.uLightning as { value: number }).value = lightning;
    }
    const splashUniforms = this.splashMaterial.uniforms;
    (splashUniforms.uTime as { value: number }).value = elapsed;
    (splashUniforms.uCamera as { value: THREE.Vector3 }).value.copy(camera.position);
    (splashUniforms.uPixelRatio as { value: number }).value = pixelRatio;
    (splashUniforms.uLightning as { value: number }).value = lightning;

    if (this.boltLife > 0) {
      this.boltLife -= delta;
      const fraction = Math.max(0, this.boltLife / this.boltDuration);
      const flicker = 0.65 + 0.35 * Math.sin(elapsed * 95);
      this.boltMainMaterial.opacity = fraction * flicker;
      this.boltBranchMaterial.opacity = fraction * flicker * 0.75;
      if (this.boltLife <= 0) {
        this.boltMain.visible = false;
        this.boltBranch.visible = false;
      }
    }

    for (let i = this.pendingFlashes.length - 1; i >= 0; i--) {
      const flash = this.pendingFlashes[i];
      flash.delay -= delta;
      if (flash.delay <= 0) {
        this.engine.flashLightning(flash.amount);
        this.pendingFlashes.splice(i, 1);
      }
    }

    this.nextStrike -= delta;
    if (this.nextStrike <= 0) {
      this.strike();
      this.nextStrike = this.reducedLightning
        ? 42 + Math.random() * 46
        : 15 + Math.random() * 24;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.engine.scene.remove(this.root);
    this.nearLayer.material.dispose();
    this.farLayer.material.dispose();
    this.splashMaterial.dispose();
    this.boltMainMaterial.dispose();
    this.boltBranchMaterial.dispose();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.boltMain.geometry.dispose();
    this.boltBranch.geometry.dispose();
    this.root.clear();
    this.ownedGeometries.length = 0;
    this.pendingFlashes.length = 0;
  }
}
