import { type PaintContext } from './paintCanvas';
// A city street's years, painted onto the ground canvas (groundPaint.ts) per road segment from its
// own seed, so neighboring chunks agree: worn wheel paths, patches and utility cuts, cracks, oil
// down the lanes, manholes, and a gutter along each curb with a drain now and then and the litter
// the rain leaves in it.
import { Rng } from '../../shared/rng';
import { LANE_W, type Segment } from '../../shared/world/cityTypes';

type InView = (x0: number, y0: number, x1: number, y1: number) => boolean;

export function roadWear(ctx: PaintContext, s: Segment, inView: InView): void {
  const hw = s.width / 2;
  if (!inView(Math.min(s.x0, s.x1) - hw, Math.min(s.y0, s.y1) - hw, Math.max(s.x0, s.x1) + hw, Math.max(s.y0, s.y1) + hw)) return;
  const rng = new Rng(s.id * 7919 + 13);
  const len = s.axis === 'h' ? s.x1 - s.x0 : s.y1 - s.y0;
  const h = s.axis === 'h';
  const at = (along: number, across: number): [number, number] => (h ? [s.x0 + along, s.y0 + across] : [s.x0 + across, s.y0 + along]);
  /** A rectangle `a` long (along the road) and `b` wide, centered at (along, across). */
  const box = (along: number, across: number, a: number, b: number) => {
    const [x, y] = at(along, across);
    ctx.fillRect(x - (h ? a : b) / 2, y - (h ? b : a) / 2, h ? a : b, h ? b : a);
  };

  // Wheel paths: two slightly polished bands down each lane where the tires run.
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let lane = -s.lanes; lane < s.lanes; lane++) {
    const mid = (lane + 0.5) * LANE_W;
    for (const o of [-0.85, 0.85]) box(len / 2, mid + o, len, 0.55);
  }

  // Patches: darker fresh tar or a faded old one.
  for (let k = 0; k < Math.floor(len / 30); k++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(20,20,22,0.25)' : 'rgba(120,120,118,0.12)';
    box(rng.range(8, len - 8), rng.range(-hw + 1, hw - 1), rng.range(2, 6), rng.range(1.5, 3.5));
  }
  // Utility cuts: a long straight trench filled in darker, its edges sealed in a lighter line.
  for (let k = 0; k < Math.floor(len / 90); k++) {
    const along = rng.range(10, len - 10), across = rng.range(-hw + 1.5, hw - 1.5);
    const a = rng.range(4, 12), b = rng.range(0.7, 1.2);
    ctx.fillStyle = 'rgba(14,14,16,0.3)';
    box(along, across, a, b);
    ctx.strokeStyle = 'rgba(150,150,148,0.18)';
    ctx.lineWidth = 0.06;
    const [x, y] = at(along, across);
    ctx.strokeRect(x - (h ? a : b) / 2, y - (h ? b : a) / 2, h ? a : b, h ? b : a);
  }
  // Cracks: thin wandering lines, mostly along the road, a few across it.
  ctx.strokeStyle = 'rgba(10,10,12,0.45)';
  ctx.lineWidth = 0.07;
  for (let k = 0; k < Math.floor(len / 14); k++) {
    let along = rng.range(4, len - 4), across = rng.range(-hw + 0.6, hw - 0.6);
    const lengthwise = rng.chance(0.7);
    ctx.beginPath();
    ctx.moveTo(...at(along, across));
    for (let j = 0, n = rng.int(3, 7); j < n; j++) {
      along += lengthwise ? rng.range(0.4, 1.2) : rng.range(-0.3, 0.3);
      across += lengthwise ? rng.range(-0.25, 0.25) : rng.range(0.3, 0.8) * (k % 2 ? 1 : -1);
      ctx.lineTo(...at(along, Math.max(-hw, Math.min(hw, across))));
    }
    ctx.stroke();
  }
  // Faint oil drip line down the middle of each lane.
  ctx.fillStyle = 'rgba(10,10,10,0.07)';
  for (let lane = -s.lanes; lane < s.lanes; lane++) {
    const across = (lane + 0.5) * LANE_W;
    for (let p = 6; p < len - 6; p += rng.range(6, 16)) {
      const [x, y] = at(p, across + rng.range(-0.3, 0.3));
      const l = rng.range(1, 3);
      ctx.beginPath();
      ctx.ellipse(x, y, h ? l : 0.35, h ? 0.35 : l, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Manholes.
  for (let k = 0; k < Math.max(1, Math.floor(len / 70)); k++) {
    const [x, y] = at(rng.range(10, len - 10), rng.range(-LANE_W, LANE_W));
    ctx.fillStyle = '#2a2b2e';
    ctx.beginPath(); ctx.arc(x, y, 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,160,160,0.35)'; ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.arc(x, y, 0.32, 0, Math.PI * 2); ctx.stroke();
  }
  gutters(ctx, s, rng, len, hw, at, box);
}

/** Along each curb: a band darker with what runs off, a drain grate every so often, and litter. */
function gutters(ctx: PaintContext, s: Segment, rng: Rng, len: number, hw: number,
  at: (along: number, across: number) => [number, number], box: (along: number, across: number, a: number, b: number) => void): void {
  for (const side of [-1, 1]) {
    const edge = side * (hw - 0.25);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    box(len / 2, edge, len, 0.5);
    // Drains: a grate in the gutter by the curb, a little way in from each end and between.
    const n = Math.max(1, Math.round(len / 40));
    for (let k = 0; k < n; k++) {
      const along = n === 1 ? len / 2 : 9 + (k * (len - 18)) / (n - 1);
      ctx.fillStyle = '#1d1e21';
      box(along, side * (hw - 0.3), 0.9, 0.45);
      ctx.fillStyle = 'rgba(120,120,120,0.35)';
      for (let b = -2; b <= 2; b++) box(along + b * 0.16, side * (hw - 0.3), 0.04, 0.36);
    }
    // Litter: scraps of paper and cups caught along the curb.
    for (let k = 0; k < Math.floor(len / 9); k++) {
      const [x, y] = at(rng.range(2, len - 2), side * (hw - rng.range(0.1, 0.55)));
      const t = rng.next();
      ctx.fillStyle = t < 0.5 ? 'rgba(225,222,210,0.55)' : t < 0.75 ? 'rgba(190,60,50,0.45)' : 'rgba(150,170,190,0.45)';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rng.next() * Math.PI);
      ctx.fillRect(-0.09, -0.06, rng.range(0.12, 0.24), rng.range(0.08, 0.14));
      ctx.restore();
    }
  }
}
