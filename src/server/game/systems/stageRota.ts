// Turns on the stage (a club's dancers): a stage holds one dancer for each PER_DANCER m² of it (one
// at least), on the spots the club's plan gives them (InteriorPlan.guards posed on a stage). The rest
// wait in the wings (InteriorPlan.wings), and every minute or two one of them takes over from one up
// there. Those waiting are the first to come over for a lap dance or a chat (systems/lapDances.ts,
// systems/dancerChats.ts). The systems that borrow a dancer (those, and rain: systems/rainPlay.ts)
// hand her back her spot, on the stage or in the wings; the rota only moves someone not borrowed.
import type { Interior, Prop } from '../../../shared/world/interiors';
import type { Ped } from '../entities';
import type { World } from '../world';

type Post = NonNullable<NonNullable<Ped['ai']>['post']>;
/** On a stage (`stage`, `spot`) or waiting in the wings (`rest`). */
interface Dancer { p: Ped; club: Club; stage?: Prop; spot?: Post; rest?: Post }
/** `spots`: the stage spots seen so far (the plan's, as its dancers come on shift). */
interface Club { room: Interior; stages: Prop[]; spots: Post[]; swapAt: number }
interface Rota { clubs: Club[]; dancers: Map<Ped, Dancer>; t: number }

/** Stage floor per dancer (m²). */
const PER_DANCER = 10;
/** How often the rota looks round (s), and the time between changeovers in a club (s). */
const STEP = 1, TURN: [number, number] = [60, 120];
/** Two spots this close (m) are the same one. */
const SAME = 0.3;
/** What someone in the wings is doing (game/activity.ts). */
const WAITING = 'Waiting for a turn on stage';

const rotas = new WeakMap<World, Rota>();

const capOf = (s: Prop) => Math.max(1, Math.floor((Math.abs(s.rect.x1 - s.rect.x0) * Math.abs(s.rect.y1 - s.rect.y0)) / PER_DANCER));
const on = (s: Prop, x: number, y: number) =>
  x >= Math.min(s.rect.x0, s.rect.x1) && x <= Math.max(s.rect.x0, s.rect.x1) && y >= Math.min(s.rect.y0, s.rect.y1) && y <= Math.max(s.rect.y0, s.rect.y1);
const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) < SAME;
/** At (or on the way to) her own place in the rota, not borrowed, not scared off. */
const idle = (d: Dancer) => {
  const ai = d.p.ai;
  return !!ai && ai.post === (d.spot ?? d.rest) && (ai.task === 'stand' || ai.task === 'guard') && !d.p.dead && d.p.down <= 0;
};

function rotaOf(w: World): Rota {
  let r = rotas.get(w);
  if (!r) {
    const clubs = w.city.interiors.filter((i) => i.wings?.length && i.props.some((p) => p.kind === 'stage'))
      .map((room): Club => ({ room, stages: room.props.filter((p) => p.kind === 'stage'), spots: [], swapAt: -1 }));
    r = { clubs, dancers: new Map(), t: 0 };
    rotas.set(w, r);
  }
  return r;
}

/** Each tick: newcomers join, stages over their size send someone to the wings, stages with room
 *  take someone from them, and now and then one up there and one waiting change over. */
export function updateStageRota(w: World, dt: number): void {
  const r = rotaOf(w);
  if ((r.t -= dt) > 0) return;
  r.t = STEP;
  for (const p of r.dancers.keys()) if (w.peds.get(p.id) !== p || p.dead) r.dancers.delete(p);
  for (const c of r.clubs) club(w, r, c);
}

/** Dancers waiting in a club's wings, free to come over (lap dances, chats). */
export function waiting(w: World, room: Interior): Ped[] {
  const out: Ped[] = [];
  for (const d of rotaOf(w).dancers.values()) if (d.club.room === room && d.rest && idle(d)) out.push(d.p);
  return out;
}

/** Whether a ped is one of a club's dancers on shift (up on a stage or waiting). */
export const inRota = (w: World, p: Ped): boolean => rotaOf(w).dancers.has(p);

