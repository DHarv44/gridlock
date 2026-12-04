// Story verbs for a vehicle one of the cast drives: put it on the road going round a part of town
// (`loop`: its driver keeps to it however they're shot at, and once its back doors are open, notices
// and radios it in), follow it (`tail`), shoot its back doors open (`doors`), and pick up what falls
// out of it (`collect`).
import { itemIndex, WANTED, zoneIndex } from '../../../../shared/packs';
import type { StoryStep } from '../../../../shared/story/types';
import { MarkKind } from '../../../../shared/marks';
import { laneOf } from '../../ai/route';
import { setTask } from '../../ai/tasks';
import type { Vehicle } from '../../entities';
import { seatPed, spawnPed, spawnVehicle } from '../../factory';
import { itemsWhere } from '../../items/gear';
import { textTo } from '../../missions/cell';
import { addHeat } from '../../systems/wanted';
import type { World } from '../../world';
import { archOf, hostPed, type Loop, modelOf, type Run, runVehicle } from '../run';
import { lines } from './deliver';
import { shootAlong, stopShooting } from './shooters';
import type { Verb } from './index';

type Step<K extends StoryStep['do']> = Extract<StoryStep, { do: K }>;
type Point = { x: number; y: number };

/** Starts at least this far from you (m); picks its next point this far on, once this close to the last. */
const MIN = 250, HOP: [number, number] = [150, 380], NEXT = 28;
/** Following: close enough (m), and lost past this; collecting: driven this far off, you've left them. */
const NEAR = 40, LOSE = 220, LEAVE = 70;

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** The middle of every road in a zone (not a trail or a bridge), with the road. */
function roadsIn(w: World, zone: string) {
  const zi = zoneIndex(zone);
  return w.city.segs.filter((s) => !s.trail && !s.bridge && s.lanes > 0)
    .map((seg) => ({ seg, x: (seg.x0 + seg.x1) / 2, y: (seg.y0 + seg.y1) / 2 }))
    .filter((r) => w.map.zoneAt(r.x, r.y) === zi);
}

/** Somewhere new to head for: a point a fair way on from here. */
function nextGoal(w: World, l: Loop, from: Point): Point {
  const ok = l.points.filter((p) => { const d = far(p, from); return d >= HOP[0] && d <= HOP[1]; });
  const pool = ok.length ? ok : l.points;
  return pool[Math.floor(w.rng.next() * pool.length)];
}

export const loop: Verb<Step<'loop'>> = {
  start(w, run, step) {
    run.loops ??= [];
    if (step.stop) { const l = run.loops.find((x) => x.id === step.id); if (l) letGo(w, l); run.loops = run.loops.filter((x) => x !== l); return; }
    const roads = roadsIn(w, step.zone ?? 'industrial'), me = hostPed(w, run);
    if (!roads.length || !me) { run.failed = 'No roads for it.'; return; }
    const at = w.pedPos(me), min = step.min ?? MIN;
    const start = roads.filter((r) => far(r, at) >= min).sort((a, b) => far(a, at) - far(b, at))[0] ?? roads[0];
    const lane = laneOf(w, start.seg, 1, 0), half = Math.hypot(lane.ex - lane.sx, lane.ey - lane.sy) / 2;
    const v = spawnVehicle(w, modelOf(step.model ?? 'swiftbox_truck'), lane.sx + lane.hx * half, lane.sy + lane.hy * half, Math.atan2(lane.hy, lane.hx), step.color ?? -1, { publicService: true });
    v.persistent = true;
    run.vehicles.set(step.id, v.id);
    run.spawned.push(v.id);
    const cast = step.driver ? run.mission.cast[step.driver] : undefined;
    const p = spawnPed(w, archOf(cast?.arch ?? 'courier'), v.body.x, v.body.y, v.body.angle);
    p.persistent = true;
    if (cast) { p.npcName = cast.name; run.actors.set(step.driver!, p.id); }
    run.spawned.push(p.id);
    seatPed(w, p, v, 0);
    setTask(p, 'drive');
    const l: Loop = { id: step.id, vid: v.id, pid: p.id, points: roads.map(({ x, y }) => ({ x, y })), goal: start, opened: 0, noticed: false, step };
    l.goal = nextGoal(w, l, v.body);
    v.serviceGoal = { ...l.goal };
    run.loops.push(l);
  },
  tick: () => 'done',
};

function letGo(w: World, l: Loop): void {
  const v = w.vehicles.get(l.vid);
  if (v) { delete v.serviceGoal; v.persistent = false; }
  const p = w.peds.get(l.pid);
  if (p) p.persistent = false;
}

