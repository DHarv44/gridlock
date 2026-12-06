import { type PaintContext } from './paintCanvas';
// Lots and blocks on the ground canvas (groundPaint.ts calls these): parks, yards, plazas, parking,
// pads and service aprons, a town's walks. A modern city (WORLD.modern) gets lawns, driveways,
// hedges, pools, paving; an older era gets packed earth, split-rail fences, garden
// plots, wagon ruts and plank boardwalks.
import { SERVICES } from '../../shared/packs';
import { Rng } from '../../shared/rng';
import { type Lot, SIDEWALK_W } from '../../shared/world/cityTypes';
import { frontPath } from '../../shared/world/frontDoor';
import { PATH_HALF, parkPlan, type Walk } from '../../shared/world/parkLayout';
import { paintFleet } from './fleetPaint';
import { WORLD } from '../../shared/world/worldSpec';
import { behind, COPING, type R, yardBack, yardDrive, yardHedges } from './yardLayout';

function grass(ctx: PaintContext, r: R, seed: number): void {
  const rng = new Rng(seed);
  const n = Math.min(900, Math.floor(((r.x1 - r.x0) * (r.y1 - r.y0)) / 3));
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(30,60,20,0.18)' : 'rgba(170,200,110,0.12)';
    const s = rng.range(0.3, 1.4);
    ctx.fillRect(rng.range(r.x0, r.x1), rng.range(r.y0, r.y1), s, s);
  }
}

export function paintLot(ctx: PaintContext, lot: Lot, ground: string): void {
  const r = lot.rect, w = r.x1 - r.x0, h = r.y1 - r.y0;
  const fill = (c: string) => { ctx.fillStyle = c; ctx.fillRect(r.x0, r.y0, w, h); };
  if (lot.use === 'park' || (lot.use === 'yard' && WORLD.modern)) { fill(lot.use === 'park' ? '#5c8a43' : '#6a9150'); grass(ctx, r, lot.id * 31 + 7); }
  switch (lot.use) {
    case 'park': {
      const plan = parkPlan(lot);
      if (plan?.walks) { squareWalks(ctx, plan.walks, plan.rounds ?? []); break; }
      // The cross paths and the round plaza (world/parkLayout.ts; render/parkView.ts stands the
      // fountain, benches and lamps on them): a raked-gravel path, a curb of setts round the plaza.
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      const plaza = parkPlan(lot)?.plaza, pr = plaza?.r ?? Math.min(w, h) * 0.12;
      const disc = (rad: number, c: string) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill(); };
      ctx.fillStyle = '#8d8a80';
      ctx.fillRect(cx - PATH_HALF - 0.25, r.y0, PATH_HALF * 2 + 0.5, h);
      ctx.fillRect(r.x0, cy - PATH_HALF - 0.25, w, PATH_HALF * 2 + 0.5);
      disc(pr + 0.3, '#8d8a80');
      ctx.fillStyle = '#b9ad8f';
      ctx.fillRect(cx - PATH_HALF, r.y0, PATH_HALF * 2, h);
      ctx.fillRect(r.x0, cy - PATH_HALF, w, PATH_HALF * 2);
      disc(pr, '#c4b89b');
      // Paving rings round the fountain.
      ctx.strokeStyle = 'rgba(90,80,60,0.25)';
      ctx.lineWidth = 0.08;
      for (let k = 1; k < pr / 1.2; k++) { ctx.beginPath(); ctx.arc(cx, cy, k * 1.2, 0, Math.PI * 2); ctx.stroke(); }
      break;
    }
    case 'yard': if (WORLD.modern) { paintDriveway(ctx, lot); backyard(ctx, lot); } else homestead(ctx, lot, ground); break;
    // An older era's yards and squares are packed earth, not paving.
    case 'plaza': if (WORLD.modern) { fill('#a29d92'); slabJoints(ctx, r, 3); } else fill('#b09a72'); break;
    case 'parking': fill(WORLD.modern ? '#45484d' : '#a8906a'); break;
    case 'containers': fill('#6f6c66'); break;
    // An airport's airside: mown grass (its paving goes over it: airportPaint.ts).
    case 'airfield': fill('#6b8a4c'); grass(ctx, r, lot.id * 31 + 7); break;
    // A plot kept for a place still to come (world/reserves.ts): rough grass.
    case 'reserve': fill('#748a50'); grass(ctx, r, lot.id * 31 + 7); break;
    case 'fleet': paintFleet(ctx, lot); break;
    case 'pad': {
      // A concrete pad; before concrete, a packed-earth yard (a parade ground).
      fill(WORLD.modern ? '#5a5d55' : '#a08a62');
      if (lot.service !== undefined && SERVICES[lot.service].verb === 'helipad') helipad(ctx, r);
      break;
    }
    default: {
      fill(ground);
      if (lot.pad) {
        // Drive-in apron in front of service buildings (a dirt yard in an older era).
        ctx.fillStyle = WORLD.modern ? '#55585d' : '#9a7a52';
        const b = lot.building?.rect;
        if (b) ctx.fillRect(Math.min(r.x0, b.x0), Math.min(r.y0, b.y0), Math.max(r.x1, b.x1) - Math.min(r.x0, b.x0), Math.max(r.y1, b.y1) - Math.min(r.y0, b.y0));
      }
    }
  }
}

