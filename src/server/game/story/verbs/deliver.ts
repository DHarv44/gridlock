// Story verb: a delivery route (a Swiftbox shift). Random homes from all over the city, a street or
// few apart, some of them an office or a flat upstairs; how many can vary each time. At each: park
// near the door, take a box out of the back of the van, carry it to the door (upstairs: the office's
// or flat's door off the corridor, on a floor the objective names). Anyone in the mission can carry;
// getting in a vehicle with a box puts it back.
import type { Count, StoryLine, StoryStep } from '../../../../shared/story/types';
import type { City } from '../../../../shared/world/cityTypes';
import { floorOf, isWayStrip } from '../../../../shared/world/levels';
import type { S2C } from '../../../../shared/protocol';
import { findIndoors, ordinal } from '../../missions/indoors';
import { doorstep, homes } from '../../systems/deliveryRounds';
import type { Ped } from '../../entities';
import type { World } from '../../world';
import { bubbles, type Run, runVehicle, spotOf } from '../run';
import { putCast } from './cast';
import { startClock, stopClock } from './meter';
import type { Verb } from './index';

type Step = Extract<StoryStep, { do: 'deliver' }>;
type Point = { x: number; y: number };
/** A drop: the door the box goes to (upstairs: in the corridor outside an office or flat, on its
 *  floor's strip), and where on the street to park for it. `floor` 0: a house. A signature drop:
 *  how long (s) the customer takes to come to the door. */
interface Drop { door: Point; street: Point; upstairs: boolean; floor: number; what: string; wait?: number }

/** Parked this close to the door (m) counts as there; this close to the van's back you take a box,
 *  this close to the door you hand it over (a house's step; an office's or flat's doorway). */
const PARKED = 32, TAKE = 2.6, HAND = 1.8, HAND_UP = 2.4;
/** Waiting for a signature: this close to the door (m) counts as still there. */
const WAIT = 5;

const doorsOf = new WeakMap<City, Point[]>();
const doors = (city: City): Point[] => {
  let d = doorsOf.get(city);
  if (!d) { d = homes(city).map(doorstep); doorsOf.set(city, d); }
  return d;
};

/** The first drop: at least a block or so out, and up to this much further than the nearest home
 *  (a depot can be well away from any). Each next: a street or few on from the last (m), never next
 *  door to one already on it. */
const FIRST_MIN = 120, FIRST_SPREAD = 600, NEXT: [number, number] = [90, 450], APART = 40;

/** A count picked: exactly n, or between [least, most]. */
export const countOf = (w: World, c: Count | undefined): number => (Array.isArray(c) ? w.rng.int(c[0], c[1]) : c ?? 0);

/** The route: `n` drops, `upstairs` of them in flats (anywhere on it when `mixed`, else the last,
 *  where scripted lines expect them), each at a random home (out of all the city's) the right
 *  distance on from the one before, so no two routes are alike. */
function plan(w: World, from: Point, n: number, upstairs: number, mixed: boolean): Drop[] {
  const all = doors(w.city), out: Drop[] = [];
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  const flats = new Set<number>();
  while (flats.size < Math.min(upstairs, n)) flats.add(mixed ? w.rng.int(0, n - 1) : n - 1 - flats.size);
  let nearest = Infinity;
  for (const d of all) { const r = far(from, d); if (r >= FIRST_MIN && r < nearest) nearest = r; }
  const first: [number, number] = [FIRST_MIN, nearest + FIRST_SPREAD];
  let at = from;
  route: for (let k = 0; k < n; k++) {
    const [lo, hi] = k === 0 ? first : NEXT;
    const fresh = (p: Point) => !out.some((d) => far(d.street, p) < APART);
    for (let tries = 0; flats.has(k) && tries < 6; tries++) {
      // (findIndoors falls back to anywhere in the city: too far, a wider ring, twice each; then a
      // house instead.)
      const reach = hi * (1 + Math.floor(tries / 2));
      const ind = findIndoors(w, at.x, at.y, lo, reach, true);
      const street = ind && { x: ind.building.place.x, y: ind.building.place.y };
      // The doorway of the office or flat it picked (the one nearest its spot by the furniture).
      const doors = ind?.building.floors.find((f) => f.f === ind.floor)?.doors ?? [];
      const door = ind && doors.reduce<Point | null>((b, d) => (!b || far(d, ind.spot) < far(b, ind.spot) ? d : b), null);
      if (ind && street && door && fresh(street) && far(at, street) <= reach * 1.5) {
        out.push({ door: { x: door.x, y: door.y }, street, upstairs: true, floor: ind.floor, what: ind.building.layout === 'tower' ? 'office' : 'flat' });
        at = street;
        continue route;
      }
    }
    // Any home in the ring; a sparse part of town widens it.
    let pool: Point[] = [];
    for (let grow = 1; grow <= 3 && !pool.length; grow++) pool = all.filter((d) => { const r = far(at, d); return r >= lo && r <= hi * grow && fresh(d); });
    if (!pool.length) break;
    const pick = pool[Math.floor(w.rng.next() * pool.length)];
    out.push({ door: pick, street: pick, upstairs: false, floor: 0, what: 'house' });
    at = pick;
  }
  return out;
}

