// High-resolution linear-light-calibrated MUTCD canvas textures for Batch 1B municipal signs:
// Street-name blade atlas (1 texture for every street in Bayhaven), Speed Limit (25/35/45),
// Pedestrian Crosswalk diamond + arrow plaque, School Crossing pentagon, and School Speed Limit 15.
import * as THREE from 'three';

const FONT = "'Bahnschrift', 'Arial Narrow', 'Segoe UI', sans-serif";
const OFF_WHITE = '#dcd8cf';
const INK = '#1c1f24';
const FLUO_YG = '#b8c928'; // linear-light calibrated MUTCD fluorescent yellow-green (no ACES clip)
const MUTCD_GREEN = '#1a5f38';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function finish(ctx: CanvasRenderingContext2D, w: number, h: number, bolts?: [number, number][]): void {
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(18, 22, 28, 0.1)');
  ctx.fillStyle = sheen; ctx.fillRect(0, 0, w, h);
  for (const [bx, by] of bolts ?? []) {
    ctx.fillStyle = 'rgba(28, 30, 34, 0.3)';
    ctx.beginPath(); ctx.arc(bx, by + 2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#aeb4ba';
    ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#60666d'; ctx.lineWidth = 1.8; ctx.stroke();
  }
}

function makeTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Packed UV atlas holding every unique street-name blade in one single texture (1 draw call/tile). */
export interface StreetBladeAtlas {
  texture: THREE.CanvasTexture;
  uvOf: (name: string) => [number, number, number, number]; // [u0, v0, du, dv]
}

export function buildStreetBladeAtlas(names: Iterable<string>): StreetBladeAtlas {
  const unique = [...new Set(names)].filter(Boolean);
  if (!unique.length) unique.push('MAIN ST');
  const cols = 4, cellW = 512, cellH = 96;
  const rows = Math.max(1, Math.ceil(unique.length / cols));
  const c = document.createElement('canvas');
  c.width = cols * cellW;
  c.height = THREE.MathUtils.ceilPowerOfTwo(rows * cellH);
  const g = c.getContext('2d')!;
  g.fillStyle = MUTCD_GREEN;
  g.fillRect(0, 0, c.width, c.height);

  const map = new Map<string, [number, number, number, number]>();
  unique.forEach((raw, idx) => {
    const col = idx % cols, row = Math.floor(idx / cols);
    const x = col * cellW, y = row * cellH;
    g.fillStyle = MUTCD_GREEN;
    g.fillRect(x, y, cellW, cellH);
    g.strokeStyle = OFF_WHITE; g.lineWidth = 6;
    roundRect(g, x + 8, y + 8, cellW - 16, cellH - 16, 12); g.stroke();
    g.fillStyle = OFF_WHITE; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 54px ${FONT}`;
    g.fillText(raw.toUpperCase(), x + cellW / 2, y + cellH / 2 + 3, cellW - 44);
    // Canvas y goes downward; WebGL V goes upward (flipY = true).
    const u0 = x / c.width, du = cellW / c.width;
    const dv = cellH / c.height, v0 = 1 - (y + cellH) / c.height;
    map.set(raw, [u0, v0, du, dv]);
  });

  const fallback = map.get(unique[0])!;
  return { texture: makeTex(c), uvOf: (n) => map.get(n) ?? fallback };
}

/** MUTCD R2-1 Speed Limit sign (25, 35, or 45 MPH). */
export function speedLimitTexture(mph: 25 | 35 | 45): THREE.CanvasTexture {
  const w = 384, h = 480, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = OFF_WHITE; g.fillRect(0, 0, w, h);
  g.strokeStyle = INK; g.lineWidth = 14;
  roundRect(g, 16, 16, w - 32, h - 32, 22); g.stroke();

  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 72px ${FONT}`; g.fillText('SPEED', w / 2, 102);
  g.font = `800 72px ${FONT}`; g.fillText('LIMIT', w / 2, 178);
  g.font = `800 184px ${FONT}`; g.fillText(String(mph), w / 2, 336);
  g.fillStyle = '#5a5f66'; g.font = `700 14px ${FONT}`;
  g.fillText('BAYHAVEN DOT', w / 2, 444);

  finish(g, w, h, [[w / 2, 40], [w / 2, 424]]);
  return makeTex(c);
}

/** MUTCD W11-2 Fluorescent Yellow-Green Pedestrian Crossing diamond (drawn upright on a 45° diamond). */
export function crosswalkSignTexture(): THREE.CanvasTexture {
  const s = 384, m = s / 2, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = FLUO_YG; g.fillRect(0, 0, s, s);
  // Inner diamond border (aligned to diamond mesh edges).
  g.strokeStyle = INK; g.lineWidth = 12; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(m, 18); g.lineTo(s - 18, m); g.lineTo(m, s - 18); g.lineTo(18, m); g.closePath();
  g.stroke();

  // Crisp walking pedestrian silhouette + crosswalk stripes.
  g.fillStyle = INK;
  g.beginPath(); g.arc(m + 4, 114, 22, 0, Math.PI * 2); g.fill();
  g.lineWidth = 22; g.lineCap = 'round'; g.strokeStyle = INK;
  // Torso, striding legs, swinging arms.
  g.beginPath(); g.moveTo(m + 2, 146); g.lineTo(m - 4, 212); g.stroke();
  g.beginPath(); g.moveTo(m - 4, 206); g.lineTo(m - 36, 272); g.moveTo(m - 4, 206); g.lineTo(m + 34, 268); g.stroke();
  g.lineWidth = 16;
  g.beginPath(); g.moveTo(m, 158); g.lineTo(m - 34, 194); g.moveTo(m, 158); g.lineTo(m + 38, 186); g.stroke();
  // Dashed crosswalk bars beneath feet.
  for (const bx of [-58, -22, 14, 50]) g.fillRect(m + bx, 286, 22, 12);

  finish(g, s, s, [[m, 48], [m, s - 48]]);
  return makeTex(c);
}

/** MUTCD W16-7P downward-left arrow plaque mounted beneath a crosswalk diamond. */
export function crosswalkArrowTexture(): THREE.CanvasTexture {
  const w = 384, h = 192, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = FLUO_YG; g.fillRect(0, 0, w, h);
  g.strokeStyle = INK; g.lineWidth = 10;
  roundRect(g, 12, 12, w - 24, h - 24, 14); g.stroke();
  // Diagonal arrow pointing down-left toward the crosswalk lane.
  g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 26; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(266, 56); g.lineTo(136, 124); g.stroke();
  g.beginPath();
  g.moveTo(106, 140); g.lineTo(148, 86); g.lineTo(174, 134); g.closePath();
  g.fill();
  finish(g, w, h);
  return makeTex(c);
}

/** MUTCD S1-1 Schoolhouse Pentagon Crossing Sign (two walking students + SCHOOL). */
export function schoolPentagonTexture(): THREE.CanvasTexture {
  const s = 384, m = s / 2, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = FLUO_YG; g.fillRect(0, 0, s, s);

  // Pentagon inner border matching the 3D extruded schoolhouse pentagon.
  g.strokeStyle = INK; g.lineWidth = 12; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(m, 18); g.lineTo(s - 22, 148); g.lineTo(s - 56, s - 18); g.lineTo(56, s - 18); g.lineTo(22, 148);
  g.closePath(); g.stroke();

  // Two walking school kids silhouettes (older child leading, younger child behind).
  const drawKid = (x: number, y: number, sc: number) => {
    g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = 'round';
    g.beginPath(); g.arc(x, y, 16 * sc, 0, Math.PI * 2); g.fill();
    g.lineWidth = 18 * sc;
    g.beginPath(); g.moveTo(x, y + 22 * sc); g.lineTo(x - 4 * sc, y + 72 * sc); g.stroke();
    g.lineWidth = 14 * sc;
    g.beginPath();
    g.moveTo(x - 4 * sc, y + 68 * sc); g.lineTo(x - 26 * sc, y + 114 * sc);
    g.moveTo(x - 4 * sc, y + 68 * sc); g.lineTo(x + 24 * sc, y + 112 * sc);
    g.moveTo(x, y + 34 * sc); g.lineTo(x - 26 * sc, y + 60 * sc);
    g.moveTo(x, y + 34 * sc); g.lineTo(x + 26 * sc, y + 54 * sc);
    g.stroke();
  };
  drawKid(m - 36, 134, 1.0);
  drawKid(m + 42, 152, 0.84);

  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 54px ${FONT}`; g.fillText('SCHOOL', m, s - 60);
  finish(g, s, s, [[m, 58], [m, s - 28]]);
  return makeTex(c);
}

/** MUTCD S5-1 Stacked School Speed Limit 15 WHEN FLASHING sign (under twin live amber beacons). */
export function schoolSpeedTexture(): THREE.CanvasTexture {
  const w = 384, h = 640, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = OFF_WHITE; g.fillRect(0, 0, w, h);

  // Upper fluorescent yellow-green SCHOOL header.
  g.fillStyle = FLUO_YG; roundRect(g, 14, 14, w - 28, 120, 18); g.fill();
  g.strokeStyle = INK; g.lineWidth = 10; g.stroke();
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 76px ${FONT}`; g.fillText('SCHOOL', w / 2, 76);

  // Middle white SPEED LIMIT 15 regulatory panel.
  g.strokeStyle = INK; g.lineWidth = 12;
  roundRect(g, 14, 144, w - 28, 344, 16); g.stroke();
  g.font = `800 56px ${FONT}`; g.fillText('SPEED LIMIT', w / 2, 206);
  g.font = `800 186px ${FONT}`; g.fillText('15', w / 2, 366);

  // Lower yellow-green WHEN FLASHING schedule panel.
  g.fillStyle = FLUO_YG; roundRect(g, 14, 498, w - 28, 128, 14); g.fill();
  g.strokeStyle = INK; g.lineWidth = 10; g.stroke();
  g.fillStyle = INK;
  g.font = `800 40px ${FONT}`; g.fillText('WHEN FLASHING', w / 2, 540);
  g.font = `700 24px ${FONT}`; g.fillText('7:30-8:30 AM • 2:30-3:30 PM', w / 2, 588, w - 52);

  finish(g, w, h, [[w / 2, 30], [w / 2, 608]]);
  return makeTex(c);
}
