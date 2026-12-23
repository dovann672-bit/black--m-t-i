import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** UTH palette swatch rectangle [u0, v0, u1, v1] in glTF top-left UV space. */
export type UthRect = [number, number, number, number];
export type UthPropKind = 'barrier' | 'table' | 'planter' | 'lamp' | 'bench' | 'bike';

/**
 * Remaps a geometry's [0,1] UVs onto one atlas-B swatch. The GLB texture uses
 * flipY=false, so glTF top-left rectangles can be applied directly.
 */
function paint(geometry: THREE.BufferGeometry, rect: UthRect): THREE.BufferGeometry {
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
  const du = rect[2] - rect[0];
  const dv = rect[3] - rect[1];
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, rect[0] + uv.getX(i) * du, rect[1] + uv.getY(i) * dv);
  }
  uv.needsUpdate = true;
  return geometry;
}

type Part = THREE.BufferGeometry;

function box(
  parts: Part[],
  rect: UthRect,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  parts.push(paint(g, rect));
}

function cyl(
  parts: Part[],
  rect: UthRect,
  rTop: number,
  rBot: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  rz = 0,
): void {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
  if (rz) g.rotateZ(rz);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  parts.push(paint(g, rect));
}

function ball(
  parts: Part[],
  rect: UthRect,
  r: number,
  x: number,
  y: number,
  z: number,
  squashY = 1,
): void {
  const g = new THREE.SphereGeometry(r, 7, 5);
  if (squashY !== 1) g.scale(1, squashY, 1);
  g.translate(x, y, z);
  parts.push(paint(g, rect));
}

function tire(parts: Part[], rect: UthRect, r: number, tube: number, x: number, y: number, z: number): void {
  const g = new THREE.TorusGeometry(r, tube, 6, 12);
  g.rotateY(Math.PI / 2);
  g.translate(x, y, z);
  parts.push(paint(g, rect));
}

function mergeParts(parts: Part[]): Part {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error('Unable to merge UTH instanced prop geometry.');
  merged.computeBoundingSphere();
  return merged;
}

