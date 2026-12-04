// The objective's ground marking, drawn once per look onto a canvas: a ring to stand in, a pad on a
// doorstep to leave the box on, a bay's outline to park in, brackets round something that moves, a
// dashed edge round an area. Crisp line work with a dark under-stroke so it reads on sunlit concrete
// and wet asphalt alike, and the objective's icon (hud/markIcons.ts) in it where it helps.
import * as THREE from 'three';
import type { MarkKind } from '../../shared/marks';
import { MARK_ICON, markColor, type PadShape } from '../hud/markIcons';

const S = 512;
const cache = new Map<string, THREE.CanvasTexture>();

/** Strokes a path twice: a soft dark edge under it, then the color with a little glow. */
function line(g: CanvasRenderingContext2D, color: string, width: number, path: () => void): void {
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = width * 1.9;
  path(); g.stroke();
  g.strokeStyle = color; g.lineWidth = width; g.shadowColor = color; g.shadowBlur = width * 1.2;
  path(); g.stroke();
  g.restore();
}

/** The icon, `size` px across, centered at (x, y), turned `rot` (rad). */
function icon(g: CanvasRenderingContext2D, kind: MarkKind, color: string, x: number, y: number, size: number, rot = 0): void {
  const p = new Path2D(MARK_ICON[kind]), k = size / 24;
  g.save();
  g.translate(x, y); g.rotate(rot); g.scale(k, k); g.translate(-12, -12);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 4.2; g.stroke(p);
  g.strokeStyle = color; g.lineWidth = 2.2; g.stroke(p);
  g.restore();
}

/** Four L-shaped corners of the rectangle x0..x1, y0..y1, each `len` long. */
function corners(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, len: number): void {
  g.beginPath();
  for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) {
    g.moveTo(x, y + dy * len); g.lineTo(x, y); g.lineTo(x + dx * len, y);
  }
}

function fill(g: CanvasRenderingContext2D, color: string, alpha: number, path: () => void): void {
  g.save(); g.globalAlpha = alpha; g.fillStyle = color; path(); g.fill(); g.restore();
}

function draw(g: CanvasRenderingContext2D, w: number, h: number, shape: PadShape | 'ping', kind: MarkKind): void {
  const c = markColor(kind), cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2;
  const disc = (rad: number) => () => { g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); };
  switch (shape) {
    case 'ping': line(g, c, r * 0.035, disc(r * 0.9)); return;
    case 'ring': {
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r * 0.86);
      grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, c);
      g.save(); g.globalAlpha = 0.28; g.fillStyle = grad; disc(r * 0.86)(); g.fill(); g.restore();
      line(g, c, r * 0.055, disc(r * 0.84));
      g.save(); g.globalAlpha = 0.55; line(g, c, r * 0.014, disc(r * 0.95)); g.restore();
      icon(g, kind, c, cx, cy, r * 0.8);
      return;
    }
    case 'pad': {
      const m = r * 0.14, round = r * 0.12;
      const box = () => { g.beginPath(); g.roundRect(m, m, w - 2 * m, h - 2 * m, round); };
      fill(g, c, 0.2, box);
      g.save(); g.globalAlpha = 0.6; line(g, c, r * 0.012, box); g.restore();
      line(g, c, r * 0.06, () => corners(g, m, m, w - m, h - m, r * 0.4));
      icon(g, kind, c, cx, cy, r * 0.95);
      return;
    }
    case 'bay': {
      const m = Math.min(w, h) * 0.07;
      const box = () => { g.beginPath(); g.rect(m, m, w - 2 * m, h - 2 * m); };
      fill(g, c, 0.16, box);
      g.save(); g.globalAlpha = 0.55; line(g, c, m * 0.18, box); g.restore();
      line(g, c, m * 0.55, () => corners(g, m, m, w - m, h - m, Math.min(w, h) * 0.3));
      // The P reads upright from the aisle (the bay's open end: +x on the canvas).
      icon(g, kind, c, cx, cy, Math.min(w, h) * 0.5, -Math.PI / 2);
      return;
    }
    case 'brackets': {
      const span = Math.PI / 5;
      line(g, c, r * 0.06, () => {
        g.beginPath();
        for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; g.moveTo(cx + Math.cos(a - span) * r * 0.86, cy + Math.sin(a - span) * r * 0.86); g.arc(cx, cy, r * 0.86, a - span, a + span); }
      });
      // A tick in from each, pointing at what's marked.
      g.save(); g.fillStyle = c; g.shadowColor = c; g.shadowBlur = r * 0.04;
      for (let q = 0; q < 4; q++) {
        const a = q * Math.PI / 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), t = r * 0.07;
        g.beginPath();
        g.moveTo(cx + ca * r * 0.7, cy + sa * r * 0.7);
        g.lineTo(cx + ca * r * 0.8 - sa * t, cy + sa * r * 0.8 + ca * t);
        g.lineTo(cx + ca * r * 0.8 + sa * t, cy + sa * r * 0.8 - ca * t);
        g.fill();
      }
      g.restore();
      return;
    }
    case 'area': {
      fill(g, c, 0.07, disc(r * 0.9));
      g.save(); g.setLineDash([r * 0.09, r * 0.07]); line(g, c, r * 0.022, disc(r * 0.9)); g.restore();
      return;
    }
  }
}

/** The texture for a look; `aspect` (width ÷ height) for a bay. */
export function padTexture(shape: PadShape | 'ping', kind: MarkKind, aspect = 1): THREE.CanvasTexture {
  const key = `${shape}:${kind}:${aspect.toFixed(2)}`;
  let t = cache.get(key);
  if (t) return t;
  const cv = document.createElement('canvas');
  cv.width = aspect >= 1 ? S : Math.round(S * aspect);
  cv.height = aspect >= 1 ? Math.round(S / aspect) : S;
  draw(cv.getContext('2d')!, cv.width, cv.height, shape, kind);
  t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