function club(w: World, r: Rota, c: Club): void {
  const room = c.room.room;
  // Newcomers: a dancer at a posed spot on one of its stages (just come on shift).
  for (const p of w.peds.values()) {
    const post = p.ai?.post;
    if (!post || (post.pose !== 'dance' && post.pose !== 'pole') || p.player || p.dead || r.dancers.has(p)) continue;
    if (post.x < room.x0 || post.x > room.x1 || post.y < room.y0 || post.y > room.y1) continue;
    const stage = c.stages.find((s) => on(s, post.x, post.y));
    if (!stage) continue;
    if (!c.spots.some((s) => near(s, post))) c.spots.push({ ...post });
    r.dancers.set(p, { p, club: c, stage, spot: post });
  }
  const mine = [...r.dancers.values()].filter((d) => d.club === c);
  for (const s of c.stages) {
    const up = mine.filter((d) => d.stage === s);
    // Off first: anyone on a spot someone else has (a new shift's dancer where another took over),
    // then the stage floor's dancers before the poles', till the stage holds no more than it should.
    const taken: Post[] = [];
    let over = up.length - capOf(s);
    up.sort((a, b) => (a.spot!.pose === 'pole' ? 1 : 0) - (b.spot!.pose === 'pole' ? 1 : 0));
    for (const d of [...up].reverse()) {
      if (taken.some((t) => near(t, d.spot!)) && idle(d)) { toWings(c, mine, d); over--; } else taken.push(d.spot!);
    }
    for (const d of up) if (over > 0 && d.spot && idle(d)) { toWings(c, mine, d); over--; }
    // Room for more: someone waiting goes up, to a spot nobody has (a pole before the floor).
    const left = mine.filter((d) => d.stage === s);
    if (left.length >= capOf(s)) continue;
    const free = c.spots.filter((p) => on(s, p.x, p.y) && !left.some((d) => near(d.spot!, p))).sort((a, b) => (b.pose === 'pole' ? 1 : 0) - (a.pose === 'pole' ? 1 : 0))[0];
    const next = mine.find((d) => d.rest && idle(d));
    if (free && next) toStage(next, s, free);
  }
  // A changeover: one waiting takes the place of one up there.
  if (c.swapAt < 0) c.swapAt = w.time + w.rng.range(TURN[0], TURN[1]);
  if (w.time < c.swapAt) return;
  c.swapAt = w.time + w.rng.range(TURN[0], TURN[1]);
  const ins = mine.filter((d) => d.rest && idle(d)), outs = mine.filter((d) => d.spot && idle(d));
  if (!ins.length || !outs.length) return;
  const into = w.rng.pick(ins), out = w.rng.pick(outs), stage = out.stage!, spot = out.spot!;
  toWings(c, mine, out);
  toStage(into, stage, spot);
}

/** Off the stage to the wing spot with fewest waiting at it (shoulder to shoulder if they're full). */
function toWings(c: Club, mine: Dancer[], d: Dancer): void {
  const wings = c.room.wings!;
  const count = wings.map((g) => mine.filter((o) => o.rest && Math.hypot(o.rest.x - g.x, o.rest.y - g.y) < 0.8).length);
  const k = count.indexOf(Math.min(...count)), g = wings[k], n = count[k];
  const side = g.angle + Math.PI / 2, off = n ? 0.55 * Math.ceil(n / 2) * (n % 2 ? 1 : -1) : 0;
  d.rest = { x: g.x + Math.cos(side) * off, y: g.y + Math.sin(side) * off, angle: g.angle, doing: WAITING, exact: true };
  delete d.spot; delete d.stage;
  d.p.ai!.post = d.rest;
}

/** Up onto a stage spot (her own copy of it). */
function toStage(d: Dancer, stage: Prop, spot: Post): void {
  d.spot = { x: spot.x, y: spot.y, angle: spot.angle, ...(spot.pose ? { pose: spot.pose } : {}) };
  d.stage = stage;
  delete d.rest;
  d.p.ai!.post = d.spot;
}