/** A town square's walks and round plazas (world/squareLayout.ts): York stone flags inside a curb of
 *  setts, the plazas paved in rings. */
function squareWalks(ctx: PaintContext, walks: Walk[], rounds: { x: number; y: number; r: number }[]): void {
  const pave = (kerb: number, c: string) => {
    ctx.strokeStyle = ctx.fillStyle = c;
    ctx.lineCap = 'square';
    for (const w of walks) { ctx.lineWidth = 2 * (w.half + kerb); ctx.beginPath(); ctx.moveTo(w.x0, w.y0); ctx.lineTo(w.x1, w.y1); ctx.stroke(); }
    for (const q of rounds) { ctx.beginPath(); ctx.arc(q.x, q.y, q.r + kerb, 0, Math.PI * 2); ctx.fill(); }
  };
  pave(0.3, '#7f7b72');
  pave(0, '#bdb6a4');
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(90,80,60,0.22)';
  ctx.lineWidth = 0.08;
  for (const q of rounds) for (let k = 1; k < q.r / 1.1; k++) { ctx.beginPath(); ctx.arc(q.x, q.y, k * 1.1, 0, Math.PI * 2); ctx.stroke(); }
}

// Lay out whole panels in world coordinates so adjacent streamed chunks share their joints.
// A sidewalk reserves one full-width panel at either end, forming square corner slabs.
function slabJoints(ctx: PaintContext, r: R, target: number, corners = false): void {
  const cuts = (lo: number, hi: number, joint: (at: number) => void) => {
    if (corners && hi - lo >= 3 * target) {
      lo += target;
      hi -= target;
      joint(lo);
      joint(hi);
    }
    const panels = Math.max(1, Math.round((hi - lo) / target));
    for (let i = 1; i < panels; i++) joint(lo + (hi - lo) * i / panels);
  };
  ctx.beginPath();
  cuts(r.x0, r.x1, x => { ctx.moveTo(x, r.y0); ctx.lineTo(x, r.y1); });
  cuts(r.y0, r.y1, y => { ctx.moveTo(r.x0, y); ctx.lineTo(r.x1, y); });
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 0.10;
  ctx.stroke();
}

export function sidewalk(ctx: PaintContext, r: R): void {
  const curb = 0.25;
  const slabs = { x0: r.x0 + curb, y0: r.y0 + curb, x1: r.x1 - curb, y1: r.y1 - curb };
  slabJoints(ctx, slabs, SIDEWALK_W - curb, true);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = curb;
  ctx.strokeRect(r.x0 + curb / 2, r.y0 + curb / 2, r.x1 - r.x0 - curb, r.y1 - r.y0 - curb);
}