/** Every tick of a run: its drivers keep going round (shot at, they drive on), and notice. */
export function tickTrucks(w: World, run: Run): void {
  for (const l of run.loops ?? []) {
    const v = w.vehicles.get(l.vid), p = w.peds.get(l.pid);
    if (!v || v.wrecked) continue;
    if (p && !p.dead && p.vehicle === v.id && p.seat === 0) {
      p.ai!.panicT = 0;
      if (p.ai!.task !== 'drive') setTask(p, 'drive');
      if (far(v.body, l.goal) < NEXT) l.goal = nextGoal(w, l, v.body);
      v.serviceGoal = { ...l.goal };
    }
    if (v.doorsOpen && !l.opened) l.opened = w.time;
    const n = l.step.notice;
    if (!n || !l.opened || l.noticed || w.time - l.opened < n.after) continue;
    // The driver's noticed: radioed in, the police are told who.
    l.noticed = true;
    run.vars.noticed = 1;
    const heat = WANTED[Math.min(WANTED.length, n.stars ?? 1) - 1].heat;
    for (const m of run.members) { if (m.heat < heat) addHeat(m, heat - m.heat); m.seenT = 0; }
    lines(w, run, n.lines);
    if (n.text) for (const m of run.members) textTo(m, n.text.from, n.text.body);
  }
}

/** The run's over: its drivers go about their day. */
export function releaseTrucks(w: World, run: Run): void {
  for (const l of run.loops ?? []) letGo(w, l);
  run.loops = [];
}

/** How far the host is from a run's vehicle (Infinity: there's none, or it's wrecked: failed). */
function behind(w: World, run: Run, id: string): { v: Vehicle; d: number } | null {
  const v = runVehicle(w, run, id), me = hostPed(w, run);
  if (!v || v.wrecked) { run.failed = 'The truck\'s wrecked, and everything in it.'; return null; }
  if (!me) return null;
  run.point = { x: v.body.x, y: v.body.y, kind: MarkKind.Follow };
  return { v, d: far(w.pedPos(me), v.body) };
}

export const tail: Verb<Step<'tail'>> = {
  start(_w, run, step) { Object.assign(run.s, { t: 0, last: 0, caught: false }); run.objective = step.objective; },
  tick(w, run, step) {
    const s = run.s as { t: number; last: number; caught: boolean };
    const b = behind(w, run, step.vehicle);
    if (!b) return 'run';
    if (b.d <= (step.near ?? NEAR)) { s.caught = true; if (s.last) s.t += w.time - s.last; s.last = w.time; }
    else s.last = 0;
    if (s.caught && b.d > (step.lose ?? LOSE)) { run.failed = 'You lost the truck.'; return 'run'; }
    return s.t >= step.s ? 'done' : 'run';
  },
};

export const doors: Verb<Step<'doors'>> = {
  start(_w, run, step) { run.s.tyres = false; run.objective = step.objective; },
  tick(w, run, step) {
    const b = behind(w, run, step.vehicle);
    if (!b) return 'run';
    if (b.d > (step.lose ?? LOSE)) { run.failed = 'You lost the truck.'; return 'run'; }
    if (!run.s.tyres && b.v.parts.tyres.some((t) => t <= 0)) { run.s.tyres = true; lines(w, run, step.tyres); }
    if (b.v.doorsOpen) { stopShooting(w, run, step.shooters); return 'done'; }
    shootAlong(w, run, step.shooters, b.v);
    return 'run';
  },
};

/** How many of an item everyone in the run has between them. */
export const held = (run: Run, item: number): number =>
  run.members.reduce((n, m) => n + itemsWhere(m.gear, (t) => t.i === item).reduce((k, t) => k + t.n, 0), 0);

export const collect: Verb<Step<'collect'>> = {
  start(_w, run, step) { run.objective = step.objective; },
  tick(w, run, step) {
    const v = runVehicle(w, run, step.vehicle), me = hostPed(w, run);
    if (!v?.spec.cargoDoors || !me) { run.failed = 'There\'s nothing to pick up.'; return 'run'; }
    const have = held(run, itemIndex(v.spec.cargoDoors.item)), at = w.pedPos(me);
    run.objective = `${step.objective} (${have})`;
    const lying = (v.spilled ?? []).map((id) => w.pickups.get(id)).filter((pk): pk is NonNullable<typeof pk> => !!pk);
    const inIt = !v.wrecked && (v.cargoLeft ?? 0) > 0;
    const next = [...lying, ...(inIt ? [v.body] : [])].sort((a, b) => far(a, at) - far(b, at))[0];
    run.point = next ? { x: next.x, y: next.y, kind: MarkKind.Pickup } : null;
    const gone = !lying.length && !inIt;
    const left = have >= (step.least ?? 1) && !!me.vehicle && (!next || far(next, at) > LEAVE);
    if (!gone && !left) return 'run';
    if (!have) { run.failed = 'You didn\'t get a single one.'; return 'run'; }
    return 'done';
  },
};
