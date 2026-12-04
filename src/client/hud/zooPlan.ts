// The zoo office's plan (hud/zooOffice.ts): the grounds drawn from above on the box's canvas, laid
// long side across. The paths, the pens in their ground colours with their pools and fronts, the
// stands' slots along the promenade, the keepers' yard and the gate. Each pen's animals amble about it as dots, its name and head count
// lettered on it. Visitors wander the paths, as many as the book says are in (game/zooState.ts).
// It runs on its own clock while the canvas is up.
import { VEHICLES } from '../../shared/packs';
import type { Rect } from '../../shared/math';
import type { City } from '../../shared/world/cityTypes';
import type { Grounds } from '../../shared/world/grounds';
import { poolOf } from '../../shared/zoo/penShape';
import { zooOf, zooSpecOf } from '../game/zooState';

export const ZOO_FELT = '<canvas class="bar-canvas zoo-plan" data-bar="zoo"></canvas>';

const plan = { city: null as City | null, g: -1, running: false, view: null as View | null };
/** The pen picked (hud/zooPenPanel.ts works on it), or the stand slot (hud/zooStandPanel.ts; -1:
 *  none); a click on the plan picks one. */
export const planUi = { sel: 0, stand: -1 };

/** Starts drawing grounds `g` once its canvas is up. */
export function showPlan(city: City, g: number): void {
  plan.city = city; plan.g = g;
  if (plan.running) return;
  plan.running = true;
  requestAnimationFrame(frame);
}

const FENCE: Record<string, string> = { rail: '#2c3a2c', fence: '#6e5a3e', front: '#3b3b36', glass: '#9fd3e6', pier: '#7a3e30' };
const VISITOR = ['#e8d9c0', '#d96a4a', '#4a7fd9', '#e3c04a', '#8fbf6a', '#c47ad0', '#f2f2ee'];
const nameOf = (id: string) => VEHICLES.find((v) => v.id === id)?.name ?? id;
/** A steady pseudo-random number for dot `i`, seed `s` (0..1). */
const hash = (i: number, s: number) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

interface View { ox: number; oy: number; k: number; turn: boolean; R: Rect }

function frame(t: number): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="zoo"]');
  const g = plan.city?.grounds?.[plan.g];
  if (!c || !g) { plan.running = false; return; }
  const dpr = window.devicePixelRatio || 1, W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  if (!c.dataset.bound) {
    c.dataset.bound = '1';
    c.addEventListener('pointerdown', (e) => pick(c, e));
  }
  const ctx = c.getContext('2d');
  if (ctx && W > 0 && H > 0) draw(ctx, W, H, g, t / 1000, dpr);
  requestAnimationFrame(frame);
}

/** A click on a pen picks it. */
function pick(c: HTMLCanvasElement, e: PointerEvent): void {
  const v = plan.view, g = plan.city?.grounds?.[plan.g];
  if (!v || !g) return;
  const b = c.getBoundingClientRect(), dpr = c.width / Math.max(1, b.width);
  const px = (e.clientX - b.left) * dpr, py = (e.clientY - b.top) * dpr;
  // Canvas back to the world (viewOf's `at`, the other way).
  const x = v.turn ? v.R.x0 + (py - v.oy) / v.k : v.R.x0 + (px - v.ox) / v.k;
  const y = v.turn ? v.R.y1 - (px - v.ox) / v.k : v.R.y0 + (py - v.oy) / v.k;
  const s = (g.stalls ?? []).findIndex((q) => Math.abs(x - q.x) < 2.6 && Math.abs(y - q.y) < 2.6);
  if (s >= 0) { planUi.stand = s; return; }
  const k = g.pens.findIndex((p) => x > p.rect.x0 && x < p.rect.x1 && y > p.rect.y0 && y < p.rect.y1);
  if (k >= 0) { planUi.sel = k; planUi.stand = -1; }
}

/** World to canvas: the grounds fitted in, their long side across. */
function viewOf(R: Rect, W: number, H: number, pad: number): View {
  const w = R.x1 - R.x0, h = R.y1 - R.y0, turn = h > w;
  const gw = turn ? h : w, gh = turn ? w : h;
  const k = Math.min((W - 2 * pad) / gw, (H - 2 * pad) / gh);
  return { ox: (W - gw * k) / 2, oy: (H - gh * k) / 2, k, turn, R };
}
const at = (v: View, x: number, y: number) => v.turn
  ? { x: v.ox + (v.R.y1 - y) * v.k, y: v.oy + (x - v.R.x0) * v.k }
  : { x: v.ox + (x - v.R.x0) * v.k, y: v.oy + (y - v.R.y0) * v.k };
function rect(ctx: CanvasRenderingContext2D, v: View, r: Rect, fill: string): void {
  const a = at(v, r.x0, r.y0), b = at(v, r.x1, r.y1);
  ctx.fillStyle = fill;
  ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
}