function paintDriveway(ctx: PaintContext, lot: Lot): void {
  // Across the front yard and on over the sidewalk to the road, where the curb drops (world/pavement.ts).
  const d = yardDrive(lot);
  if (!d) return;
  ctx.fillStyle = '#8f8d86';
  ctx.fillRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0);
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; // the joint where the yard's slab meets the sidewalk's
  const r = lot.rect, j = 0.08;
  if (lot.front === 0) ctx.fillRect(d.x0, r.y0 - j / 2, d.x1 - d.x0, j);
  else if (lot.front === 2) ctx.fillRect(d.x0, r.y1 - j / 2, d.x1 - d.x0, j);
  else if (lot.front === 1) ctx.fillRect(r.x1 - j / 2, d.y0, j, d.y1 - d.y0);
  else ctx.fillRect(r.x0 - j / 2, d.y0, j, d.y1 - d.y0);
  // The front path up to the door, its step and the doormat (where the door is: world/frontDoor.ts).
  const { path, step, mat } = frontPath(lot);
  const rect = (q: R, c: string) => { ctx.fillStyle = c; ctx.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); };
  rect(path, '#a7a49b');
  rect(step, '#bdb9ae');
  rect(mat, '#6b4a33');
}

/** The beds the hedges stand in, and a pool or a patio behind the house (yardLayout.ts; the hedges
 *  and the pool's coping stand up in 3D: hedgeView.ts, buildingDetail.ts). */
function backyard(ctx: PaintContext, lot: Lot): void {
  ctx.fillStyle = 'rgba(40,52,26,0.85)';
  for (const h of yardHedges(lot)) ctx.fillRect(h.x0 - 0.1, h.y0 - 0.1, h.x1 - h.x0 + 0.2, h.y1 - h.y0 + 0.2);
  const { pool, patio } = yardBack(lot);
  if (pool) {
    const { x0: x, y0: y } = pool, pw = pool.x1 - x, ph = pool.y1 - y, c = COPING;
    ctx.fillStyle = '#d9d4c6'; ctx.fillRect(x - c, y - c, pw + 2 * c, ph + 2 * c);
    ctx.fillStyle = '#3fa7c9'; ctx.fillRect(x, y, pw, ph);
    // The pool's walls going down into the water: a deeper band inside the coping, darkest on the
    // side the light comes from, so it reads as sunk in.
    ctx.fillStyle = 'rgba(10,50,80,0.35)';
    ctx.fillRect(x, y, pw, 0.45); ctx.fillRect(x, y, 0.45, ph);
    ctx.fillStyle = 'rgba(10,50,80,0.18)';
    ctx.fillRect(x, y + ph - 0.3, pw, 0.3); ctx.fillRect(x + pw - 0.3, y, 0.3, ph);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + pw * 0.3, y + ph * 0.45, pw * 0.4, 0.3);
  } else if (patio) {
    ctx.fillStyle = '#a89c86';
    ctx.fillRect(patio.x0, patio.y0, patio.x1 - patio.x0, patio.y1 - patio.y0);
  }
}

/** Plank walks round a town block (its sidewalk ring): boards laid across the walk. */
export function boardwalk(ctx: PaintContext, r: R): void {
  const W = SIDEWALK_W;
  ctx.fillStyle = '#7a5a3a';
  for (const s of [[r.x0, r.y0, r.x1, r.y0 + W], [r.x0, r.y1 - W, r.x1, r.y1], [r.x0, r.y0, r.x0 + W, r.y1], [r.x1 - W, r.y0, r.x1, r.y1]]) ctx.fillRect(s[0], s[1], s[2] - s[0], s[3] - s[1]);
  ctx.strokeStyle = 'rgba(40,25,12,0.45)';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  for (let x = r.x0; x <= r.x1; x += 0.3) { ctx.moveTo(x, r.y0); ctx.lineTo(x, r.y0 + W); ctx.moveTo(x, r.y1 - W); ctx.lineTo(x, r.y1); }
  for (let y = r.y0 + W; y <= r.y1 - W; y += 0.3) { ctx.moveTo(r.x0, y); ctx.lineTo(r.x0 + W, y); ctx.moveTo(r.x1 - W, y); ctx.lineTo(r.x1, y); }
  ctx.stroke();
  // The walk's edge: a darker sill board.
  ctx.strokeStyle = 'rgba(40,25,12,0.6)';
  ctx.lineWidth = 0.2;
  ctx.strokeRect(r.x0 + 0.1, r.y0 + 0.1, r.x1 - r.x0 - 0.2, r.y1 - r.y0 - 0.2);
}

/** A homestead's yard before lawns: packed dirt and dry grass, a split-rail fence round it, wagon
 *  ruts from the road to the door, and a garden plot in rows behind the house. */
