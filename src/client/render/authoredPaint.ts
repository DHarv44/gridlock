// A hand-made map's ground (world/authored.ts): its painted patches (yards, fields, dust), water
// with a muddy bank, and roads at any angle, each by what it's made of: paved (centre dashes),
// red brick, or dirt (wheel ruts, no kerb). Called by groundPaint.ts for each chunk it paints.
import { Rng } from '../../shared/rng';
import type { CityMap } from '../../shared/world/city';
import { segLength } from '../../shared/world/city';
import type { Segment } from '../../shared/world/cityTypes';
import type { Pt } from '../../shared/world/mapTypes';

const SURFACE = { paved: '#3d3f42', brick: '#7a4636', dirt: '#8f7656' } as const;
const WALK = '#a7a196';
const WATER = '#2f4a44';
const BANK = '#5e5040';
const DASH = '#d9d3c2';

type View = (x0: number, y0: number, x1: number, y1: number) => boolean;

/** The four corners of a band along a road, `half` either side of its centre line, out past
 *  each end by `ext`. */
function band(s: Segment, half: number, ext: number): Pt[] {
  const ux = s.ux ?? 1, uy = s.uy ?? 0, nx = -uy * half, ny = ux * half;
  const ax = s.x0 - ux * ext, ay = s.y0 - uy * ext, bx = s.x1 + ux * ext, by = s.y1 + uy * ext;
  return [{ x: ax + nx, y: ay + ny }, { x: bx + nx, y: by + ny }, { x: bx - nx, y: by - ny }, { x: ax - nx, y: ay - ny }];
}

function fillPoly(ctx: CanvasRenderingContext2D, pts: Pt[], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
}

const boundsOf = (pts: Pt[]) => pts.reduce((b, p) => ({ x0: Math.min(b.x0, p.x), y0: Math.min(b.y0, p.y), x1: Math.max(b.x1, p.x), y1: Math.max(b.y1, p.y) }),
  { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
const seen = (inView: View, pts: Pt[], pad = 0) => { const b = boundsOf(pts); return inView(b.x0 - pad, b.y0 - pad, b.x1 + pad, b.y1 + pad); };

export function paintAuthored(ctx: CanvasRenderingContext2D, map: CityMap, inView: View, chunkSeed: number): void {
  const city = map.city, a = city.authored!;
  // Ground patches first: yards, fields, a cement works' dust, vacant lots.
  for (const g of a.map.ground ?? []) if (seen(inView, g.poly)) fillPoly(ctx, g.poly, g.color);
  // Water, over a muddy bank.
  for (const w of a.water) {
    if (!seen(inView, w, 6)) continue;
    ctx.strokeStyle = BANK; ctx.lineWidth = 7; ctx.lineJoin = 'round';
    ctx.beginPath(); w.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
    fillPoly(ctx, w, WATER);
  }
  const roads = city.segs.filter((s) => seen(inView, band(s, s.width / 2 + (s.sidewalk ?? 0), 2)));
  // Sidewalks under everything, then the road surfaces, junctions round so roads meet at any angle.
  for (const s of roads) if (s.sidewalk) fillPoly(ctx, band(s, s.width / 2 + s.sidewalk, s.sidewalk), WALK);
  for (const s of roads) if (s.sidewalk) for (const n of [city.nodes[s.a], city.nodes[s.b]]) disc(ctx, n, s.width / 2 + s.sidewalk, WALK);
  for (const s of roads) {
    const col = SURFACE[s.surface ?? 'paved'];
    fillPoly(ctx, band(s, s.width / 2, 0), col);
    for (const n of [city.nodes[s.a], city.nodes[s.b]]) disc(ctx, n, s.width / 2, col);
  }
  const rng = new Rng(chunkSeed);
  for (const s of roads) {
    if (s.surface === 'dirt') ruts(ctx, s, rng);
    else if (s.surface === 'brick') bricks(ctx, s);
    else dashes(ctx, s);
    if (s.bridge) for (const side of [-1, 1]) fillPoly(ctx, rail(s, side), '#6b6256');
  }
}

function disc(ctx: CanvasRenderingContext2D, p: Pt, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
}

/** A bridge's parapet along one side. */
function rail(s: Segment, side: number): Pt[] {
  const ux = s.ux ?? 1, uy = s.uy ?? 0, o = (s.width / 2) * side, nx = -uy, ny = ux;
  const p = (t: number, w: number) => ({ x: s.x0 + ux * t + nx * (o + w), y: s.y0 + uy * t + ny * (o + w) });
  const len = segLength(s);
  return [p(0, 0), p(len, 0), p(len, 1.1 * side), p(0, 1.1 * side)];
}

/** Paved: a dashed centre line, kept off the junctions. */
function dashes(ctx: CanvasRenderingContext2D, s: Segment): void {
  const ux = s.ux ?? 1, uy = s.uy ?? 0, len = segLength(s), keep = s.width * 0.7;
  ctx.strokeStyle = DASH; ctx.lineWidth = 0.18; ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(s.x0 + ux * keep, s.y0 + uy * keep);
  ctx.lineTo(s.x0 + ux * (len - keep), s.y0 + uy * (len - keep));
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Dirt: two wheel ruts, darker, a little uneven. */
function ruts(ctx: CanvasRenderingContext2D, s: Segment, rng: Rng): void {
  const ux = s.ux ?? 1, uy = s.uy ?? 0, len = segLength(s), nx = -uy, ny = ux;
  ctx.strokeStyle = 'rgba(60,44,28,0.28)'; ctx.lineWidth = 0.55; ctx.lineCap = 'round';
  for (const off of [-0.8, 0.8]) {
    ctx.beginPath();
    for (let t = 0; t <= len; t += 4) {
      const w = off + (rng.next() - 0.5) * 0.25;
      const x = s.x0 + ux * t + nx * w, y = s.y0 + uy * t + ny * w;
      if (t) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

/** Red brick: courses across the road. */
function bricks(ctx: CanvasRenderingContext2D, s: Segment): void {
  const ux = s.ux ?? 1, uy = s.uy ?? 0, len = segLength(s), nx = -uy, ny = ux, h = s.width / 2;
  ctx.strokeStyle = 'rgba(40,20,14,0.22)'; ctx.lineWidth = 0.08;
  ctx.beginPath();
  for (let t = 0.5; t < len; t += 0.45) {
    ctx.moveTo(s.x0 + ux * t + nx * h, s.y0 + uy * t + ny * h);
    ctx.lineTo(s.x0 + ux * t - nx * h, s.y0 + uy * t - ny * h);
  }
  ctx.stroke();
}