function draw(ctx: CanvasRenderingContext2D, W: number, H: number, g: Grounds, t: number, dpr: number): void {
  const zv = zooOf(plan.g), spec = plan.city ? zooSpecOf(plan.city, plan.g) : null, v = viewOf(g.rect, W, H, 28 * dpr);
  plan.view = v;
  ctx.fillStyle = '#18221a'; ctx.fillRect(0, 0, W, H);
  rect(ctx, v, g.rect, '#3e5a36');
  for (const p of g.paths) rect(ctx, v, p, '#c8bc9e');
  rect(ctx, v, g.yard, '#8c8a7c');
  // Each pen's floor and pool as the book has them (the layout's until it's said).
  g.pens.forEach((pen, k) => {
    const bp = zv?.pens[k], floor = (bp && spec?.grounds.find((x) => x.id === bp.ground)?.color) || pen.ground;
    rect(ctx, v, pen.rect, floor);
    if (bp ? bp.pool : pen.pool) rect(ctx, v, poolOf(pen), '#4f8fb8');
  });
  // The stands' slots: what's up in each (its initial), an empty one faint; the one picked outlined.
  (g.stalls ?? []).forEach((q, k) => {
    const id = zv?.stands?.[k], p = at(v, q.x, q.y), r = Math.max(4 * dpr, v.k * 1.6);
    if (!id && !zv?.mine) return;
    ctx.fillStyle = id ? '#e3c04a' : 'rgba(242,236,216,0.25)';
    ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    if (id) { ctx.fillStyle = '#2a2116'; ctx.font = `600 ${Math.round(r * 1.3)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(id[0].toUpperCase(), p.x, p.y); }
    if (zv?.mine && k === planUi.stand) { ctx.strokeStyle = '#f2d24a'; ctx.lineWidth = 3 * dpr; ctx.strokeRect(p.x - r - 2 * dpr, p.y - r - 2 * dpr, 2 * r + 4 * dpr, 2 * r + 4 * dpr); }
  });
  // The pen picked, outlined.
  const sel = zv?.mine && planUi.stand < 0 ? g.pens[planUi.sel] : undefined;
  if (sel) {
    const a = at(v, sel.rect.x0, sel.rect.y0), b = at(v, sel.rect.x1, sel.rect.y1);
    ctx.strokeStyle = '#f2d24a'; ctx.lineWidth = 3 * dpr;
    ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  }
  ctx.lineCap = 'round';
  // Pens' fronts come in the pens' order (world/grounds.ts lays each pen's front first): glass or a
  // railing as the book says.
  let front = 0;
  for (const b of g.barriers) {
    if (b.kind === 'pier') continue;
    const a = at(v, b.a.x, b.a.y), e = at(v, b.b.x, b.b.y);
    const kind = b.kind === 'front' || b.kind === 'glass' ? (zv?.pens[front++]?.glass ?? b.kind === 'glass') ? 'glass' : 'front' : b.kind;
    ctx.strokeStyle = FENCE[kind] ?? FENCE.fence; ctx.lineWidth = (kind === 'glass' || kind === 'front' ? 3 : 2) * dpr;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(e.x, e.y); ctx.stroke();
  }
  const font = (px: number, bold = true) => `${bold ? '600 ' : ''}${Math.round(px * dpr)}px system-ui, sans-serif`;
  // The animals: dots ambling round the ground they roam; the pen's name and head count.
  g.pens.forEach((pen, k) => {
    const n = zv?.pens[k]?.count ?? pen.count, animal = zv?.pens[k]?.animal ?? pen.animal, r = pen.roam;
    ctx.fillStyle = '#2a2116';
    for (let i = 0; i < n; i++) {
      const s = k * 31 + i, sp = 0.05 + hash(s, 3) * 0.05;
      const fx = 0.5 + 0.42 * Math.sin(t * sp + hash(s, 1) * 6.3), fy = 0.5 + 0.42 * Math.sin(t * sp * 0.8 + hash(s, 2) * 6.3);
      const p = at(v, r.x0 + (r.x1 - r.x0) * fx, r.y0 + (r.y1 - r.y0) * fy);
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.5 * dpr, v.k * 0.9), 0, Math.PI * 2); ctx.fill();
    }
    const m = at(v, (pen.rect.x0 + pen.rect.x1) / 2, (pen.rect.y0 + pen.rect.y1) / 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(12); ctx.fillStyle = 'rgba(20,24,18,0.85)';
    ctx.fillText(n ? `${nameOf(animal)} ×${n}` : 'Empty', m.x, m.y);
  });
  // Visitors on the paths: each keeps to one, wandering up and down it.
  const inside = Math.min(400, zv?.inside ?? 0);
  for (let i = 0; i < inside; i++) {
    const p = g.paths[Math.floor(hash(i, 7) * g.paths.length) % g.paths.length], sp = 0.03 + hash(i, 8) * 0.04;
    const fx = 0.5 + 0.45 * Math.sin(t * sp + hash(i, 9) * 6.3), fy = 0.5 + 0.4 * Math.sin(t * sp * 1.3 + hash(i, 10) * 6.3);
    const q = at(v, p.x0 + (p.x1 - p.x0) * fx, p.y0 + (p.y1 - p.y0) * fy);
    ctx.fillStyle = VISITOR[i % VISITOR.length];
    ctx.fillRect(q.x - 1.5 * dpr, q.y - 1.5 * dpr, 3 * dpr, 3 * dpr);
  }
  // The gate and the office.
  const gp = at(v, g.gate.x, g.gate.y);
  ctx.fillStyle = '#7a3e30'; ctx.fillRect(gp.x - 5 * dpr, gp.y - 5 * dpr, 10 * dpr, 10 * dpr);
  ctx.font = font(11); ctx.fillStyle = '#f2ecd8'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  if (g.office) {
    const op = at(v, g.office.x, g.office.y);
    ctx.fillStyle = '#e3c04a'; ctx.beginPath(); ctx.arc(op.x, op.y, 4 * dpr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2ecd8'; ctx.fillText('Office', op.x + 7 * dpr, op.y);
  }
  ctx.fillText('Gate', gp.x + 8 * dpr, gp.y);
  // Along the top: open or shut, how many are in.
  ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = font(13);
  ctx.fillStyle = zv?.open ? '#9ccf4a' : '#c9a0a0';
  ctx.fillText(zv?.open ? `OPEN · ${zv.inside.toLocaleString('en-US')} visitors in` : 'CLOSED', 12 * dpr, 8 * dpr);
}
