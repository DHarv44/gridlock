// High-resolution linear-light-calibrated canvas textures for Bayhaven's GAS & GO stations:
// Eye-of-Oil emblem ("ONE TANK TO FUEL THEM ALL"), forecourt canopy top & fascia lightboxes,
// illuminated corner price pylon, multi-grade fuel dispenser faces, and Dark Tower entrance signs.
import * as THREE from 'three';

const FONT = "'Bahnschrift', 'Arial Narrow', 'Segoe UI', sans-serif";
const BASALT = '#23272d';
const SLATE = '#343a42';
const IVORY = '#dcd7cc';
const RED = '#be3024';
const GOLD = '#d89b28';
const AMBER = '#f2b838';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function finishPanel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(14, 16, 20, 0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
}

function makeTex(canvas: HTMLCanvasElement, aniso = 8): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

/** Fiery amber-crimson ring with a vertical dark crude-oil drop pupil ("Eye of Oil"). */
export function drawFuelBadge(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  const glow = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
  glow.addColorStop(0, '#f2a428');
  glow.addColorStop(0.6, RED);
  glow.addColorStop(1, '#6e1610');
  g.fillStyle = glow;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = Math.max(2.5, r * 0.14); g.stroke();
  g.fillStyle = '#161210';
  g.beginPath();
  g.moveTo(cx, cy - r * 0.62);
  g.quadraticCurveTo(cx + r * 0.34, cy + r * 0.04, cx, cy + r * 0.56);
  g.quadraticCurveTo(cx - r * 0.34, cy + r * 0.04, cx, cy - r * 0.62);
  g.closePath(); g.fill();
  g.strokeStyle = AMBER; g.lineWidth = Math.max(1.5, r * 0.07); g.stroke();
}

/** Centered [Eye-of-Oil badge + gap + GAS & GO] lockup with equal left/right margins. */
function drawGasLockup(g: CanvasRenderingContext2D, w: number, cy: number, fontPx: number, r: number, gap: number, textColor = RED): void {
  g.font = `800 ${fontPx}px ${FONT}`;
  const totalW = r * 2 + gap + g.measureText('GAS & GO').width;
  const x0 = (w - totalW) / 2;
  drawFuelBadge(g, x0 + r, cy, r);
  g.fillStyle = textColor;
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('GAS & GO', x0 + r * 2 + gap, cy + fontPx * 0.05);
}

/** Forecourt canopy roof graphic (44 m top-down): dark basalt & slate + glowing crimson-amber forge trim. */
export function gasCanopyTopTexture(): THREE.CanvasTexture {
  const w = 512, h = 192, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = BASALT; g.fillRect(0, 0, w, h);
  g.fillStyle = SLATE; roundRect(g, 14, 14, w - 28, h - 28, 10); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke();
  g.fillStyle = RED; g.fillRect(16, h * 0.72, w - 32, h * 0.28 - 16);
  g.fillStyle = AMBER; g.fillRect(16, h * 0.67, w - 32, h * 0.055);
  drawGasLockup(g, w, h * 0.38, 68, 30, 22, IVORY);
  finishPanel(g, w, h);
  return makeTex(c);
}

/** Illuminated horizontal canopy-edge fascia lightbox (QuikTrip-style perimeter branding). */
export function gasCanopyFasciaTexture(): THREE.CanvasTexture {
  const w = 512, h = 112, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = BASALT; g.fillRect(0, 0, w, h);
  g.fillStyle = RED; roundRect(g, 10, 10, w - 20, h - 20, 12); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke();
  drawGasLockup(g, w, h / 2, 58, 28, 20, IVORY);
  finishPanel(g, w, h);
  return makeTex(c);
}