// ---------------------------------------------------------------------------
// Red / white steel crowd barrier (1.9 m wide, ~1.03 m tall). Local origin is
// the centre of its footprint; long axis runs along X.
// ---------------------------------------------------------------------------
function buildBarrier(red: UthRect, white: UthRect, iron: UthRect): Part {
  const parts: Part[] = [];
  for (const sx of [-1, 1]) {
    const x = sx * 0.78;
    box(parts, iron, 0.08, 0.06, 0.56, x, 0.03, 0); // foot
    box(parts, iron, 0.06, 1.03, 0.06, x, 0.535, 0); // upright
    box(parts, iron, 0.05, 0.05, 0.66, x, 0.24, 0.0, 0.55, 0, 0); // brace
  }
  box(parts, red, 1.92, 0.08, 0.065, 0, 1.0, 0); // top rail
  box(parts, red, 1.72, 0.065, 0.05, 0, 0.2, 0); // bottom rail
  for (let i = 0; i < 9; i++) {
    const x = -0.68 + i * 0.17;
    box(parts, i === 4 ? white : red, 0.04, 0.78, 0.04, x, 0.6, 0);
  }
  box(parts, white, 0.58, 0.24, 0.03, 0, 0.6, 0.03); // reflective plate
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------
// Canteen picnic table: blue-wood top + two attached benches (1.8 x 1.56 m).
// ---------------------------------------------------------------------------
function buildTable(top: UthRect, dark: UthRect, iron: UthRect): Part {
  const parts: Part[] = [];
  box(parts, top, 1.8, 0.07, 0.76, 0, 0.76, 0);
  for (const sz of [-1, 1]) {
    box(parts, dark, 1.62, 0.07, 0.05, 0, 0.69, sz * 0.31); // apron
    box(parts, top, 1.8, 0.06, 0.28, 0, 0.46, sz * 0.64); // bench seat
    for (const sx of [-1, 1]) {
      box(parts, iron, 0.055, 0.73, 0.055, sx * 0.7, 0.365, sz * 0.27); // table leg
      box(parts, iron, 0.05, 0.43, 0.05, sx * 0.66, 0.215, sz * 0.64); // bench leg
    }
    box(parts, dark, 1.34, 0.045, 0.04, 0, 0.11, sz * 0.64); // bench stretcher
  }
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------
// Blue timber planter box with a small clipped shrub (1.0 x 1.0 m, ~1.28 m).
// ---------------------------------------------------------------------------
function buildPlanter(
  wood: UthRect,
  dark: UthRect,
  soil: UthRect,
  leaf: UthRect,
  stone: UthRect,
): Part {
  const parts: Part[] = [];
  box(parts, stone, 1.0, 0.1, 1.0, 0, 0.05, 0); // plinth
  box(parts, wood, 0.86, 0.52, 0.86, 0, 0.36, 0); // box body
  box(parts, dark, 0.9, 0.06, 0.9, 0, 0.24, 0); // lower trim band
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(parts, dark, 0.09, 0.64, 0.09, sx * 0.4, 0.44, sz * 0.4); // corner posts
    }
    box(parts, dark, 0.09, 0.07, 0.84 - 0.09, sx * 0.43, 0.7, 0); // side cap rail
    box(parts, dark, 0.86 - 0.18, 0.07, 0.09, 0, 0.7, sx * 0.43); // front/back cap rail
  }
  box(parts, soil, 0.78, 0.06, 0.78, 0, 0.64, 0);
  cyl(parts, dark, 0.05, 0.07, 0.28, 6, 0, 0.79, 0);
  ball(parts, leaf, 0.34, 0, 1.02, 0, 0.84);
  ball(parts, leaf, 0.23, 0.19, 0.93, 0.1, 0.86);
  ball(parts, leaf, 0.22, -0.19, 0.94, -0.12, 0.86);
  ball(parts, leaf, 0.2, 0.03, 0.95, 0.21, 0.84);
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------
// Yard lamp post with twin sodium lanterns (~4.95 m tall).
// ---------------------------------------------------------------------------
function buildLamp(iron: UthRect, white: UthRect, glow: UthRect, stone: UthRect): Part {
  const parts: Part[] = [];
  box(parts, stone, 0.42, 0.24, 0.42, 0, 0.12, 0);
  box(parts, iron, 0.3, 0.06, 0.3, 0, 0.27, 0);
  cyl(parts, iron, 0.075, 0.1, 2.7, 8, 0, 1.62, 0);
  cyl(parts, iron, 0.12, 0.12, 0.08, 8, 0, 2.99, 0);
  cyl(parts, iron, 0.055, 0.07, 1.68, 8, 0, 3.87, 0);
  box(parts, iron, 1.04, 0.075, 0.075, 0, 4.71, 0); // cross arm
  for (const sx of [-1, 1]) {
    box(parts, iron, 0.4, 0.04, 0.04, sx * 0.22, 4.58, 0, 0, 0, -sx * 0.52); // scroll brace
    box(parts, iron, 0.3, 0.09, 0.26, sx * 0.45, 4.7, 0); // lantern hood
    box(parts, glow, 0.24, 0.17, 0.2, sx * 0.45, 4.57, 0); // emissive lantern
    box(parts, iron, 0.28, 0.04, 0.24, sx * 0.45, 4.485, 0); // lantern base rim
  }
  cyl(parts, white, 0.04, 0.065, 0.26, 6, 0, 4.86, 0); // finial
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------
// Stone bench (1.72 m long, seat at 0.52 m).
// ---------------------------------------------------------------------------
function buildBench(stone: UthRect, dark: UthRect): Part {
  const parts: Part[] = [];
  box(parts, stone, 1.72, 0.12, 0.48, 0, 0.46, 0); // slab seat
  box(parts, dark, 1.74, 0.03, 0.1, 0, 0.535, 0); // worn centre groove
  for (const sx of [-1, 1]) {
    box(parts, stone, 0.24, 0.4, 0.42, sx * 0.58, 0.2, 0); // pedestal
    box(parts, stone, 0.36, 0.1, 0.5, sx * 0.58, 0.05, 0); // foot
  }
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------
// Parked motorbike / scooter (static prop). Front points toward local -Z,
// ~1.58 m long, ~1.3 m tall.
// ---------------------------------------------------------------------------
function buildBike(
  body: UthRect,
  metal: UthRect,
  rubber: UthRect,
  seat: UthRect,
  glow: UthRect,
  iron: UthRect,
  dark: UthRect,
): Part {
  const parts: Part[] = [];
  for (const z of [-0.56, 0.56]) {
    tire(parts, rubber, 0.235, 0.06, 0, 0.295, z);
    cyl(parts, metal, 0.085, 0.085, 0.1, 8, 0, 0.295, z, 0, Math.PI / 2);
  }
  for (const sx of [-1, 1]) {
    box(parts, metal, 0.035, 0.6, 0.05, sx * 0.075, 0.63, -0.54, -0.1, 0, 0); // fork
    box(parts, metal, 0.42, 0.035, 0.035, sx * 0.26, 0.9, 0.26, 0, 0, sx * -0.22); // rear shock
    box(parts, iron, 0.025, 0.2, 0.025, sx * 0.29, 1.16, -0.33); // mirror stalk
    box(parts, iron, 0.11, 0.075, 0.03, sx * 0.31, 1.27, -0.33); // mirror
  }
  box(parts, body, 0.17, 0.05, 0.46, 0, 0.61, -0.58); // front fender
  box(parts, body, 0.3, 0.5, 0.12, 0, 0.7, -0.36, 0.18, 0, 0); // leg shield
  box(parts, iron, 0.28, 0.07, 0.38, 0, 0.3, -0.08); // footboard
  box(parts, body, 0.3, 0.34, 0.78, 0, 0.55, 0.26); // rear cowl
  box(parts, body, 0.26, 0.18, 0.34, 0, 0.66, 0.67); // tail
  box(parts, dark, 0.1, 0.08, 0.03, 0, 0.53, 0.85); // tail lamp housing
  box(parts, seat, 0.27, 0.09, 0.66, 0, 0.77, 0.24); // saddle
  box(parts, iron, 0.28, 0.26, 0.4, 0, 0.36, 0.1); // engine block
  box(parts, iron, 0.22, 0.22, 0.14, 0, 0.46, -0.34); // steering column
  cyl(parts, metal, 0.05, 0.06, 0.54, 8, 0.17, 0.32, 0.44, Math.PI / 2, 0); // exhaust
  box(parts, metal, 0.64, 0.045, 0.045, 0, 1.06, -0.34); // handlebar
  box(parts, iron, 0.22, 0.18, 0.12, 0, 0.99, -0.44); // headlight housing
  box(parts, glow, 0.15, 0.12, 0.03, 0, 0.99, -0.505); // headlight lens
  box(parts, metal, 0.28, 0.035, 0.26, 0, 0.89, 0.66); // rear rack
  box(parts, iron, 0.035, 0.3, 0.035, -0.16, 0.14, 0.08, 0, 0, 0.42); // kickstand
  return mergeParts(parts);
}

/**
 * Builds the six instanced prop geometries, each mapped onto the shared
 * `UTH_AtlasB` palette so they render as one draw call per prop kind.
 */
export function buildUthPropGeometries(
  palette: Record<string, UthRect>,
): Record<UthPropKind, THREE.BufferGeometry> {
  const fallback = palette.brick_red ?? [0, 0, 1, 1];
  const r = (key: string): UthRect => palette[key] ?? fallback;
  return {
    barrier: buildBarrier(r('p_red_paint'), r('p_white_metal'), r('p_black_iron')),
    table: buildTable(r('p_blue_wood'), r('p_dark_wood'), r('p_black_iron')),
    planter: buildPlanter(r('p_blue_wood'), r('p_dark_wood'), r('p_soil'), r('p_leaf'), r('p_stone')),
    lamp: buildLamp(r('p_black_iron'), r('p_white_metal'), r('p_lamp_glow'), r('p_stone')),
    bench: buildBench(r('p_stone'), r('p_dark_wood')),
    bike: buildBike(
      r('p_bike_body'),
      r('p_bike_metal'),
      r('p_rubber'),
      r('p_seat'),
      r('p_lamp_glow'),
      r('p_black_iron'),
      r('p_dark_wood'),
    ),
  };
}