/** The exchanges for each drop: in order, or (shuffled) drawn at random, each once. */
function order<T>(w: World, list: T[] | undefined, shuffle: boolean | undefined): T[] | undefined {
  if (!list || !shuffle) return list;
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = w.rng.int(0, i); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Says an exchange (if there is one) to everyone in the run. */
function lines(w: World, run: Run, said: StoryLine[] | undefined): void {
  if (!said?.length) return;
  const b = bubbles(w, run, said);
  for (const m of run.members) m.send({ t: 'storyLines', lines: b } satisfies S2C);
}

/** Carrying the box: to the door, or up to the floor it's on (saying so when you're on the wrong one). */
function carryLine(drop: Drop, on: number): string {
  if (!drop.upstairs) return 'Carry the box to the door';
  const floor = `the ${ordinal(drop.floor)} floor`;
  if (on === drop.floor) return `Leave the box at the ${drop.what} door (the arrow)`;
  // On the street, or on the stairs (their own strips, world/levels.ts).
  if (on === 0 || isWayStrip(on)) return `Take the box up to ${floor}: a ${drop.what}`;
  return `Wrong floor: this is the ${ordinal(on)}. The box goes ${on < drop.floor ? 'up' : 'down'} to ${floor}`;
}

const rearOf = (v: { body: { x: number; y: number; angle: number }; spec: { length: number } }): Point => ({
  x: v.body.x - Math.cos(v.body.angle) * (v.spec.length / 2 + 0.4),
  y: v.body.y - Math.sin(v.body.angle) * (v.spec.length / 2 + 0.4),
});

export const deliver: Verb<Step> = {
  start(w, run, step) {
    const from = spotOf(w, run.host, step.from, run);
    const drops = from ? plan(w, from, Math.max(1, countOf(w, step.drops)), countOf(w, step.upstairs), !!step.shuffle) : [];
    if (!drops.length) { run.failed = 'Nowhere to deliver to.'; return; }
    const arrive = order(w, step.arrive, step.shuffle), say = order(w, step.say, step.shuffle);
    // Signature drops: any of them, each customer's wait picked now (the clock allows for it).
    const signs = Math.min(drops.length, countOf(w, step.sign?.drops));
    for (let k = 0; k < 64 && drops.filter((d) => d.wait).length < signs; k++) {
      const d = drops[w.rng.int(0, drops.length - 1)];
      d.wait ||= Math.max(1, countOf(w, step.sign!.wait));
    }
    if (step.clock) {
      const c = step.clock, km = drops.reduce((t, d, i) => t + Math.hypot(d.street.x - (i ? drops[i - 1].street : from!).x, d.street.y - (i ? drops[i - 1].street : from!).y), 0) / 1000;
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
    const near = (p: Ped, q: Point, r: number) => Math.hypot(p.body.x - q.x, p.body.y - q.y) <= r;
    if (s.phase === 'drive') {
      run.objective = (s.i === 0 ? 'Drive to the first drop' : left === 1 ? 'Drive to the last drop' : 'Drive to the next drop')
        + (drop.upstairs ? `: a ${drop.what} on the ${ordinal(drop.floor)} floor` : '');
      run.point = drop.street;
      const parked = Math.hypot(v.body.x - drop.street.x, v.body.y - drop.street.y) < PARKED && Math.hypot(v.body.vx, v.body.vy) < 1;
      if (parked && crew.some((p) => !p.vehicle && near(p, drop.street, PARKED + 8))) {
        s.phase = 'take';
        if (!s.arrived.includes(s.i)) { s.arrived.push(s.i); lines(w, run, s.arrive?.[s.i]); }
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
    run.point = drop.door;
    let said = s.say?.[s.i];
    if (s.phase === 'sign') {
      // Waiting at the door with the box for the customer to come down; wandered off: carry it back.
      run.objective = 'Wait for the customer to sign for it';
      if (!near(who, drop.door, WAIT)) { s.phase = 'carry'; return 'run'; }
      if (w.time < s.until) return 'run';
      const sign = step.sign!, k = s.signed++;
      if (sign.who.length) putCast(w, run, sign.who[k % sign.who.length], drop.door.x, drop.door.y, 1.2);
      said = sign.lines?.[k % sign.lines.length] ?? said;
    } else {
      run.objective = carryLine(drop, floorOf(who.body.x));
      if (!near(who, drop.door, drop.upstairs ? HAND_UP : HAND)) return 'run';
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