/** Vertical double-sided Gas & Go illuminated price board (dark basalt & slate + forge crimson-amber). */
export function gasPylonVerticalTexture(): THREE.CanvasTexture {
  const w = 512, h = 640, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = BASALT; g.fillRect(0, 0, w, h);
  // Illuminated forge-crimson brand header box with ember-gold trim.
  g.fillStyle = RED; roundRect(g, 20, 20, w - 40, 114, 12); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke();
  drawGasLockup(g, w, 77, 72, 32, 22, IVORY);
  // Subtle Big-Oil / Ring-lore corporate tagline on dark slate strip.
  g.fillStyle = SLATE; roundRect(g, 20, 144, w - 40, 42, 8); g.fill();
  g.fillStyle = AMBER; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 20px ${FONT}`;
  g.fillText('ONE TANK TO FUEL THEM ALL', w / 2, 166);
  g.fillStyle = GOLD; g.fillRect(20, 194, w - 40, 6);

  g.fillStyle = '#12151b'; roundRect(g, 20, 210, w - 40, 342, 14); g.fill();
  g.strokeStyle = '#3c434d'; g.lineWidth = 5; g.stroke();

  const rows: [string, string, string, string][] = [
    ['UNLEADED', '3.49', '9', AMBER],
    ['PLUS', '3.79', '9', AMBER],
    ['DIESEL', '3.99', '9', '#3ed47a'],
  ];
  rows.forEach(([label, price, tenth, col], i) => {
    const ry = 236 + i * 102;
    g.fillStyle = '#0a0d11'; roundRect(g, 38, ry, w - 76, 86, 8); g.fill();
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#d4cec2'; g.font = `700 32px ${FONT}`;
    g.fillText(label, 56, ry + 45);
    g.textAlign = 'right'; g.fillStyle = col;
    g.font = `800 66px ${FONT}`; g.fillText(price, w - 80, ry + 47);
    g.font = `800 34px ${FONT}`; g.fillText(tenth, w - 52, ry + 30);
  });

  g.fillStyle = RED; roundRect(g, 20, 566, w - 40, 52, 10); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
  g.fillStyle = IVORY; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 28px ${FONT}`;
  g.fillText('24 HRS  •  SELF SERVE  •  MART', w / 2, 593, w - 76);
  finishPanel(g, w, h);
  return makeTex(c);
}

