// Story verb: a delivery route (a Swiftbox shift). Drops at random houses from all over the city, a
// street or few apart, and some at a business's counter on the ground floor (verbs/deliveryDrops.ts).
// At each: pull up at the curb outside, grab a box from the van, and carry it up the path to the
// front door (its step and doormat), or in through the business's door to its counter. Anyone in the
// mission can carry; getting in a vehicle with a box puts it back.
import type { Count, StoryLine, StoryStep } from '../../../../shared/story/types';
import type { S2C } from '../../../../shared/protocol';
import { MarkKind, type MarkPoint } from '../../../../shared/marks';
import { roomAt } from '../../ai/doors';
import type { Ped, Vehicle } from '../../entities';
import type { World } from '../../world';
import { bubbles, type Run, runVehicle, spotOf } from '../run';
import { putCast } from './cast';
import { type Drop, planRoute } from './deliveryDrops';
import { startClock, stopClock } from './meter';
import type { Verb } from './index';

type Step = Extract<StoryStep, { do: 'deliver' }>;
type Point = { x: number; y: number };

/** The van stopped this close (m) to the curb (or the door: pulled up on the driveway) counts as there.
 *  This close to its cargo doors, side or back, you grab a box (a van backed into a wall still gives
 *  one up). This close to a house's step you hand it over; to a business's counter (from inside). */
const PARKED = 30, TAKE = 1.6, HAND = 2.2, COUNTER = 2.6;
/** Waiting for a signature: this close to the door (m) counts as still there. */
const WAIT = 5;

/** A count picked: exactly n, or between [least, most]. */
export const countOf = (w: World, c: Count | undefined): number => (Array.isArray(c) ? w.rng.int(c[0], c[1]) : c ?? 0);

/** The exchanges for each drop: in order, or (shuffled) drawn at random, each once. */
function order<T>(w: World, list: T[] | undefined, shuffle: boolean | undefined): T[] | undefined {
  if (!list || !shuffle) return list;
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = w.rng.int(0, i); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Says an exchange (if there is one) to everyone in the run. */
export function lines(w: World, run: Run, said: StoryLine[] | undefined): void {
  if (!said?.length) return;
  const b = bubbles(w, run, said);
  for (const m of run.members) m.send({ t: 'storyLines', lines: b } satisfies S2C);
}

export const rearOf = (v: Vehicle): Point => ({
  x: v.body.x - Math.cos(v.body.angle) * (v.spec.length / 2 + 0.4),
  y: v.body.y - Math.sin(v.body.angle) * (v.spec.length / 2 + 0.4),
});

/** How far (m) a point is from the van's cargo hold: its back quarters and back doors, so getting out
 *  (beside its middle) isn't taking a box, but a step or two back is, round either side or at the
 *  back. Infinity further forward. */
export function offCargo(v: Vehicle, p: Point): number {
  const dx = p.x - v.body.x, dy = p.y - v.body.y, c = Math.cos(v.body.angle), s = Math.sin(v.body.angle);
  const fore = dx * c + dy * s, half = v.spec.length / 2;
  if (fore > -half / 4) return Infinity;
  const along = Math.max(0, -fore - half), across = Math.abs(-dx * s + dy * c) - v.spec.width / 2;
  return Math.hypot(along, Math.max(0, across));
}

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where the drop's marker sits: its front door, or a business's door until you're inside it (then
 *  its counter). One place per drop, never the curb on the way. */
const dropMark = (drop: Drop, inside = false, hint?: Point): MarkPoint => {
  const at = drop.what === 'house' || inside ? drop.door : drop.entry ?? drop.door;
  return { x: at.x, y: at.y, kind: MarkKind.Drop, ...(hint ? { hint } : {}) };
};

/** Carrying the box: where the marker is, what the job panel says, and whether it's handed over. */
function carry(w: World, drop: Drop, who: Ped): { point: MarkPoint; objective: string; there: boolean } {
  if (drop.what === 'house') return { point: dropMark(drop), objective: 'Carry the box to the front door', there: far(who.body, drop.door) <= HAND };
  // A business: in through its door, then on to the counter.
  if (roomAt(w, who.body.x, who.body.y) === drop.room) return { point: dropMark(drop, true), objective: 'Leave the box at the counter', there: far(who.body, drop.door) <= COUNTER };
  return { point: dropMark(drop), objective: `Take the box inside ${drop.name}`, there: false };
}

