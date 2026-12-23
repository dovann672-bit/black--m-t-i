import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
  puddleMask?: THREE.CanvasTexture;
}

export interface SignTextures {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  aspect: number;
}

type Ctx2D = CanvasRenderingContext2D;

class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state += 0x6d2b79f5;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, Ctx2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  return [canvas, ctx];
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function drawNoiseTile(size: number, seed: number, contrast = 1): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  const image = ctx.createImageData(size, size);
  const rng = new Rng(seed);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 128 + (rng.next() - 0.5) * 128 * contrast;
    image.data[i] = v;
    image.data[i + 1] = v;
    image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function overlayNoise(ctx: Ctx2D, width: number, height: number, seed: number, alpha: number, scale = 1): void {
  const tile = drawNoiseTile(256, seed);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = pattern;
  ctx.imageSmoothingEnabled = true;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillRect(0, 0, width / scale, height / scale);
  ctx.restore();
}

function heightToNormal(
  heightCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  strength: number,
): HTMLCanvasElement {
  const srcCtx = heightCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) throw new Error('Unable to read height map.');
  const source = srcCtx.getImageData(0, 0, width, height).data;
  const [canvas, ctx] = makeCanvas(width, height);
  const out = ctx.createImageData(width, height);
  const at = (x: number, y: number): number => {
    const xx = (x + width) % width;
    const yy = (y + height) % height;
    return source[(yy * width + xx) * 4] / 255;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      const dz = 1;
      const length = Math.hypot(dx, dy, dz);
      const i = (y * width + x) * 4;
      out.data[i] = ((dx / length) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / length) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((dz / length) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

function drawBrickPattern(ctx: Ctx2D, x: number, y: number, w: number, h: number, rng: Rng): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#4a2419';
  ctx.fillRect(x, y, w, h);
  const brickW = 44;
  const brickH = 20;
  for (let row = 0; row * brickH < h + brickH; row++) {
    const offset = row % 2 === 0 ? 0 : brickW * 0.5;
    for (let col = -1; col * brickW < w + brickW; col++) {
      const bx = x + col * brickW + offset + 2;
      const by = y + row * brickH + 2;
      const shade = rng.range(0.75, 1.15);
      ctx.fillStyle = `rgb(${Math.floor(104 * shade)},${Math.floor(47 * shade)},${Math.floor(34 * shade)})`;
      ctx.fillRect(bx, by, brickW - 4, brickH - 4);
      ctx.fillStyle = 'rgba(25,10,7,0.25)';
      ctx.fillRect(bx, by + brickH - 6, brickW - 4, 2);
    }
  }
  ctx.restore();
}

function irregularBlob(ctx: Ctx2D, cx: number, cy: number, radius: number, rng: Rng, points = 14): void {
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const r = radius * rng.range(0.55, 1.15);
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r * rng.range(0.6, 1.1);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawPuddleMask(ctx: Ctx2D, size: number, seed: number): void {
  const rng = new Rng(seed);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 11; i++) {
    const cx = rng.range(0.08, 0.92) * size;
    const cy = rng.range(0.08, 0.92) * size;
    const radius = rng.range(0.06, 0.19) * size;
    const blobs = rng.int(2, 4);
    for (let j = 0; j < blobs; j++) {
      const x = cx + rng.range(-0.6, 0.6) * radius;
      const y = cy + rng.range(-0.5, 0.5) * radius;
      const r = radius * rng.range(0.55, 1.1);
      const gradient = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.62, 'rgba(255,255,255,0.92)');
      gradient.addColorStop(0.88, 'rgba(255,255,255,0.28)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, rng.range(0.55, 0.95));
      ctx.translate(-x, -y);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  overlayNoise(ctx, size, size, seed + 9, 0.12, 2);
}

/**
 * All surface detail in the game is authored at runtime on canvases: no remote
 * texture requests, no missing normal maps, no CDN dependency.
 */
export class TextureFactory {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly anisotropy: number;
  private readonly cache = new Map<string, PBRTextureSet>();
  private readonly signCache = new Map<string, SignTextures>();
  private readonly owned: THREE.Texture[] = [];

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    this.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  private texture(
    canvas: HTMLCanvasElement,
    srgb: boolean,
    repeatX = 1,
    repeatY = 1,
  ): THREE.CanvasTexture {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = this.anisotropy;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    this.owned.push(texture);
    return texture;
  }

  private grayscale(value: number): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(4, 4);
    const v = Math.round(Math.min(1, Math.max(0, value)) * 255);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, 0, 4, 4);
    return this.texture(canvas, false);
  }

  private set(key: string, build: () => PBRTextureSet): PBRTextureSet {
    const existing = this.cache.get(key);
    if (existing) return existing;
    const value = build();
    this.cache.set(key, value);
    return value;
  }

  createAsphalt(): PBRTextureSet {
    return this.set('asphalt', () => {
      const size = 1024;
      const rng = new Rng(0x51a9);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      const [maskCanvas, mctx] = makeCanvas(size, size);

      actx.fillStyle = '#181c22';
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#808080';
      hctx.fillRect(0, 0, size, size);
      // Damp asphalt base roughness (~0.45); puddles override down to ~0.06.
      rctx.fillStyle = '#737373';
      rctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 5200; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        const r = rng.range(0.4, 2.4);
        const v = rng.int(35, 100);
        actx.fillStyle = `rgba(${v},${v + 2},${v + 4},${rng.range(0.15, 0.55)})`;
        actx.beginPath();
        actx.arc(x, y, r, 0, Math.PI * 2);
        actx.fill();
        hctx.fillStyle = `rgba(${rng.int(90, 160)},${rng.int(90, 160)},${rng.int(90, 160)},0.25)`;
        hctx.beginPath();
        hctx.arc(x, y, r, 0, Math.PI * 2);
        hctx.fill();
      }

      for (let i = 0; i < 34; i++) {
        actx.strokeStyle = `rgba(5,6,7,${rng.range(0.35, 0.8)})`;
        actx.lineWidth = rng.range(0.6, 2.2);
        hctx.strokeStyle = 'rgba(35,35,35,0.7)';
        hctx.lineWidth = rng.range(1, 3);
        actx.beginPath();
        hctx.beginPath();
        let x = rng.range(0, size);
        let y = rng.range(0, size);
        actx.moveTo(x, y);
        hctx.moveTo(x, y);
        for (let s = 0; s < rng.int(3, 9); s++) {
          x += rng.range(-60, 60);
          y += rng.range(-60, 60);
          actx.lineTo(x, y);
          hctx.lineTo(x, y);
        }
        actx.stroke();
        hctx.stroke();
      }

      for (let i = 0; i < 20; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        const r = rng.range(18, 70);
        const gradient = actx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, 'rgba(5,7,9,0.38)');
        gradient.addColorStop(1, 'rgba(5,7,9,0)');
        actx.fillStyle = gradient;
        actx.fillRect(x - r, y - r, r * 2, r * 2);

        // Matching damp sheen patches varying asphalt roughness smoothly across ~0.35-0.55.
        const rGrad = rctx.createRadialGradient(x, y, 0, x, y, r);
        const shade = rng.int(90, 140);
        rGrad.addColorStop(0, `rgba(${shade},${shade},${shade},0.55)`);
        rGrad.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
        rctx.fillStyle = rGrad;
        rctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      drawPuddleMask(mctx, size, 0x9a21);
      const maskData = mctx.getImageData(0, 0, size, size).data;
      const albedoImage = actx.getImageData(0, 0, size, size);
      const heightImage = hctx.getImageData(0, 0, size, size);
      const roughImage = rctx.getImageData(0, 0, size, size);
      for (let i = 0; i < maskData.length; i += 4) {
        const m = maskData[i + 3] / 255;
        if (m <= 0.01) continue;
        const a = albedoImage.data;
        a[i] = a[i] * (1 - m * 0.82) + 8 * m * 0.82;
        a[i + 1] = a[i + 1] * (1 - m * 0.82) + 14 * m * 0.82;
        a[i + 2] = a[i + 2] * (1 - m * 0.82) + 21 * m * 0.82;
        const h = heightImage.data;
        h[i] = h[i] * (1 - m * 0.92) + 116 * m * 0.92;
        h[i + 1] = h[i] * (1 - m * 0.92) + 116 * m * 0.92;
        h[i + 2] = h[i] * (1 - m * 0.92) + 116 * m * 0.92;
        const r = roughImage.data;
        const rough = r[i] * (1 - m) + 14 * m;
        r[i] = rough;
        r[i + 1] = rough;
        r[i + 2] = rough;
      }
      actx.putImageData(albedoImage, 0, 0);
      hctx.putImageData(heightImage, 0, 0);
      rctx.putImageData(roughImage, 0, 0);

      overlayNoise(actx, size, size, 0x4f2, 0.16, 3);
      overlayNoise(rctx, size, size, 0x117, 0.08, 2);

      return {
        map: this.texture(albedoCanvas, true, 22, 22),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 3.6), false, 22, 22),
        roughnessMap: this.texture(roughCanvas, false, 22, 22),
        puddleMask: this.texture(maskCanvas, false, 22, 22),
      };
    });
  }

  createYellowWall(): PBRTextureSet {
    return this.set('yellow-wall', () => {
      const size = 1024;
      const rng = new Rng(0xb17a);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);

      const base = actx.createLinearGradient(0, 0, 0, size);
      base.addColorStop(0, '#8f713f');
      base.addColorStop(0.42, '#b08a4f');
      base.addColorStop(0.8, '#9a7742');
      base.addColorStop(1, '#5d5434');
      actx.fillStyle = base;
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#d0d0d0';
      hctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#c8c8c8';
      rctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 90; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        const w = rng.range(10, 110);
        const h = rng.range(6, 70);
        actx.fillStyle = `rgba(${rng.int(50, 110)},${rng.int(40, 85)},${rng.int(20, 55)},${rng.range(0.04, 0.16)})`;
        actx.beginPath();
        actx.ellipse(x, y, w, h, rng.range(0, Math.PI), 0, Math.PI * 2);
        actx.fill();
      }

      for (let i = 0; i < 13; i++) {
        const x = rng.range(0, size);
        const y = rng.range(size * 0.15, size * 0.95);
        const w = rng.range(30, 120);
        const h = rng.range(30, 140);
        actx.save();
        irregularBlob(actx, x, y, Math.max(w, h) * 0.6, rng, 13);
        actx.clip();
        drawBrickPattern(actx, x - w, y - h, w * 2, h * 2, rng);
        actx.restore();
        actx.strokeStyle = 'rgba(55,37,20,0.55)';
        actx.lineWidth = 3;
        irregularBlob(actx, x, y, Math.max(w, h) * 0.6, rng, 13);
        actx.stroke();

        hctx.save();
        irregularBlob(hctx, x, y, Math.max(w, h) * 0.6, rng, 13);
        hctx.fillStyle = 'rgba(58,58,58,0.9)';
        hctx.fill();
        hctx.restore();
        rctx.save();
        irregularBlob(rctx, x, y, Math.max(w, h) * 0.6, rng, 13);
        rctx.fillStyle = 'rgba(238,238,238,0.8)';
        rctx.fill();
        rctx.restore();
      }

      for (let i = 0; i < 46; i++) {
        const x = rng.range(0, size);
        const width = rng.range(1, 10);
        const gradient = actx.createLinearGradient(0, 0, 0, size);
        gradient.addColorStop(0, 'rgba(28,32,25,0)');
        gradient.addColorStop(0.3, `rgba(28,32,25,${rng.range(0.08, 0.24)})`);
        gradient.addColorStop(1, 'rgba(12,18,12,0.35)');
        actx.fillStyle = gradient;
        actx.fillRect(x, 0, width, size);
        const rg = rctx.createLinearGradient(0, 0, 0, size);
        rg.addColorStop(0, 'rgba(120,120,120,0)');
        rg.addColorStop(1, 'rgba(110,110,110,0.4)');
        rctx.fillStyle = rg;
        rctx.fillRect(x, 0, width, size);
      }

      for (let i = 0; i < 22; i++) {
        const x = rng.range(0, size);
        const y = size - rng.range(0, size * 0.3);
        const r = rng.range(30, 130);
        const gradient = actx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, `rgba(20,38,24,${rng.range(0.3, 0.65)})`);
        gradient.addColorStop(0.7, 'rgba(28,45,27,0.2)');
        gradient.addColorStop(1, 'rgba(28,45,27,0)');
        actx.fillStyle = gradient;
        actx.beginPath();
        actx.arc(x, y, r, 0, Math.PI * 2);
        actx.fill();
      }

      actx.strokeStyle = 'rgba(40,26,14,0.65)';
      hctx.strokeStyle = 'rgba(40,40,40,0.8)';
      rctx.strokeStyle = 'rgba(90,90,90,0.5)';
      for (let i = 0; i < 28; i++) {
        let x = rng.range(0, size);
        let y = rng.range(0, size);
        const length = rng.int(4, 12);
        actx.beginPath();
        hctx.beginPath();
        rctx.beginPath();
        actx.moveTo(x, y);
        hctx.moveTo(x, y);
        rctx.moveTo(x, y);
        for (let s = 0; s < length; s++) {
          x += rng.range(-18, 18);
          y += rng.range(8, 30);
          actx.lineTo(x, y);
          hctx.lineTo(x, y);
          rctx.lineTo(x, y);
        }
        actx.lineWidth = rng.range(0.6, 1.6);
        hctx.lineWidth = rng.range(0.8, 2);
        rctx.lineWidth = 1;
        actx.stroke();
        hctx.stroke();
        rctx.stroke();
      }

      overlayNoise(actx, size, size, 0x33a1, 0.2, 2.5);
      overlayNoise(rctx, size, size, 0x991, 0.1, 2);
      overlayNoise(hctx, size, size, 0x778, 0.2, 2);

      return {
        map: this.texture(albedoCanvas, true, 2, 2),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 4.2), false, 2, 2),
        roughnessMap: this.texture(roughCanvas, false, 2, 2),
      };
    });
  }

  createCorrugatedIron(): PBRTextureSet {
    return this.set('corrugated-iron', () => {
      const size = 512;
      const rng = new Rng(0x7e12);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      actx.fillStyle = '#465157';
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#808080';
      hctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#777777';
      rctx.fillRect(0, 0, size, size);
      const period = 32;
      for (let x = 0; x < size; x++) {
        const wave = Math.sin((x / period) * Math.PI * 2);
        const light = 0.5 + wave * 0.5;
        actx.fillStyle = `rgba(${Math.floor(38 + light * 38)},${Math.floor(47 + light * 42)},${Math.floor(51 + light * 44)},0.9)`;
        actx.fillRect(x, 0, 1, size);
        const hv = Math.floor(90 + light * 120);
        hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hctx.fillRect(x, 0, 1, size);
      }
      for (let i = 0; i < 30; i++) {
        const x = rng.range(0, size);
        const y = rng.range(size * 0.2, size);
        const r = rng.range(10, 80);
        const gradient = actx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, `rgba(${rng.int(95, 145)},${rng.int(42, 70)},${rng.int(18, 32)},${rng.range(0.4, 0.9)})`);
        gradient.addColorStop(1, 'rgba(90,45,20,0)');
        actx.fillStyle = gradient;
        actx.fillRect(x - r, y - r, r * 2, r * 2);
        rctx.fillStyle = 'rgba(215,215,215,0.55)';
        rctx.beginPath();
        rctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
        rctx.fill();
        hctx.fillStyle = 'rgba(150,150,150,0.35)';
        hctx.beginPath();
        hctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
        hctx.fill();
      }
      for (let i = 0; i < 70; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        actx.fillStyle = `rgba(14,17,18,${rng.range(0.2, 0.65)})`;
        actx.beginPath();
        actx.ellipse(x, y, rng.range(1, 7), rng.range(1, 3), rng.range(0, Math.PI), 0, Math.PI * 2);
        actx.fill();
      }
      for (let x = 0; x < size; x += period) {
        actx.fillStyle = 'rgba(20,24,26,0.4)';
        actx.fillRect(x + 2, 0, 2, size);
      }
      overlayNoise(actx, size, size, 0x113, 0.24, 2);
      overlayNoise(rctx, size, size, 0x114, 0.15, 2);
      return {
        map: this.texture(albedoCanvas, true, 4, 2),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 6), false, 4, 2),
        roughnessMap: this.texture(roughCanvas, false, 4, 2),
      };
    });
  }

  createTiles(): PBRTextureSet {
    return this.set('sidewalk-tiles', () => {
      const size = 512;
      const rng = new Rng(0x1a77);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      actx.fillStyle = '#2c3031';
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#555555';
      hctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#9a9a9a';
      rctx.fillRect(0, 0, size, size);
      const tiles = 8;
      const step = size / tiles;
      for (let ty = 0; ty < tiles; ty++) {
        for (let tx = 0; tx < tiles; tx++) {
          const x = tx * step;
          const y = ty * step;
          const shade = rng.range(0.72, 1.05);
          actx.fillStyle = `rgb(${Math.floor(91 * shade)},${Math.floor(96 * shade)},${Math.floor(92 * shade)})`;
          actx.fillRect(x + 3, y + 3, step - 6, step - 6);
          actx.fillStyle = 'rgba(24,29,28,0.28)';
          actx.fillRect(x + 3, y + step - 9, step - 6, 5);
          actx.fillStyle = 'rgba(220,230,220,0.08)';
          actx.fillRect(x + 3, y + 3, step - 6, 4);
          const hv = Math.floor(170 + shade * 40);
          hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
          hctx.fillRect(x + 3, y + 3, step - 6, step - 6);
          const rv = Math.floor(rng.range(48, 100));
          rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
          rctx.fillRect(x + 3, y + 3, step - 6, step - 6);
        }
      }
      for (let i = 0; i < 18; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        const r = rng.range(8, 40);
        actx.fillStyle = `rgba(20,28,22,${rng.range(0.06, 0.22)})`;
        actx.beginPath();
        actx.arc(x, y, r, 0, Math.PI * 2);
        actx.fill();
      }
      overlayNoise(actx, size, size, 0x5b2, 0.15, 2);
      overlayNoise(rctx, size, size, 0x5c2, 0.12, 2);
      return {
        map: this.texture(albedoCanvas, true, 6, 6),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 5), false, 6, 6),
        roughnessMap: this.texture(roughCanvas, false, 6, 6),
      };
    });
  }

  createShutter(): PBRTextureSet {
    return this.set('accordion-shutter', () => {
      const size = 512;
      const rng = new Rng(0x21bb);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      actx.fillStyle = '#3c4447';
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#777777';
      hctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#8d8d8d';
      rctx.fillRect(0, 0, size, size);
      const slat = 22;
      for (let x = 0; x < size; x += slat) {
        const gradient = actx.createLinearGradient(x, 0, x + slat, 0);
        gradient.addColorStop(0, '#252c2e');
        gradient.addColorStop(0.3, '#596568');
        gradient.addColorStop(0.62, '#444e50');
        gradient.addColorStop(1, '#1b2123');
        actx.fillStyle = gradient;
        actx.fillRect(x, 0, slat, size);
        const hg = hctx.createLinearGradient(x, 0, x + slat, 0);
        hg.addColorStop(0, '#3a3a3a');
        hg.addColorStop(0.5, '#e0e0e0');
        hg.addColorStop(1, '#2a2a2a');
        hctx.fillStyle = hg;
        hctx.fillRect(x, 0, slat, size);
        rctx.fillStyle = 'rgba(80,80,80,0.55)';
        rctx.fillRect(x, 0, 2, size);
      }
      for (let i = 0; i < 20; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        const r = rng.range(10, 50);
        const gradient = actx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, `rgba(${rng.int(80, 140)},${rng.int(35, 70)},${rng.int(16, 30)},0.7)`);
        gradient.addColorStop(1, 'rgba(80,35,16,0)');
        actx.fillStyle = gradient;
        actx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      actx.save();
      actx.globalAlpha = 0.24;
      actx.strokeStyle = '#c9d1d2';
      actx.lineWidth = 7;
      actx.font = '900 88px "Arial Narrow", "Segoe UI", sans-serif';
      actx.save();
      actx.translate(size * 0.55, size * 0.62);
      actx.rotate(-0.08);
      actx.strokeText('KHU CẤM', -130, 0);
      actx.restore();
      actx.restore();
      overlayNoise(actx, size, size, 0x75a, 0.18, 2);
      return {
        map: this.texture(albedoCanvas, true, 2, 2),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 4.5), false, 2, 2),
        roughnessMap: this.texture(roughCanvas, false, 2, 2),
      };
    });
  }

  createTarp(): PBRTextureSet {
    return this.set('blue-tarp', () => {
      const size = 512;
      const rng = new Rng(0x8a2f);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      actx.fillStyle = '#1e4f86';
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#9a9a9a';
      hctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#9f9f9f';
      rctx.fillRect(0, 0, size, size);
      const stripe = 96;
      for (let x = 0; x < size; x += stripe) {
        actx.fillStyle = '#b7c2c8';
        actx.fillRect(x + stripe * 0.58, 0, stripe * 0.42, size);
      }
      for (let i = 0; i < 30; i++) {
        const x = rng.range(0, size);
        const width = rng.range(2, 14);
        const alpha = rng.range(0.06, 0.2);
        actx.fillStyle = `rgba(255,255,255,${alpha})`;
        actx.fillRect(x, 0, width, size);
        hctx.fillStyle = `rgba(230,230,230,${alpha * 2})`;
        hctx.fillRect(x, 0, width, size);
      }
      for (let i = 0; i < 14; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        actx.strokeStyle = `rgba(10,20,30,${rng.range(0.15, 0.4)})`;
        actx.lineWidth = rng.range(1, 4);
        actx.beginPath();
        actx.moveTo(x, 0);
        actx.bezierCurveTo(x + rng.range(-50, 50), size * 0.3, x + rng.range(-50, 50), size * 0.7, x + rng.range(-30, 30), size);
        actx.stroke();
      }
      const eyelet = 34;
      for (let x = eyelet; x < size; x += stripe) {
        for (let y = eyelet; y < size; y += stripe) {
          actx.fillStyle = '#4c565a';
          actx.beginPath();
          actx.arc(x, y, 5, 0, Math.PI * 2);
          actx.fill();
          actx.strokeStyle = '#222a2d';
          actx.lineWidth = 2;
          actx.stroke();
        }
      }
      overlayNoise(actx, size, size, 0x2c7, 0.12, 2);
      return {
        map: this.texture(albedoCanvas, true, 2, 1),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 3.2), false, 2, 1),
        roughnessMap: this.texture(roughCanvas, false, 2, 1),
      };
    });
  }

  createSandbag(): PBRTextureSet {
    return this.set('sandbag', () => {
      const size = 512;
      const rng = new Rng(0x4d21);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      actx.fillStyle = '#7c704d';
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#a0a0a0';
      hctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#e2e2e2';
      rctx.fillRect(0, 0, size, size);
      actx.strokeStyle = 'rgba(42,38,27,0.24)';
      actx.lineWidth = 1;
      for (let x = 0; x < size; x += 6) {
        actx.beginPath();
        actx.moveTo(x, 0);
        actx.lineTo(x + 18, size);
        actx.stroke();
      }
      for (let y = 0; y < size; y += 6) {
        actx.beginPath();
        actx.moveTo(0, y);
        actx.lineTo(size, y + 14);
        actx.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        const r = rng.range(15, 80);
        actx.fillStyle = `rgba(${rng.int(60, 110)},${rng.int(50, 90)},${rng.int(30, 60)},${rng.range(0.08, 0.25)})`;
        actx.beginPath();
        actx.ellipse(x, y, r, r * 0.5, rng.range(0, Math.PI), 0, Math.PI * 2);
        actx.fill();
      }
      actx.fillStyle = 'rgba(30,27,18,0.3)';
      actx.fillRect(0, 0, size, 12);
      actx.fillRect(0, size - 12, size, 12);
      actx.strokeStyle = 'rgba(30,27,18,0.5)';
      actx.lineWidth = 3;
      actx.setLineDash([9, 7]);
      actx.beginPath();
      actx.moveTo(0, 20);
      actx.lineTo(size, 20);
      actx.stroke();
      overlayNoise(actx, size, size, 0x71c, 0.22, 2);
      return {
        map: this.texture(albedoCanvas, true, 1, 1),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 2.5), false, 1, 1),
        roughnessMap: this.texture(roughCanvas, false, 1, 1),
      };
    });
  }

  createConcrete(): PBRTextureSet {
    return this.set('concrete', () => {
      const size = 512;
      const rng = new Rng(0x33c1);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      actx.fillStyle = '#5f6462';
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#a0a0a0';
      hctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#b0b0b0';
      rctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 220; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        const r = rng.range(1, 18);
        actx.fillStyle = `rgba(${rng.int(40, 105)},${rng.int(42, 110)},${rng.int(40, 100)},${rng.range(0.04, 0.16)})`;
        actx.beginPath();
        actx.arc(x, y, r, 0, Math.PI * 2);
        actx.fill();
      }
      for (let i = 0; i < 18; i++) {
        let x = rng.range(0, size);
        let y = rng.range(0, size);
        actx.strokeStyle = `rgba(25,29,28,${rng.range(0.25, 0.6)})`;
        hctx.strokeStyle = 'rgba(50,50,50,0.7)';
        actx.lineWidth = rng.range(0.6, 2.2);
        hctx.lineWidth = 2;
        actx.beginPath();
        hctx.beginPath();
        actx.moveTo(x, y);
        hctx.moveTo(x, y);
        for (let s = 0; s < 7; s++) {
          x += rng.range(-25, 25);
          y += rng.range(5, 35);
          actx.lineTo(x, y);
          hctx.lineTo(x, y);
        }
        actx.stroke();
        hctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const x = rng.range(0, size);
        const gradient = actx.createLinearGradient(0, 0, 0, size);
        gradient.addColorStop(0, 'rgba(30,35,32,0)');
        gradient.addColorStop(1, 'rgba(30,35,32,0.32)');
        actx.fillStyle = gradient;
        actx.fillRect(x, 0, rng.range(4, 24), size);
      }
      overlayNoise(actx, size, size, 0x994, 0.2, 2);
      return {
        map: this.texture(albedoCanvas, true, 2, 2),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 3.5), false, 2, 2),
        roughnessMap: this.texture(roughCanvas, false, 2, 2),
      };
    });
  }

  createWoodCrate(): PBRTextureSet {
    return this.set('wood-crate', () => {
      const size = 512;
      const rng = new Rng(0x5c31);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [heightCanvas, hctx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      actx.fillStyle = '#4a3927';
      actx.fillRect(0, 0, size, size);
      hctx.fillStyle = '#9a9a9a';
      hctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#c0c0c0';
      rctx.fillRect(0, 0, size, size);
      const plank = size / 5;
      for (let p = 0; p < 5; p++) {
        const y = p * plank;
        const shade = rng.range(0.8, 1.2);
        actx.fillStyle = `rgb(${Math.floor(92 * shade)},${Math.floor(67 * shade)},${Math.floor(42 * shade)})`;
        actx.fillRect(0, y + 3, size, plank - 6);
        for (let g = 0; g < 18; g++) {
          actx.strokeStyle = `rgba(${rng.int(35, 70)},${rng.int(25, 50)},${rng.int(15, 30)},${rng.range(0.1, 0.3)})`;
          actx.lineWidth = rng.range(0.5, 2);
          actx.beginPath();
          const gy = y + rng.range(4, plank - 4);
          actx.moveTo(0, gy);
          actx.bezierCurveTo(size * 0.3, gy + rng.range(-4, 4), size * 0.7, gy + rng.range(-4, 4), size, gy);
          actx.stroke();
        }
        actx.fillStyle = 'rgba(20,13,8,0.5)';
        actx.fillRect(0, y, size, 3);
        actx.fillStyle = 'rgba(220,200,160,0.08)';
        actx.fillRect(0, y + 3, size, 2);
      }
      actx.fillStyle = '#252a2a';
      actx.fillRect(0, 0, 18, size);
      actx.fillRect(size - 18, 0, 18, size);
      actx.fillRect(0, 0, size, 14);
      actx.fillRect(0, size - 14, size, 14);
      actx.fillStyle = 'rgba(40,50,35,0.65)';
      actx.fillRect(size * 0.2, size * 0.32, size * 0.6, size * 0.34);
      actx.strokeStyle = '#c4c9b0';
      actx.lineWidth = 2;
      actx.strokeRect(size * 0.2, size * 0.32, size * 0.6, size * 0.34);
      actx.fillStyle = '#cfd4bb';
      actx.font = '700 34px "Arial Narrow", "Segoe UI", sans-serif';
      actx.textAlign = 'center';
      actx.textBaseline = 'middle';
      actx.fillText('HÒM TIẾP TẾ', size / 2, size * 0.44);
      actx.font = '500 18px "Arial", sans-serif';
      actx.fillText('QUÂN Y / 07', size / 2, size * 0.54);
      overlayNoise(actx, size, size, 0x221, 0.18, 2);
      return {
        map: this.texture(albedoCanvas, true, 1, 1),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 2.5), false, 1, 1),
        roughnessMap: this.texture(roughCanvas, false, 1, 1),
      };
    });
  }

  createBrushedMetal(): PBRTextureSet {
    return this.set('brushed-metal', () => {
      const size = 256;
      const rng = new Rng(0x6d4);
      const [albedoCanvas, actx] = makeCanvas(size, size);
      const [roughCanvas, rctx] = makeCanvas(size, size);
      actx.fillStyle = '#8b9295';
      actx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#5a5a5a';
      rctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 900; i++) {
        const y = rng.range(0, size);
        const alpha = rng.range(0.02, 0.14);
        actx.strokeStyle = `rgba(${rng.next() > 0.5 ? 255 : 20},${rng.next() > 0.5 ? 255 : 30},${rng.next() > 0.5 ? 255 : 35},${alpha})`;
        actx.lineWidth = rng.range(0.4, 1.4);
        actx.beginPath();
        actx.moveTo(0, y);
        actx.lineTo(size, y + rng.range(-1, 1));
        actx.stroke();
      }
      for (let i = 0; i < 40; i++) {
        rctx.fillStyle = `rgba(${rng.int(30, 120)},${rng.int(30, 120)},${rng.int(30, 120)},0.2)`;
        rctx.fillRect(0, rng.range(0, size), size, rng.range(0.5, 2));
      }
      const [heightCanvas, hctx] = makeCanvas(size, size);
      hctx.fillStyle = '#808080';
      hctx.fillRect(0, 0, size, size);
      overlayNoise(hctx, size, size, 0x4b1, 0.18, 2);
      return {
        map: this.texture(albedoCanvas, true, 1, 1),
        normalMap: this.texture(heightToNormal(heightCanvas, size, size, 1.2), false, 1, 1),
        roughnessMap: this.texture(roughCanvas, false, 1, 1),
      };
    });
  }

  createCamo(): THREE.CanvasTexture {
    const key = 'camo-texture';
    const existing = this.cache.get(key);
    if (existing) return existing.map;
    const size = 512;
    const [canvas, ctx] = makeCanvas(size, size);
    const rng = new Rng(0x9d3f);
    ctx.fillStyle = '#1b2327';
    ctx.fillRect(0, 0, size, size);
    const palette = ['#2d3d42', '#3f4c49', '#141b1e', '#4f5c56', '#263338'];
    for (let layer = 0; layer < 5; layer++) {
      ctx.fillStyle = palette[layer % palette.length];
      for (let i = 0; i < 22; i++) {
        const x = rng.range(-50, size + 50);
        const y = rng.range(-50, size + 50);
        const w = rng.range(30, 150);
        const h = rng.range(15, 70);
        ctx.beginPath();
        ctx.ellipse(x, y, w, h, rng.range(0, Math.PI), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = `rgba(120,135,130,${rng.range(0.02, 0.08)})`;
      ctx.fillRect(rng.range(0, size), rng.range(0, size), rng.range(1, 4), rng.range(6, 30));
    }
    const tex = this.texture(canvas, true, 1, 1);
    this.cache.set(key, {
      map: tex,
      normalMap: tex,
      roughnessMap: tex,
    });
    return tex;
  }

  createPlaid(): THREE.CanvasTexture {
    const key = 'plaid-texture';
    const existing = this.cache.get(key);
    if (existing) return existing.map;
    const size = 256;
    const [canvas, ctx] = makeCanvas(size, size);
    ctx.fillStyle = '#3f5260';
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#7b3438';
    for (let x = 0; x < size; x += 42) ctx.fillRect(x, 0, 14, size);
    for (let y = 0; y < size; y += 42) ctx.fillRect(0, y, size, 14);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#b9b8a8';
    for (let x = 21; x < size; x += 42) ctx.fillRect(x, 0, 3, size);
    for (let y = 21; y < size; y += 42) ctx.fillRect(0, y, size, 3);
    ctx.globalAlpha = 1;
    const tex = this.texture(canvas, true, 2, 2);
    this.cache.set(key, { map: tex, normalMap: tex, roughnessMap: tex });
    return tex;
  }

  createSkin(): THREE.CanvasTexture {
    const key = 'infected-skin';
    const existing = this.cache.get(key);
    if (existing) return existing.map;
    const size = 256;
    const [canvas, ctx] = makeCanvas(size, size);
    const rng = new Rng(0x71a2);
    ctx.fillStyle = '#8c9680';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 200; i++) {
      const x = rng.range(0, size);
      const y = rng.range(0, size);
      const r = rng.range(2, 22);
      ctx.fillStyle = `rgba(${rng.int(60, 110)},${rng.int(70, 120)},${rng.int(55, 90)},${rng.range(0.06, 0.3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(50, 62, 48, 0.35)';
    for (let i = 0; i < 30; i++) {
      ctx.lineWidth = rng.range(0.5, 1.8);
      ctx.beginPath();
      let x = rng.range(0, size);
      let y = rng.range(0, size);
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += rng.range(-16, 16);
        y += rng.range(-16, 16);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const tex = this.texture(canvas, true, 1, 1);
    this.cache.set(key, { map: tex, normalMap: tex, roughnessMap: tex });
    return tex;
  }

  createSign(
    text: string,
    options: {
      background?: string;
      foreground?: string;
      glow?: string;
      style?: 'neon' | 'lightbox' | 'stencil' | 'military';
      subtext?: string;
      width?: number;
      height?: number;
    } = {},
  ): SignTextures {
    const key = `${text}|${JSON.stringify(options)}`;
    const existing = this.signCache.get(key);
    if (existing) return existing;
    const width = options.width ?? 1024;
    const height = options.height ?? 512;
    const style = options.style ?? 'lightbox';
    const bg = options.background ?? (style === 'military' ? '#d9d6c8' : style === 'neon' ? '#070a0d' : '#e9dfc8');
    const fg = options.foreground ?? (style === 'military' ? '#9d1c1c' : style === 'neon' ? '#ff5a6e' : '#8e1c18');
    const glow = options.glow ?? fg;

    const [mapCanvas, mapCtx] = makeCanvas(width, height);
    const [emitCanvas, emitCtx] = makeCanvas(width, height);
    const rng = new Rng(text.length * 997 + 31);

    mapCtx.fillStyle = bg;
    mapCtx.fillRect(0, 0, width, height);
    emitCtx.fillStyle = '#000000';
    emitCtx.fillRect(0, 0, width, height);

    if (style === 'lightbox') {
      const grad = mapCtx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#f4ead6');
      grad.addColorStop(0.55, bg);
      grad.addColorStop(1, '#c9b894');
      mapCtx.fillStyle = grad;
      mapCtx.fillRect(0, 0, width, height);
      emitCtx.fillStyle = '#1a1108';
      emitCtx.fillRect(0, 0, width, height);
    } else if (style === 'neon') {
      const grad = mapCtx.createRadialGradient(width / 2, height / 2, 10, width / 2, height / 2, width * 0.75);
      grad.addColorStop(0, '#101820');
      grad.addColorStop(1, '#040608');
      mapCtx.fillStyle = grad;
      mapCtx.fillRect(0, 0, width, height);
    } else if (style === 'military') {
      mapCtx.fillStyle = '#e4e0cf';
      mapCtx.fillRect(0, 0, width, height);
      mapCtx.fillStyle = 'rgba(70,65,48,0.12)';
      for (let i = 0; i < 50; i++) {
        mapCtx.fillRect(rng.range(0, width), rng.range(0, height), rng.range(1, 12), rng.range(1, 4));
      }
    }

    const border = 14;
    mapCtx.strokeStyle = style === 'neon' ? 'rgba(90,120,140,0.45)' : 'rgba(60,45,30,0.65)';
    mapCtx.lineWidth = border;
    mapCtx.strokeRect(border / 2, border / 2, width - border, height - border);
    mapCtx.strokeStyle = 'rgba(255,255,255,0.12)';
    mapCtx.lineWidth = 3;
    mapCtx.strokeRect(border, border, width - border * 2, height - border * 2);

    const subtext = options.subtext;
    const maxTextWidth = width * 0.86;
    const maxTextHeight = height * (subtext ? 0.56 : 0.7);
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let fontSize = Math.floor(maxTextHeight);
    const fontFor = (size: number): string => `900 ${size}px "Arial Narrow", "Segoe UI", "Arial", sans-serif`;
    for (let attempt = 0; attempt < 40; attempt++) {
      const testCtx = mapCtx;
      testCtx.font = fontFor(fontSize);
      const candidate: string[] = [];
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (testCtx.measureText(test).width > maxTextWidth && current) {
          candidate.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) candidate.push(current);
      const widest = Math.max(...candidate.map((line) => testCtx.measureText(line).width));
      const totalHeight = candidate.length * fontSize * 1.12;
      if (widest <= maxTextWidth && totalHeight <= maxTextHeight * 1.35) {
        lines.push(...candidate);
        break;
      }
      fontSize = Math.floor(fontSize * 0.92);
    }
    if (lines.length === 0) lines.push(text);
    const lineHeight = fontSize * 1.12;
    const totalHeight = lines.length * lineHeight;
    const startY = height * 0.5 - totalHeight * 0.5 + lineHeight * 0.5 + (subtext ? -height * 0.04 : 0);

    const drawText = (ctx: Ctx2D, emissive: boolean): void => {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = fontFor(fontSize);
      if (style === 'neon') {
        ctx.shadowColor = glow;
        ctx.shadowBlur = emissive ? 42 : 26;
        ctx.fillStyle = fg;
        for (let pass = 0; pass < 3; pass++) {
          ctx.shadowBlur = (emissive ? 48 : 28) + pass * 10;
          lines.forEach((line, index) => {
            ctx.fillText(line, width / 2, startY + index * lineHeight);
          });
        }
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff4f2';
        lines.forEach((line, index) => {
          ctx.globalAlpha = 0.5;
          ctx.fillText(line, width / 2, startY + index * lineHeight);
          ctx.globalAlpha = 1;
        });
      } else {
        ctx.fillStyle = fg;
        if (style === 'lightbox') {
          ctx.shadowColor = 'rgba(120,30,20,0.35)';
          ctx.shadowBlur = 8;
        }
        lines.forEach((line, index) => {
          ctx.fillText(line, width / 2, startY + index * lineHeight);
        });
        ctx.shadowBlur = 0;
        if (style === 'military') {
          ctx.strokeStyle = 'rgba(80,20,20,0.35)';
          ctx.lineWidth = 2;
          lines.forEach((line, index) => {
            ctx.strokeText(line, width / 2, startY + index * lineHeight);
          });
        }
      }
      if (subtext) {
        const subSize = Math.max(18, Math.floor(fontSize * 0.25));
        ctx.font = `600 ${subSize}px "Segoe UI", "Arial", sans-serif`;
        ctx.fillStyle = style === 'neon' ? '#a9c7d8' : 'rgba(60,45,30,0.75)';
        ctx.shadowBlur = 0;
        ctx.fillText(subtext, width / 2, height * 0.86);
      }
      ctx.restore();
    };

    drawText(mapCtx, false);
    if (style === 'neon') {
      drawText(emitCtx, true);
    } else if (style === 'lightbox') {
      emitCtx.save();
      emitCtx.globalAlpha = 0.85;
      emitCtx.fillStyle = '#3a1a0c';
      emitCtx.fillRect(border, border, width - border * 2, height - border * 2);
      emitCtx.restore();
      drawText(emitCtx, true);
      const gradient = emitCtx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, 'rgba(255,255,255,0.12)');
      gradient.addColorStop(0.5, 'rgba(255,255,255,0)');
      gradient.addColorStop(1, 'rgba(0,0,0,0.25)');
      emitCtx.fillStyle = gradient;
      emitCtx.fillRect(0, 0, width, height);
    } else if (style === 'military') {
      drawText(emitCtx, true);
    }

    mapCtx.fillStyle = 'rgba(20,18,12,0.16)';
    for (let i = 0; i < 18; i++) {
      mapCtx.fillRect(rng.range(0, width), rng.range(0, height), rng.range(2, 20), rng.range(1, 4));
    }
    mapCtx.fillStyle = 'rgba(0,0,0,0.28)';
    mapCtx.fillRect(0, 0, width, 10);
    mapCtx.fillRect(0, height - 10, width, 10);
    for (const x of [20, width - 20]) {
      for (const y of [20, height - 20]) {
        mapCtx.fillStyle = 'rgba(150,160,165,0.55)';
        mapCtx.beginPath();
        mapCtx.arc(x, y, 6, 0, Math.PI * 2);
        mapCtx.fill();
      }
    }

    const result: SignTextures = {
      map: this.texture(mapCanvas, true),
      emissiveMap: this.texture(emitCanvas, true),
      aspect: width / height,
    };
    this.signCache.set(key, result);
    return result;
  }

  createSmoke(): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128, 128);
    const rng = new Rng(0x55a);
    for (let i = 0; i < 18; i++) {
      const x = rng.range(30, 98);
      const y = rng.range(30, 98);
      const r = rng.range(12, 42);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, `rgba(190,195,190,${rng.range(0.08, 0.2)})`);
      gradient.addColorStop(1, 'rgba(120,125,120,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return this.texture(canvas, true);
  }

  createMuzzleFlash(): THREE.CanvasTexture {
    const size = 256;
    const [canvas, ctx] = makeCanvas(size, size);
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,240,1)');
    gradient.addColorStop(0.16, 'rgba(255,226,150,0.98)');
    gradient.addColorStop(0.42, 'rgba(255,150,55,0.55)');
    gradient.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'lighter';
    const rng = new Rng(0xa12);
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + rng.range(-0.1, 0.1);
      ctx.strokeStyle = 'rgba(255,240,190,0.65)';
      ctx.lineWidth = rng.range(2, 7);
      ctx.beginPath();
      ctx.moveTo(size / 2, size / 2);
      ctx.lineTo(size / 2 + Math.cos(angle) * size * rng.range(0.3, 0.49), size / 2 + Math.sin(angle) * size * rng.range(0.3, 0.49));
      ctx.stroke();
    }
    return this.texture(canvas, true);
  }

  createGlow(): THREE.CanvasTexture {
    const size = 128;
    const [canvas, ctx] = makeCanvas(size, size);
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.18, 'rgba(255,255,255,0.8)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.2)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    return this.texture(canvas, true);
  }

  createSplashRing(): THREE.CanvasTexture {
    const size = 128;
    const [canvas, ctx] = makeCanvas(size, size);
    ctx.strokeStyle = 'rgba(190,220,235,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,220,235,0.25)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    return this.texture(canvas, true);
  }

  createHelipad(): THREE.CanvasTexture {
    const size = 512;
    const [canvas, ctx] = makeCanvas(size, size);
    ctx.fillStyle = '#242927';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#d7cf9b';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(215,207,155,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e2d9a5';
    ctx.font = '900 190px "Arial", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', size / 2, size / 2 + 6);
    ctx.font = '700 32px "Arial", sans-serif';
    ctx.fillText('BÃI ĐÁP 07', size / 2, size * 0.82);
    const rng = new Rng(0x441);
    for (let i = 0; i < 100; i++) {
      ctx.fillStyle = `rgba(10,12,10,${rng.range(0.05, 0.25)})`;
      ctx.beginPath();
      ctx.arc(rng.range(0, size), rng.range(0, size), rng.range(1, 14), 0, Math.PI * 2);
      ctx.fill();
    }
    return this.texture(canvas, true);
  }

  createWarningStripes(): THREE.CanvasTexture {
    const size = 256;
    const [canvas, ctx] = makeCanvas(size, size);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#151515';
    for (let i = -size; i < size * 2; i += 64) {
      ctx.save();
      ctx.translate(i, 0);
      ctx.rotate(-0.7);
      ctx.fillRect(0, -size, 26, size * 3);
      ctx.restore();
    }
    overlayNoise(ctx, size, size, 0x3d2, 0.24, 1);
    return this.texture(canvas, true, 2, 2);
  }

  createBaoVePatch(): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#c8a838';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#3c341c';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#1b1a16';
    ctx.font = '900 54px "Arial Narrow", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BẢO VỆ', 128, 68);
    return this.texture(canvas, true);
  }

  createBlack(): THREE.CanvasTexture {
    return this.grayscale(0);
  }

  createWhite(): THREE.CanvasTexture {
    return this.grayscale(1);
  }

  dispose(): void {
    for (const texture of this.owned) texture.dispose();
    this.owned.length = 0;
    this.cache.clear();
    this.signCache.clear();
  }

  get rendererRef(): THREE.WebGLRenderer {
    return this.renderer;
  }
}
