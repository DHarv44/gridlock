// Story verb: a delivery route (a Swiftbox shift). Homes near one another from a start, one or more
// of them up in a flat. At each: park near the door, take a box out of the back of the van, carry it
// to the door. Anyone in the mission can carry; getting in a vehicle with a box puts it back.
import type { StoryLine, StoryStep } from '../../../../shared/story/types';
import type { City } from '../../../../shared/world/cityTypes';
import type { S2C } from '../../../../shared/protocol';
import { findIndoors } from '../../missions/indoors';
import { doorstep, homes } from '../../systems/deliveryRounds';
import type { Ped } from '../../entities';
import type { World } from '../../world';
import { bubbles, type Run, runVehicle, spotOf } from '../run';
import type { Verb } from './index';

type Step = Extract<StoryStep, { do: 'deliver' }>;
type Point = { x: number; y: number };
/** A drop: the door the box goes to (up in a flat: on its floor's strip), and where on the street
 *  to park for it. */
interface Drop { door: Point; street: Point; upstairs: boolean }

/** Parked this close to the door (m) counts as there; this close to the van's back you take a box,
 *  this close to the door you hand it over. */
const PARKED = 32, TAKE = 2.6, HAND = 1.8;

const doorsOf = new WeakMap<City, Point[]>();
const doors = (city: City): Point[] => {
  let d = doorsOf.get(city);
  if (!d) { d = homes(city).map(doorstep); doorsOf.set(city, d); }
  return d;
};

/** The route: the nearest home at least a block or so out (a depot can be well away from any), each
 *  next the nearest a street or so on, not next door to one already on it. */
function plan(w: World, from: Point, n: number, upstairs: number): Drop[] {
  const all = doors(w.city), used: Point[] = [], out: Drop[] = [];
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  let at = from;
  for (let k = 0; k < n - upstairs; k++) {
    const lo = k === 0 ? 120 : 90;
    let best: Point | null = null, bd = Infinity;
    for (const d of all) {
      const r = far(at, d);
      if (r < lo || used.some((u) => far(u, d) < 40)) continue;
      if (r < bd) { bd = r; best = d; }
    }
    if (!best) break;
    used.push(best);
    out.push({ door: best, street: best, upstairs: false });
    at = best;
  }
  for (let k = 0; k < upstairs; k++) {
    const ind = findIndoors(w, at.x, at.y, 60, 400, true);
    if (!ind) break;
    out.push({ door: { x: ind.spot.x, y: ind.spot.y }, street: { x: ind.building.place.x, y: ind.building.place.y }, upstairs: true });
    at = out[out.length - 1].street;
  }
  return out;
}

/** Says an exchange (if there is one) to everyone in the run. */
function lines(w: World, run: Run, said: StoryLine[] | undefined): void {
  if (!said?.length) return;
  const b = bubbles(w, run, said);
  for (const m of run.members) m.send({ t: 'storyLines', lines: b } satisfies S2C);
}

const rearOf =(v: { body: { x: number; y: number; angle: number }; spec: { length: number } }): Point => ({
  x: v.body.x - Math.cos(v.body.angle) * (v.spec.length / 2 + 0.4),
  y: v.body.y - Math.sin(v.body.angle) * (v.spec.length / 2 + 0.4),
});

export const deliver: Verb<Step> = {
  start(w, run, step) {
    const from = spotOf(w, run.host, step.from, run);
    const drops = from ? plan(w, from, step.drops, step.upstairs ?? 0) : [];
    if (!drops.length) { run.failed = 'Nowhere to deliver to.'; return; }
    Object.assign(run.s, { drops, i: 0, phase: 'drive', carrier: 0, arrived: [] });
  },
  tick(w, run, step) {
    const s = run.s as { drops: Drop[]; i: number; phase: 'drive' | 'take' | 'carry'; carrier: number; arrived: number[] };
    const v = runVehicle(w, run, step.vehicle);
    if (!v || v.wrecked) { run.failed = 'The van was wrecked.'; return 'run'; }
    const drop = s.drops[s.i];
    if (!drop) return 'done';
    const left = s.drops.length - s.i;
    const crew = run.members.map((m) => w.peds.get(m.pid)).filter((p): p is Ped => !!p && !p.dead);
    const near = (p: Ped, q: Point, r: number) => Math.hypot(p.body.x - q.x, p.body.y - q.y) <= r;
    if (s.phase === 'drive') {
      run.objective = s.i === 0 ? 'Drive to the first drop' : left === 1 ? 'Drive to the last drop' : 'Drive to the next drop';
      run.point = drop.street;
      const parked = Math.hypot(v.body.x - drop.street.x, v.body.y - drop.street.y) < PARKED && Math.hypot(v.body.vx, v.body.vy) < 1;
      if (parked && crew.some((p) => !p.vehicle && near(p, drop.street, PARKED + 8))) {
        s.phase = 'take';
        if (!s.arrived.includes(s.i)) { s.arrived.push(s.i); lines(w, run, step.arrive?.[s.i]); }
      }
      return 'run';
    }
    if (s.phase === 'take') {
      run.objective = 'Take the box out of the back of the van';
      run.point = rearOf(v);
      const who = crew.find((p) => !p.vehicle && near(p, run.point!, TAKE));
      if (who) { who.carrying = true; s.carrier = who.id; s.phase = 'carry'; }
      // Driven off without it: back to parking up.
      else if (Math.hypot(v.body.x - drop.street.x, v.body.y - drop.street.y) > PARKED + 10) s.phase = 'drive';
      return 'run';
    }
    const who = w.peds.get(s.carrier);
    if (!who || who.dead || who.vehicle) {
      if (who) who.carrying = false;
      s.phase = 'take';
      return 'run';
    }
    run.objective = drop.upstairs ? 'Take the box up to the flat' : 'Carry the box to the door';
    run.point = drop.door;
    if (!near(who, drop.door, HAND)) return 'run';
    who.carrying = false;
    lines(w, run, step.say?.[s.i]);
    s.i++; s.phase = 'drive'; s.carrier = 0;
    return s.i >= s.drops.length ? 'done' : 'run';
  },
};
