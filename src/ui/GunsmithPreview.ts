import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildGunsmithStand, buildWeaponModel, type WeaponModel } from '../game/WeaponModels';
import type { EquippedAttachments, WeaponId } from '../game/WeaponData';

/**
 * Dedicated miniature WebGL scene for the gunsmith. Renders the same procedural
 * weapon model used by the first-person viewmodel on a glowing turntable with
 * cool / warm rim lights, an HDR room environment and drag-to-rotate input.
 */
export class GunsmithPreview {
  private readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly turntable: THREE.Group;
  private readonly stand: { group: THREE.Group; dispose: () => void };
  private readonly glowGeometry: THREE.BufferGeometry;
  private readonly glowMaterial: THREE.MeshBasicMaterial;
  private readonly glowDisc: THREE.Mesh;
  private readonly envTexture: THREE.Texture;
  private model: WeaponModel | null = null;
  private weaponId: WeaponId = 'stv380';

  private running = false;
  private rafId = 0;
  private lastTime = 0;
  private angle = 2.24;
  private dragging = false;
  private pointerId: number | null = null;
  private lastPointerX = 0;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const parent = canvas.parentElement;
    if (!parent) throw new Error('Gunsmith preview canvas requires a positioned parent element.');
    this.container = parent;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();

    // Soft HDR reflections from a procedural room, no external assets required.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(room, 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.62;
    if (typeof room.dispose === 'function') room.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    this.camera.position.set(0, 2.05, 6.7);
    this.camera.lookAt(0, 0.95, 0);

    this.turntable = new THREE.Group();
    this.turntable.rotation.y = this.angle;
    this.scene.add(this.turntable);

    this.stand = buildGunsmithStand();
    this.turntable.add(this.stand.group);

    this.glowGeometry = new THREE.CircleGeometry(2.55, 56);
    this.glowMaterial = new THREE.MeshBasicMaterial({
      color: 0x1a6d82,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.glowDisc = new THREE.Mesh(this.glowGeometry, this.glowMaterial);
    this.glowDisc.rotation.x = -Math.PI / 2;
    this.glowDisc.position.y = -0.185;
    this.scene.add(this.glowDisc);

    // Key light: cold flood light from the front-left.
    const key = new THREE.DirectionalLight(0xdcefff, 2.35);
    key.position.set(3.4, 5.2, 4.6);
    this.scene.add(key);

    // Rim light: icy cyan from behind-right for a crisp silhouette.
    const rimCool = new THREE.DirectionalLight(0x4fe3ff, 2.6);
    rimCool.position.set(-4.6, 3.2, -4.2);
    this.scene.add(rimCool);

    // Rim light: sodium amber from behind-left echoing the street lamps outside.
    const rimWarm = new THREE.DirectionalLight(0xffb057, 1.85);
    rimWarm.position.set(4.4, 2.1, -4.4);
    this.scene.add(rimWarm);

    const fill = new THREE.HemisphereLight(0x6ea8c4, 0x05090d, 0.6);
    this.scene.add(fill);

    const underGlow = new THREE.PointLight(0x2dd4e8, 8, 7, 2);
    underGlow.position.set(0, 0.55, 2.2);
    this.scene.add(underGlow);

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('lostpointercapture', this.onPointerUp);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.running) return;
        this.resize();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  setWeapon(weaponId: WeaponId, equipped: EquippedAttachments): void {
    if (this.disposed) return;
    if (this.model) {
      this.turntable.remove(this.model.group);
      this.model.dispose();
      this.model = null;
    }
    this.weaponId = weaponId;
    const model = buildWeaponModel(weaponId, equipped);
    model.group.scale.setScalar(2.28);
    model.group.position.set(0, 1.1, 0);
    model.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });
    this.turntable.add(model.group);
    this.model = model;
    if (!this.running) this.renderOnce();
  }

  open(): void {
    if (this.disposed || this.running) return;
    this.running = true;
    this.resize();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  close(): void {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.dragging = false;
    this.pointerId = null;
    this.canvas.classList.remove('dragging');
  }

  get currentWeaponId(): WeaponId {
    return this.weaponId;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.close();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('lostpointercapture', this.onPointerUp);
    if (this.model) {
      this.turntable.remove(this.model.group);
      this.model.dispose();
      this.model = null;
    }
    this.stand.dispose();
    this.scene.remove(this.glowDisc);
    this.glowGeometry.dispose();
    this.glowMaterial.dispose();
    this.envTexture.dispose();
    this.scene.environment = null;
    this.scene.clear();
    this.renderer.dispose();
  }

  private tick = (now: number): void => {
    if (!this.running || this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    if (!this.dragging) {
      this.angle += dt * 0.34;
    }
    this.turntable.rotation.y = this.angle;
    this.renderer.render(this.scene, this.camera);
  };

  private renderOnce(): void {
    if (this.disposed) return;
    this.turntable.rotation.y = this.angle;
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const width = Math.max(220, Math.round(this.container.clientWidth || 480));
    const height = Math.max(200, Math.round(this.container.clientHeight || 320));
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderOnce();
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    this.dragging = true;
    this.pointerId = event.pointerId;
    this.lastPointerX = event.clientX;
    this.canvas.classList.add('dragging');
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture may fail on older touch browsers; dragging still works. */
    }
    event.preventDefault();
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging || event.pointerId !== this.pointerId) return;
    const dx = event.clientX - this.lastPointerX;
    this.lastPointerX = event.clientX;
    this.angle += dx * 0.012;
    this.turntable.rotation.y = this.angle;
    event.preventDefault();
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (this.pointerId !== null && event.pointerId !== this.pointerId) return;
    this.dragging = false;
    this.pointerId = null;
    this.canvas.classList.remove('dragging');
  };
}
