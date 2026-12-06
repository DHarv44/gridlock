import { type PaintContext } from './paintCanvas';
// A van lot on the ground canvas (world/fleetLot.ts): asphalt, a planted strip round it, the bays
// lined in white with their numbers at the aisle, each row's letter, one-way arrows in at one gate,
// round the back and out at the other, and the gates' IN / OUT and stop line.
import type { Lot } from '../../shared/world/cityTypes';
import { EDGE, fleetLayout, VAN_AISLE, VAN_BAY_W } from '../../shared/world/fleetLot';

const ASPHALT = '#45484d', VERGE = '#5f7f45', LINE = '#e4e2da', YELLOW = '#d9b23a';

/** Text painted on the ground at (u, v), `size` m tall, turned `rot` (0: read driving in). */
function stencil(ctx: PaintContext, text: string, u: number, v: number, size: number, rot: number, color: string): void {
  ctx.save();
  ctx.translate(u, -v);
  ctx.rotate(rot);
  ctx.scale(size / 100, size / 100);
  ctx.font = 'bold 100px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** An arrow painted at (u, v) pointing along (du, dv). */
function arrow(ctx: PaintContext, u: number, v: number, du: number, dv: number): void {
  ctx.save();
  ctx.translate(u, -v);
  ctx.rotate(Math.atan2(-dv, du));
  ctx.fillStyle = LINE;
  ctx.fillRect(-2.2, -0.2, 2.6, 0.4);
  ctx.beginPath();
  ctx.moveTo(0.4, -0.9); ctx.lineTo(1.9, 0); ctx.lineTo(0.4, 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function paintFleet(ctx: PaintContext, lot: Lot): void {
  const f = fleetLayout(lot);
  if (!f) return;
  const r = lot.rect;
  ctx.fillStyle = ASPHALT;
  ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  ctx.save();
  // Local frame: x across (u), y back out to the street (-v).
  ctx.transform(f.ax, f.ay, f.fx, f.fy, f.ox, f.oy);
  const W = f.width / 2, D = f.depth, rows = f.rows;
  const lo = rows[0].u0, hi = rows[rows.length - 1].u1;
  const box = (u0: number, v0: number, u1: number, v1: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(u0, -v1, u1 - u0, v1 - v0); };
  // Grass strips: either side, along the back, and across the front between the gates.
  box(-W, 0, lo - 0.4, D, VERGE);
  box(hi + 0.4, 0, W, D, VERGE);
  box(-W, D - EDGE + 0.3, W, D, VERGE);
  let u = -W;
  for (const a of f.aisles) { box(u, 0, a.u - VAN_AISLE / 2, 1.2, VERGE); u = a.u + VAN_AISLE / 2; }
  box(u, 0, W, 1.2, VERGE);
  // Bays: a line between each (and at either end of the row), its back line, its number.
  const { v0, v1 } = f.bays;
  for (const row of rows) {
    for (let v = v0; v <= v1 + 0.01; v += VAN_BAY_W) box(row.u0, v - 0.06, row.u1, v + 0.06, LINE);
    const backU = row.face > 0 ? row.u0 : row.u1;
    box(backU - 0.06, v0, backU + 0.06, v1, row.face > 0 && row.u0 > lo ? YELLOW : LINE);
    row.bays.forEach((_, i) => {
      const at = row.face > 0 ? row.u1 - 0.9 : row.u0 + 0.9;
      stencil(ctx, `${i + 1}`, at, v0 + (i + 0.5) * VAN_BAY_W, 0.9, -row.face * Math.PI / 2, LINE);
    });
    stencil(ctx, row.letter, (row.u0 + row.u1) / 2, v0 - 1.4, 2, 0, YELLOW);
  }
  // The aisles: one way in at one gate, round the back, out at the other.
  const inAt = f.aisles.find((a) => a.way === 'in'), outAt = f.aisles.find((a) => a.way === 'out');
  for (const a of f.aisles) {
    if (a.way !== 'both') for (let v = v0 + 6; v < v1 - 4; v += 18) arrow(ctx, a.u, v, 0, a.way === 'in' ? 1 : -1);
    stencil(ctx, a.way === 'in' ? 'IN' : a.way === 'out' ? 'OUT' : '', a.u, 2.6, 1.5, a.way === 'out' ? Math.PI : 0, LINE);
    if (a.way === 'out') {
      box(a.u - VAN_AISLE / 2 + 0.3, 1.4, a.u + VAN_AISLE / 2 - 0.3, 1.8, LINE);
      stencil(ctx, 'STOP', a.u, 3.9, 1.3, Math.PI, LINE);
    }
  }
  if (inAt && outAt) {
    const mid = (f.back.v0 + f.back.v1) / 2;
    for (let k = 1; k < 3; k++) arrow(ctx, inAt.u + (outAt.u - inAt.u) * k / 3, mid, Math.sign(outAt.u - inAt.u), 0);
  }
  ctx.restore();
}