export const deliver: Verb<Step> = {
  start(w, run, step) {
    const from = spotOf(w, run.host, step.from, run);
    const drops = from ? planRoute(w, from, Math.max(1, countOf(w, step.drops)), countOf(w, step.inside), !!step.shuffle) : [];
    if (!drops.length) { run.failed = 'Nowhere to deliver to.'; return; }
    const arrive = order(w, step.arrive, step.shuffle), say = order(w, step.say, step.shuffle);
    // Signature drops: houses only (a customer comes to the door), each one's wait picked now (the
    // clock allows for it).
    const houses = drops.filter((d) => d.what === 'house');
    const signs = Math.min(houses.length, countOf(w, step.sign?.drops));
    for (let k = 0; k < 64 && houses.filter((d) => d.wait).length < signs; k++) {
      houses[w.rng.int(0, houses.length - 1)].wait ||= Math.max(1, countOf(w, step.sign!.wait));
    }
    if (step.clock) {
      const c = step.clock, km = drops.reduce((t, d, i) => t + far(d.street, i ? drops[i - 1].street : from!), 0) / 1000;
      startClock(w, run, Math.round(c.s + (c.perDrop ?? 0) * drops.length + (c.perKm ?? 0) * km + drops.reduce((t, d) => t + (d.wait ?? 0), 0)), c.dock);
    }
    Object.assign(run.s, { drops, i: 0, phase: 'drive', carrier: 0, arrived: [], arrive, say, signed: 0, until: 0 });
  },
  tick(w, run, step) {
    const s = run.s as { drops: Drop[]; i: number; phase: 'drive' | 'take' | 'carry' | 'sign'; carrier: number; arrived: number[]; arrive?: StoryLine[][]; say?: StoryLine[][]; signed: number; until: number };
    const v = runVehicle(w, run, step.vehicle);
    if (!v || v.wrecked) { run.failed = 'The van was wrecked.'; return 'run'; }
    const drop = s.drops[s.i];
    if (!drop) return 'done';
    const left = s.drops.length - s.i;
    const crew = run.members.map((m) => w.peds.get(m.pid)).filter((p): p is Ped => !!p && !p.dead);
    const vanAt = Math.min(far(v.body, drop.street), far(v.body, drop.door));
    if (s.phase === 'drive') {
      const approach = drop.room?.layout === 'barn' ? ' at the ranch gate' : drop.room?.layout === 'race_office' ? ' on pit road' : '';
      run.objective = `${s.i === 0 ? 'Drive to the first drop' : left === 1 ? 'Drive to the last drop' : 'Drive to the next drop'}${approach}: ${drop.name}`;
      run.point = dropMark(drop);
      const parked = vanAt < PARKED && Math.hypot(v.body.vx, v.body.vy) < 1;
      if (parked && crew.some((p) => !p.vehicle && far(p.body, v.body) < PARKED)) {
        s.phase = 'take';
        if (!s.arrived.includes(s.i)) { s.arrived.push(s.i); lines(w, run, s.arrive?.[s.i]); }
      }
      return 'run';
    }
    if (s.phase === 'take') {
      run.objective = 'Grab a box from the back of the van';
      run.point = dropMark(drop, false, rearOf(v));
      const who = crew.find((p) => !p.vehicle && offCargo(v, p.body) <= TAKE);
      if (who) { who.carrying = true; s.carrier = who.id; s.phase = 'carry'; }
      // Driven off without it: back to pulling up.
      else if (vanAt > PARKED + 10) s.phase = 'drive';
      return 'run';
    }
    const who = w.peds.get(s.carrier);
    if (!who || who.dead || who.vehicle) {
      if (who) who.carrying = false;
      s.phase = 'take';
      return 'run';
    }
    let said = s.say?.[s.i];
    if (s.phase === 'sign') {
      // Waiting at the door with the box for the customer to come down; wandered off: carry it back.
      run.point = dropMark(drop);
      run.objective = 'Wait for the customer to sign for it';
      if (far(who.body, drop.door) > WAIT) { s.phase = 'carry'; return 'run'; }
      if (w.time < s.until) return 'run';
      const sign = step.sign!, k = s.signed++;
      if (sign.who.length) putCast(w, run, sign.who[k % sign.who.length], drop.door.x, drop.door.y, 1.2);
      said = sign.lines?.[k % sign.lines.length] ?? said;
    } else {
      const c = carry(w, drop, who);
      run.point = c.point; run.objective = c.objective;
      if (!c.there) return 'run';
      if (drop.wait && step.sign) {
        s.phase = 'sign';
        if (!s.until) s.until = w.time + drop.wait;
        return 'run';
      }
    }
    who.carrying = false;
    lines(w, run, said);
    s.i++; s.phase = 'drive'; s.carrier = 0; s.until = 0;
    if (s.i < s.drops.length) return 'run';
    if (step.clock) stopClock(w, run);
    return 'done';
  },
};