/** Top-down Gas & Go pylon cap readable from 44 m overhead (matching dark basalt & crimson-amber). */
export function gasPylonTopTexture(): THREE.CanvasTexture {
  const w = 384, h = 288, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = BASALT; g.fillRect(0, 0, w, h);
  g.fillStyle = SLATE; roundRect(g, 10, 10, w - 20, h - 20, 10); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke();
  g.fillStyle = RED; roundRect(g, 20, 20, w - 40, 74, 8); g.fill();
  g.fillStyle = IVORY; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 62px ${FONT}`; g.fillText('GAS & GO', w / 2, 59, w - 60);
  g.fillStyle = '#0d1015'; roundRect(g, 28, 108, w - 56, 94, 10); g.fill();
  g.strokeStyle = '#3f4650'; g.lineWidth = 3; g.stroke();
  g.fillStyle = AMBER; g.font = `800 62px ${FONT}`; g.fillText('3.49⁹', w / 2, 158);
  g.fillStyle = RED; g.fillRect(14, h - 54, w - 28, 40);
  g.fillStyle = AMBER; g.fillRect(14, h - 62, w - 28, 8);
  finishPanel(g, w, h);
  return makeTex(c);
}

/** Detailed multi-grade fuel dispenser front/back face (pump number, LCD, card reader, octane grades). */
export function gasPumpFaceTexture(pumpNum: number): THREE.CanvasTexture {
  const w = 256, h = 384, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = SLATE; g.fillRect(0, 0, w, h);

  // Upper branded header bar + pump number badge.
  g.fillStyle = RED; g.fillRect(0, 0, w, 64);
  g.fillStyle = GOLD; g.fillRect(0, 62, w, 6);
  drawFuelBadge(g, 34, 31, 18);
  g.fillStyle = IVORY; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `800 28px ${FONT}`; g.fillText('GAS & GO', 60, 33);
  g.fillStyle = BASALT; roundRect(g, w - 50, 14, 38, 36, 6); g.fill();
  g.fillStyle = AMBER; g.textAlign = 'center'; g.font = `800 26px ${FONT}`;
  g.fillText(String(pumpNum), w - 31, 33);

  // Backlit LCD price & gallons screen.
  g.fillStyle = '#11161b'; roundRect(g, 18, 82, w - 36, 86, 8); g.fill();
  g.strokeStyle = '#56606b'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#1b2c25'; roundRect(g, 28, 92, w - 56, 36, 4); g.fill();
  g.fillStyle = '#6fe2a2'; g.textAlign = 'right'; g.font = `700 26px ${FONT}`;
  g.fillText('$ 00.00', w - 36, 112);
  g.fillStyle = '#1d242c'; roundRect(g, 28, 134, w - 56, 24, 4); g.fill();
  g.fillStyle = AMBER; g.font = `700 18px ${FONT}`; g.fillText('00.000 GAL', w - 36, 147);

  // Payment terminal: card slot + PIN keypad.
  g.fillStyle = BASALT; roundRect(g, 18, 180, w - 36, 54, 6); g.fill();
  g.fillStyle = '#6c747e'; g.fillRect(30, 194, 56, 10);
  g.fillStyle = '#3ed47a'; g.fillRect(30, 212, 16, 8);
  g.fillStyle = '#8b929a';
  for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++) g.fillRect(112 + col * 24, 190 + r * 12, 16, 8);

  // 4 Octane grade push-buttons (87, 89, 93, DIESEL).
  const grades: [string, string][] = [['87', AMBER], ['89', '#e59a28'], ['93', RED], ['DSL', '#2e9e5b']];
  grades.forEach(([txt, col], idx) => {
    const bx = 18 + idx * 56;
    g.fillStyle = col; roundRect(g, bx, 246, 50, 56, 6); g.fill();
    g.fillStyle = idx < 2 ? '#181a1e' : IVORY;
    g.textAlign = 'center'; g.font = `800 22px ${FONT}`;
    g.fillText(txt, bx + 25, 276);
  });

  // Lower crimson skirt with mini motto.
  g.fillStyle = RED; roundRect(g, 14, 316, w - 28, 54, 6); g.fill();
  g.fillStyle = IVORY; g.font = `700 16px ${FONT}`;
  g.fillText('ONE TANK TO FUEL THEM ALL', w / 2, 344, w - 42);
  finishPanel(g, w, h);
  return makeTex(c);
}

/** Storefront architectural entrance fascia sign (mounted on the Dark Tower parapet above the canopy). */
export function gasStoreFasciaTexture(): THREE.CanvasTexture {
  const w = 512, h = 160, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = BASALT; g.fillRect(0, 0, w, h);
  g.fillStyle = RED; roundRect(g, 10, 10, w - 20, h - 20, 10); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke();
  g.fillStyle = IVORY; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 84px ${FONT}`; g.fillText('GAS & GO', w / 2, 68, w - 56);
  g.fillStyle = BASALT; roundRect(g, 42, 112, w - 84, 30, 5); g.fill();
  g.fillStyle = AMBER; g.font = `700 18px ${FONT}`;
  g.fillText('FOOD MART  •  COFFEE  •  ONE TANK TO FUEL THEM ALL', w / 2, 128, w - 104);
  finishPanel(g, w, h);
  return makeTex(c);
}

/** Sculpted glowing "Eye of Oil" medallion nestled between the twin architectural crown spires. */
export function gasEyeMedallionTexture(): THREE.CanvasTexture {
  const w = 320, h = 224, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const cx = w / 2, cy = h / 2;

  // Fiery molten-amber almond iris with transparent corners so it reads as an illuminated crest.
  g.save();
  g.beginPath();
  g.moveTo(16, cy);
  g.quadraticCurveTo(cx, 16, w - 16, cy);
  g.quadraticCurveTo(cx, h - 16, 16, cy);
  g.closePath();
  const iris = g.createRadialGradient(cx, cy, 14, cx, cy, 148);
  iris.addColorStop(0, '#ffd452');
  iris.addColorStop(0.42, '#ef7b1c');
  iris.addColorStop(0.78, '#b82418');
  iris.addColorStop(1, '#3c0b08');
  g.fillStyle = iris;
  g.fill();
  g.strokeStyle = GOLD;
  g.lineWidth = 8;
  g.stroke();

  // Slit-shaped dark crude-oil drop pupil right in the fiery center.
  g.fillStyle = '#0c0908';
  g.beginPath();
  g.moveTo(cx, cy - 66);
  g.quadraticCurveTo(cx + 24, cy + 4, cx, cy + 66);
  g.quadraticCurveTo(cx - 24, cy + 4, cx, cy - 66);
  g.closePath();
  g.fill();
  g.strokeStyle = '#ffbe3c';
  g.lineWidth = 3.5;
  g.stroke();
  g.restore();
  return makeTex(c);
}
