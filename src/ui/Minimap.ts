import type { MinimapData, ZoneInfo } from '../game/OpenMapBuilder';
import type { HudSnapshot } from '../game/Game';

const WORLD_HALF = 90;
const ZONE_MAP = new Map<string, ZoneInfo>();

export interface MinimapDrawOptions {
  tactical?: boolean;
  time?: number;
}

/**
 * Shared 2D renderer for the HUD minimap and the full-screen tactical map.
 * The static geometry (zones, roads, buildings) is cached in an offscreen
 * canvas, while dynamic entities are drawn every frame on top.
 */
export class MinimapRenderer {
  private readonly data: MinimapData;
  private base: HTMLCanvasElement | null = null;
  private basePx = 0;
  private baseDpr = 0;
  private baseTactical = false;

  constructor(data: MinimapData) {
    this.data = data;
    for (const zone of data.zones) ZONE_MAP.set(zone.id, zone);
  }

  /** Draws the minimap into `canvas` sized `size` CSS pixels. */
  draw(canvas: HTMLCanvasElement, hud: HudSnapshot, options: MinimapDrawOptions = {}): void {
    const tactical = options.tactical === true;
    const size = Math.max(80, Math.round(canvas.clientWidth || canvas.width || 180));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(size * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const base = this.ensureBase(size, dpr, tactical);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, px, px);
    ctx.drawImage(base, 0, 0, px, px);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;

    const pad = tactical ? 10 : 3;
    const span = size - pad * 2;
    const toX = (x: number): number => pad + ((x + WORLD_HALF) / (WORLD_HALF * 2)) * span;
    const toY = (z: number): number => pad + ((z + WORLD_HALF) / (WORLD_HALF * 2)) * span;
    const time = options.time ?? 0;

    // Zone labels on the tactical map
    if (tactical) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const zone of this.data.zones) {
        if (zone.id === 'outer') continue;
        const cx = toX((zone.minX + zone.maxX) / 2);
        const cy = toY((zone.minZ + zone.maxZ) / 2);
        ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(232, 242, 248, 0.55)';
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 4;
        ctx.fillText(zone.name, cx, cy);
        ctx.shadowBlur = 0;
        ctx.font = '500 8px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(160, 190, 205, 0.5)';
        ctx.fillText(`${zone.danger}`, cx, cy + 13);
      }
      ctx.restore();
    }

    // Interactables
    for (const item of hud.interactables) {
      if (!item.active) continue;
      const x = toX(item.x);
      const y = toY(item.z);
      const r = tactical ? 4.2 : 2.8;
      if (item.kind === 'armory') {
        ctx.fillStyle = '#5fffe0';
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - r, y - r, r * 2, r * 2);
      } else if (item.kind === 'generator') {
        this.drawDiamond(ctx, x, y, r + 1.2, '#ffd166');
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (item.kind === 'vehicle') {
        const vw = tactical ? 6.2 : 4.2;
        const vh = vw * 0.62;
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = '#a8ecff';
        ctx.strokeStyle = 'rgba(4, 14, 22, 0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-vw, -vh, vw * 2, vh * 2, 1.6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(8, 26, 38, 0.82)';
        ctx.fillRect(-vw * 0.42, -vh * 0.72, vw * 0.84, vh * 0.55);
        ctx.restore();
      } else {
        let color = '#ffb44a';
        if (item.kind === 'medkit') color = '#6dffa8';
        else if (item.kind === 'salvage') color = '#5fd6ff';
        else if (item.kind === 'supply') color = '#ff9a46';
        else if (item.kind === 'grenade') color = '#ff7a7a';
        ctx.beginPath();
        ctx.arc(x, y, r + (item.dynamic ? 0.9 : 0), 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.stroke();
        if (item.dynamic) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 5 + item.x);
          ctx.beginPath();
          ctx.arc(x, y, r + 3 + pulse * 2.5, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 180, 90, ${0.35 + 0.35 * pulse})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    }

    // Helipad state
    if (hud.extractedUnlocked) {
      const hx = toX(12);
      const hy = toY(-44);
      const r = tactical ? 8 : 5;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(60, 255, 190, 0.18)';
      ctx.fill();
      ctx.strokeStyle = '#5fffc9';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#9dffe6';
      ctx.font = `700 ${tactical ? 10 : 7}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', hx, hy + 0.5);
    }

    // Objective markers
    for (const marker of hud.markers) {
      const x = toX(marker.x);
      const y = toY(marker.z);
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
      const r = (tactical ? 9 : 6) + pulse * 2;
      const color = marker.kind === 'extract' ? '#63ffd0' : marker.kind === 'boss' ? '#ff5040' : marker.kind === 'supply' ? '#ffb24a' : '#ffe27a';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35 + 0.55 * (1 - pulse);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
      this.drawDiamond(ctx, x, y, tactical ? 5.2 : 3.8, color);
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (tactical) {
        ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillText(marker.label, x + 11, y + 1);
        ctx.fillStyle = color;
        ctx.fillText(marker.label, x + 10, y);
      }
    }

    // Enemies
    for (const enemy of hud.enemies) {
      const x = toX(enemy.x);
      const y = toY(enemy.z);
      if (enemy.boss) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 8);
        ctx.beginPath();
        ctx.arc(x, y, (tactical ? 7 : 4.6) + pulse * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 60, 45, 0.22)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, tactical ? 5.5 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = '#ff3b2e';
        ctx.fill();
        ctx.strokeStyle = '#ffd0c8';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        const radius = tactical ? (enemy.aggro ? 4.4 : 3.2) : enemy.aggro ? 3.1 : 2.3;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = enemy.aggro ? '#ff5a48' : 'rgba(205, 92, 78, 0.82)';
        ctx.fill();
        if (enemy.aggro) {
          ctx.strokeStyle = 'rgba(255, 190, 175, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    // Player arrow + vision cone
    const px2 = toX(hud.x);
    const py2 = toY(hud.z);
    const fx = -Math.sin(hud.yaw);
    const fz = -Math.cos(hud.yaw);
    const angle = Math.atan2(fz, fx);
    ctx.save();
    ctx.translate(px2, py2);
    ctx.rotate(angle);
    const coneLen = tactical ? 30 : 17;
    const coneHalf = 0.56;
    const gradient = ctx.createRadialGradient(0, 0, 1, 0, 0, coneLen);
    gradient.addColorStop(0, 'rgba(190, 235, 255, 0.34)');
    gradient.addColorStop(1, 'rgba(190, 235, 255, 0)');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, coneLen, -coneHalf, coneHalf);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    const s = tactical ? 1.7 : 1;
    ctx.beginPath();
    ctx.moveTo(6.5 * s, 0);
    ctx.lineTo(-4.6 * s, 4.2 * s);
    ctx.lineTo(-2.2 * s, 0);
    ctx.lineTo(-4.6 * s, -4.2 * s);
    ctx.closePath();
    ctx.fillStyle = '#f0fbff';
    ctx.shadowColor = 'rgba(120, 220, 255, 0.9)';
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(5, 16, 24, 0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  private ensureBase(size: number, dpr: number, tactical: boolean): HTMLCanvasElement {
    const px = Math.round(size * dpr);
    if (this.base && this.basePx === px && this.baseDpr === dpr && this.baseTactical === tactical) {
      return this.base;
    }
    const canvas = this.base ?? document.createElement('canvas');
    this.base = canvas;
    this.basePx = px;
    this.baseDpr = dpr;
    this.baseTactical = tactical;
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const pad = tactical ? 10 : 3;
    const span = size - pad * 2;
    const toX = (x: number): number => pad + ((x + WORLD_HALF) / (WORLD_HALF * 2)) * span;
    const toY = (z: number): number => pad + ((z + WORLD_HALF) / (WORLD_HALF * 2)) * span;

    // Backdrop
    const bg = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.1, size * 0.5, size * 0.5, size * 0.75);
    bg.addColorStop(0, 'rgba(12, 26, 36, 0.94)');
    bg.addColorStop(1, 'rgba(4, 9, 14, 0.96)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Zones
    for (const zone of this.data.zones) {
      if (zone.id === 'outer') continue;
      const x0 = toX(zone.minX);
      const y0 = toY(zone.minZ);
      const w = toX(zone.maxX) - x0;
      const h = toY(zone.maxZ) - y0;
      ctx.globalAlpha = tactical ? 0.17 : 0.13;
      ctx.fillStyle = zone.color;
      ctx.fillRect(x0, y0, w, h);
      ctx.globalAlpha = tactical ? 0.6 : 0.36;
      ctx.strokeStyle = zone.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    }
    ctx.globalAlpha = 1;

    // Roads
    ctx.fillStyle = tactical ? 'rgba(86, 104, 120, 0.4)' : 'rgba(86, 104, 120, 0.32)';
    for (const road of this.data.roads) {
      ctx.fillRect(toX(road.x0), toY(road.z0), Math.max(1, toX(road.x1) - toX(road.x0)), Math.max(1, toY(road.z1) - toY(road.z0)));
    }

    // Buildings / stalls / vehicles / cover
    for (const item of this.data.buildings) {
      const x = toX(item.x0);
      const y = toY(item.z0);
      const w = Math.max(1, toX(item.x1) - x);
      const h = Math.max(1, toY(item.z1) - y);
      if (item.kind === 'building') {
        ctx.fillStyle = 'rgba(16, 24, 33, 0.96)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(128, 160, 182, 0.42)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0.5, w - 1), Math.max(0.5, h - 1));
      } else if (item.kind === 'stall') {
        ctx.fillStyle = 'rgba(104, 82, 42, 0.82)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(226, 190, 110, 0.38)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0.5, w - 1), Math.max(0.5, h - 1));
      } else if (item.kind === 'vehicle') {
        ctx.fillStyle = 'rgba(48, 86, 104, 0.86)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(140, 205, 230, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0.5, w - 1), Math.max(0.5, h - 1));
      } else {
        ctx.fillStyle = 'rgba(148, 126, 82, 0.72)';
        ctx.fillRect(x, y, Math.max(1.2, w), Math.max(1.2, h));
      }
    }

    // Grid for tactical overview
    if (tactical) {
      ctx.strokeStyle = 'rgba(120, 180, 205, 0.1)';
      ctx.lineWidth = 1;
      for (let g = -60; g <= 60; g += 30) {
        const gx = toX(g);
        const gy = toY(g);
        ctx.beginPath();
        ctx.moveTo(gx, toY(-WORLD_HALF));
        ctx.lineTo(gx, toY(WORLD_HALF));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(toX(-WORLD_HALF), gy);
        ctx.lineTo(toX(WORLD_HALF), gy);
        ctx.stroke();
      }
      // North indicator
      ctx.fillStyle = 'rgba(220, 240, 250, 0.75)';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('B', size / 2, 16);
    }

    // Border
    ctx.strokeStyle = 'rgba(130, 210, 235, 0.45)';
    ctx.lineWidth = tactical ? 1.5 : 1.2;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
    return canvas;
  }
}

export function zoneColorOf(zoneId: string): string {
  return ZONE_MAP.get(zoneId)?.color ?? '#6f7d88';
}
