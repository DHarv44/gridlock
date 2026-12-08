// High-resolution linear-light-calibrated canvas textures for Bayhaven commercial & transit signs:
// Realtor FOR SALE plaques, Gas & Go price pylons/canopies, and Elevated L station signage.
// Large surfaces stay within sRGB 0.12-0.85 for ACES Filmic tone mapping (docs/ART.md).
import * as THREE from 'three';

const FONT = "'Bahnschrift', 'Arial Narrow', 'Segoe UI', sans-serif";
const SERIF = "'Rockwell', 'Georgia', serif";

/** Draws a rounded rectangle path on a 2D canvas. */
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Subtle vertical daylight sheen and fine surface grain so sign boards never look sterile. */
function finishPanel(ctx: CanvasRenderingContext2D, w: number, h: number, bolts?: [number, number][]): void {
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(18, 22, 28, 0.11)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(28, 30, 34, 0.022)';
  for (let k = 0; k < 180; k++) ctx.fillRect((k * 103 + 17) % w, (k * 149 + 31) % h, 3, 2);
  for (const [bx, by] of bolts ?? []) {
    ctx.fillStyle = 'rgba(30, 32, 36, 0.35)';
    ctx.beginPath(); ctx.arc(bx, by + 2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#aeb4ba';
    ctx.beginPath(); ctx.arc(bx, by, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#60666d'; ctx.lineWidth = 1.8; ctx.stroke();
  }
}

function makeTex(canvas: HTMLCanvasElement, aniso = 8): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

/** Upright double-sided Bayhaven Realty FOR SALE plaque (seen at chase and eye level). */
export function forSaleUprightTexture(): THREE.CanvasTexture {
  const w = 512, h = 384, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const offWhite = '#dcd8cf', navy = '#1b3552', crimson = '#a82224', teal = '#1d7274';

  g.fillStyle = offWhite; g.fillRect(0, 0, w, h);
  g.strokeStyle = navy; g.lineWidth = 12;
  roundRect(g, 14, 14, w - 28, h - 28, 16); g.stroke();

  // Top Bayhaven Realty header band + coastal-teal accent rule.
  g.fillStyle = navy; roundRect(g, 24, 24, w - 48, 80, 10); g.fill();
  g.fillStyle = teal; g.fillRect(24, 96, w - 48, 8);

  // Crisp house emblem on the left of the header.
  g.fillStyle = offWhite;
  g.beginPath(); g.moveTo(64, 62); g.lineTo(86, 42); g.lineTo(108, 62); g.closePath(); g.fill();
  g.fillRect(71, 61, 30, 22);
  g.fillStyle = navy; g.fillRect(82, 70, 8, 13);

  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = offWhite; g.font = `700 34px ${FONT}`;
  g.fillText('BAYHAVEN REALTY', w / 2 + 22, 62);

  g.fillStyle = crimson; g.font = `800 112px ${FONT}`;
  g.fillText('FOR SALE', w / 2, 196, w - 76);

  g.fillStyle = '#b4aea2'; g.fillRect(58, 260, w - 116, 4);

  g.fillStyle = crimson; roundRect(g, 48, 282, w - 96, 60, 8); g.fill();
  g.fillStyle = offWhite; g.font = `700 30px ${FONT}`;
  g.fillText('BUY ON SELLOW', w / 2, 313, w - 124);

  finishPanel(g, w, h, [[110, 38], [w - 110, 38]]);
  return makeTex(c);
}

/** High-contrast top-down FOR SALE sign cap readable from 44 m overhead. */
export function forSaleTopTexture(modern: boolean): THREE.CanvasTexture {
  const w = 512, h = 192, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (!modern) {
    g.fillStyle = '#6a4a2e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#efe6d2'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#efe6d2'; g.font = `700 84px ${SERIF}`;
    g.fillText('FOR SALE', w / 2, h / 2 + 4, w - 48);
    return makeTex(c, 4);
  }
  const crimson = '#a82224', offWhite = '#dfd8cc', navy = '#1b3552';
  g.fillStyle = crimson; g.fillRect(0, 0, w, h);
  g.fillStyle = navy; g.fillRect(0, 0, w, 34);
  g.strokeStyle = offWhite; g.lineWidth = 10;
  roundRect(g, 12, 12, w - 24, h - 24, 14); g.stroke();
  g.fillStyle = offWhite; g.font = `800 92px ${FONT}`;
  g.fillText('FOR SALE', w / 2, h / 2 + 16, w - 56);
  finishPanel(g, w, h);
  return makeTex(c);
}

const stationTexCache = new Map<string, THREE.CanvasTexture>();

/** Elevated Bayhaven L station sign face (entry marquee, side fascia, or top-down roof board). */
export function stationSignTexture(name: string, variant: 'entry' | 'fascia' | 'roof'): THREE.CanvasTexture {
  const key = `${variant}|${name}`;
  const hit = stationTexCache.get(key);
  if (hit) return hit;

  const w = 640, h = variant === 'entry' ? 208 : 144, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const navy = '#163656', teal = '#1a6e70', offWhite = '#dedbd2';

  g.fillStyle = navy; g.fillRect(0, 0, w, h);
  g.fillStyle = teal;
  g.fillRect(0, 0, w, variant === 'entry' ? 18 : 14);
  g.fillRect(0, h - (variant === 'entry' ? 42 : 16), w, variant === 'entry' ? 42 : 16);
  g.strokeStyle = 'rgba(222, 219, 210, 0.45)'; g.lineWidth = 4;
  g.strokeRect(8, 8, w - 16, h - 16);

  // Circular Bayhaven L transit line badge on the left.
  const br = variant === 'entry' ? 46 : 40;
  const bx = 26 + br, by = variant === 'entry' ? 92 : h / 2;
  g.fillStyle = teal; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
  g.strokeStyle = offWhite; g.lineWidth = 6; g.stroke();
  g.fillStyle = offWhite; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${variant === 'entry' ? 62 : 54}px ${FONT}`;
  g.fillText('L', bx, by + 3);

  const tx0 = bx + br + 22;
  g.fillStyle = offWhite; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `800 ${variant === 'entry' ? 54 : 52}px ${FONT}`;
  g.fillText(name.toUpperCase(), tx0, by + 2, w - tx0 - 24);

  if (variant === 'entry') {
    g.textAlign = 'center'; g.fillStyle = offWhite; g.font = `700 24px ${FONT}`;
    g.fillText('BAYHAVEN L  •  ELEVATED TRANSIT', w / 2, h - 20);
  }

  finishPanel(g, w, h);
  const tex = makeTex(c);
  stationTexCache.set(key, tex);
  return tex;
}