function homestead(ctx: PaintContext, lot: Lot, ground: string): void {
  const r = lot.rect, b = lot.building?.rect;
  const rng = new Rng(lot.id * 131 + 5);
  ctx.fillStyle = ground;
  ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  for (let k = 0; k < Math.min(700, ((r.x1 - r.x0) * (r.y1 - r.y0)) / 4); k++) {
    ctx.fillStyle = rng.chance(0.6) ? 'rgba(120,110,60,0.25)' : 'rgba(70,55,35,0.18)';
    ctx.beginPath(); ctx.arc(rng.range(r.x0, r.x1), rng.range(r.y0, r.y1), rng.range(0.1, 0.5), 0, Math.PI * 2); ctx.fill();
  }
  // Split-rail fence: two rails and the posts.
  ctx.strokeStyle = '#5a4026';
  ctx.lineWidth = 0.12;
  ctx.strokeRect(r.x0 + 0.4, r.y0 + 0.4, r.x1 - r.x0 - 0.8, r.y1 - r.y0 - 0.8);
  ctx.strokeRect(r.x0 + 0.6, r.y0 + 0.6, r.x1 - r.x0 - 1.2, r.y1 - r.y0 - 1.2);
  ctx.fillStyle = '#3e2c1a';
  for (let x = r.x0 + 0.5; x < r.x1; x += 2.6) { ctx.fillRect(x - 0.12, r.y0 + 0.38, 0.24, 0.24); ctx.fillRect(x - 0.12, r.y1 - 0.62, 0.24, 0.24); }
  for (let y = r.y0 + 0.5; y < r.y1; y += 2.6) { ctx.fillRect(r.x0 + 0.38, y - 0.12, 0.24, 0.24); ctx.fillRect(r.x1 - 0.62, y - 0.12, 0.24, 0.24); }
  if (!b) return;
  // Wagon ruts, road to door.
  ctx.fillStyle = 'rgba(90,65,40,0.45)';
  const rut = (x0: number, y0: number, x1: number, y1: number) => ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
  switch (lot.front) {
    case 0: rut(b.x0 + 1, r.y0, b.x0 + 1.5, b.y0); rut(b.x0 + 2.8, r.y0, b.x0 + 3.3, b.y0); break;
    case 2: rut(b.x0 + 1, b.y1, b.x0 + 1.5, r.y1); rut(b.x0 + 2.8, b.y1, b.x0 + 3.3, r.y1); break;
    case 1: rut(b.x1, b.y0 + 1, r.x1, b.y0 + 1.5); rut(b.x1, b.y0 + 2.8, r.x1, b.y0 + 3.3); break;
    case 3: rut(r.x0, b.y0 + 1, b.x0, b.y0 + 1.5); rut(r.x0, b.y0 + 2.8, b.x0, b.y0 + 3.3); break;
  }
  // A garden plot in furrows behind the house, most homesteads.
  const back = behind(lot, b, 2);
  const w = Math.min(back.x1 - back.x0, 12), h = Math.min(back.y1 - back.y0, 8);
  if (w < 4 || h < 3 || !rng.chance(0.7)) return;
  ctx.fillStyle = '#6a4e30';
  ctx.fillRect(back.x0, back.y0, w, h);
  for (let y = back.y0 + 0.4; y < back.y0 + h; y += 0.9) {
    ctx.fillStyle = 'rgba(40,28,16,0.5)'; ctx.fillRect(back.x0, y, w, 0.25);
    ctx.fillStyle = 'rgba(80,120,50,0.8)';
    for (let x = back.x0 + 0.3; x < back.x0 + w; x += 0.6) { ctx.beginPath(); ctx.arc(x, y + 0.45, 0.16, 0, Math.PI * 2); ctx.fill(); }
  }
}

function helipad(ctx: PaintContext, r: R): void {
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  ctx.fillStyle = '#3d4046';
  ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e2b93b'; ctx.lineWidth = 0.5;
  ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f2f0ea';
  ctx.fillRect(cx - 3, cy - 4, 1.2, 8); ctx.fillRect(cx + 1.8, cy - 4, 1.2, 8); ctx.fillRect(cx - 3, cy - 0.6, 6, 1.2);
}
