// A public works yard's road crew (ServiceSpec.roadCrew). In a season cold enough to snow its trucks
// are plows: once the main roads average `deploy` inches they go out, take the nearest main road
// with snow worth a pass that no other plow has, drive down it slowly at work (VF.work) (in
// traffic, stopping at the lights; cars pass them), a lane at a time, the blade leaving its strip
// a thin packed layer (plowBlade.ts) that fills again while it snows. Main roads first, then side
// streets, never alleys or dirt trails; back to the yard once every street's under `worth` inches.
// The rest of the year the yard's sweepers, if it has them, go around a few main roads by day.
// StationFleet deploys and recalls the trucks like a depot's vans; this picks their streets and
// counts what they clear.
import { SERVICES, type RoadCrewSpec } from '../../../shared/packs';
import { offsetOn, SNOW_STEP_IN, stripsBetween } from '../../../shared/sim/snow';
import { LANE_W, type Place, type Segment } from '../../../shared/world/cityTypes';
import { WEATHER_KINDS } from '../../../shared/world/weather';
import { laneOf } from '../ai/route';
import type { Ped, Vehicle } from '../entities';
import type { Unit } from '../serviceRoster';
import type { World } from '../world';
import { bladeWork } from './plowBlade';
import { laneDepth, lanePlowed, laneStrips, PLOWED, plowStreet } from './roadSnow';
import { climateOdds } from './weather';

export type CrewWork = 'plow' | 'sweep';

/** A truck has done a street once it's driven this share of it. */
const DONE = 0.8;
/** Sweepers go out between these hours, and a street swept is left this long (real s). */
const SWEEP_HOURS = [9, 17], SWEPT_FOR = 900;
/** After a run a truck's in the yard this long (real s) before it goes out again. */
const REST = { plow: 20, sweep: 300 };

export const crewSpec = (place: Place): RoadCrewSpec | undefined => SERVICES[place.spec].roadCrew;

/** Streets a plow works: main roads (two lanes or more) and side streets; not alleys or trails. */
const streets = new WeakMap<World, { main: Segment[]; side: Segment[] }>();
function streetsOf(w: World): { main: Segment[]; side: Segment[] } {
  let s = streets.get(w);
  if (!s) {
    const all = w.city.segs.filter((g) => !g.alley && !g.trail);
    streets.set(w, s = { main: all.filter((g) => g.lanes > 1), side: all.filter((g) => g.lanes === 1) });
  }
  return s;
}

export const lengthOf = (g: Segment): number => Math.hypot(g.x1 - g.x0, g.y1 - g.y0);

/** The main roads' average depth (inches), by length. */
export function mainDepth(w: World): number {
  let d = 0, m = 0;
  for (const g of streetsOf(w).main) { const l = lengthOf(g); d += laneDepth(w, g.id) * l; m += l; }
  return m ? (d / m) * SNOW_STEP_IN : 0;
}

/** Plowing in a month it can snow (its climate odds list snow; systems/weather.ts climateOdds), or
 *  while there's snow on the streets; sweeping otherwise. */
export function seasonWork(w: World): CrewWork {
  const odds = climateOdds(w);
  return (odds.snow ?? 0) + (odds.blizzard ?? 0) > 0 || w.snow.field.any ? 'plow' : 'sweep';
}

/** Once it's stopped snowing, is any street still under `worth` inches or more? (A storm's last
 *  side streets, left when the crews changed shift.) Worked out once a tick. */
const leftAt = new WeakMap<World, { at: number; left: boolean }>();
function snowLeft(w: World, spec: RoadCrewSpec): boolean {
  const kind = WEATHER_KINDS[w.weather.to];
  if (kind === 'snow' || kind === 'blizzard') return false;
  let m = leftAt.get(w);
  if (m?.at !== w.time) {
    const { main, side } = streetsOf(w);
    leftAt.set(w, m = { at: w.time, left: [...main, ...side].some((g) => wants(w, g, 'plow', spec, true)) });
  }
  return m.left;
}

/** What the yard's trucks would go out to do now, if anything: plow once the main roads are deep
 *  enough, or to finish off what a storm left. */
export function crewDue(w: World, spec: RoadCrewSpec): CrewWork | null {
  const work = seasonWork(w);
  if (work === 'plow') return mainDepth(w) >= spec.deploy || snowLeft(w, spec) ? 'plow' : null;
  const hour = w.gameMinutes / 60;
  return spec.sweeper && hour >= SWEEP_HOURS[0] && hour < SWEEP_HOURS[1] ? 'sweep' : null;
}

/** Every work vehicle (VehicleSpec.works) a crew's driving, for the maps (YouState.works): where it
 *  is and its type. Worked out once a tick, however many players are sent it. */
const onMap = new WeakMap<World, { at: number; list: [number, number, number][] }>();
export function worksPositions(w: World): [number, number, number][] {
  let m = onMap.get(w);
  if (m?.at === w.time) return m.list;
  const list: [number, number, number][] = [];
  for (const v of w.vehicles.values()) {
    if (!v.spec.works || v.wrecked || !v.seats[0] || w.peds.get(v.seats[0])?.player) continue;
    list.push([Math.round(v.body.x), Math.round(v.body.y), v.type]);
  }
  onMap.set(w, m = { at: w.time, list });
  return m.list;
}

/** A truck going out: the vehicle for the work, which the fleet then puts on the road. */
export const crewVehicle = (spec: RoadCrewSpec, work: CrewWork): string => work === 'sweep' && spec.sweeper ? spec.sweeper : spec.plow;

/** On the road: slow, at work (VF.work: a plow's blade down, the beacons on), nothing done yet. */
export function startCrew(u: Unit, v: Vehicle, spec: RoadCrewSpec): void {
  v.crawl = spec.speed; v.work = true;
  delete u.street; delete u.run; u.swept = 0; u.waypoint = 0;
}

/** Where each truck last got somewhere, and when (real s). */
const lastMoved = new WeakMap<Unit, { x: number; y: number; t: number }>();
/** A truck that's not got WEDGED_M from where it was in WEDGED_S (wedged in traffic, a standoff
 *  that won't resolve). The fleet takes it home unseen (systems/stationFleet.ts). */
const WEDGED_M = 6, WEDGED_S = 60;
export function crewWedged(w: World, u: Unit, v: Vehicle): boolean {
  const m = lastMoved.get(u);
  if (!m || Math.hypot(v.body.x - m.x, v.body.y - m.y) > WEDGED_M) { lastMoved.set(u, { x: v.body.x, y: v.body.y, t: w.time }); return false; }
  return w.time - m.t > WEDGED_S;
}

/** Back in the yard: when it may go out again. */
export function crewRest(w: World, u: Unit, spec: RoadCrewSpec): number {
  delete u.street; delete u.run; u.swept = 0; lastMoved.delete(u); ahead.delete(u);
  return w.time + REST[u.model === spec.sweeper && spec.sweeper !== spec.plow ? 'sweep' : 'plow'];
}

const sweptAt = new WeakMap<World, Map<number, number>>();
const swept = (w: World): Map<number, number> => { let m = sweptAt.get(w); if (!m) sweptAt.set(w, m = new Map()); return m; };
/** Streets a truck couldn't get down (it kept arriving the wrong way around): left a while (real s)
 *  unless there's nothing else to do (`retry`); after TRIES such tries, given up on for GIVE_UP. */
const passedAt = new WeakMap<World, Map<number, { at: number; n: number }>>(), PASS_FOR = 120, TRIES = 3, GIVE_UP = 1800;
const passed = (w: World): Map<number, { at: number; n: number }> => { let m = passedAt.get(w); if (!m) passedAt.set(w, m = new Map()); return m; };
function pass(w: World, seg: number): void {
  const p = passed(w).get(seg);
  passed(w).set(seg, { at: w.time, n: p && w.time - p.at < GIVE_UP ? p.n + 1 : 1 });
}

/** Does street `g` still want this work? (`retry`: one passed a little while ago does, if it's
 *  not been given up on.) */
function wants(w: World, g: Segment, work: CrewWork, spec: RoadCrewSpec, retry = false): boolean {
  const p = passed(w).get(g.id);
  if (p && w.time - p.at < (p.n >= TRIES ? GIVE_UP : retry ? 0 : PASS_FOR)) return false;
  if (work === 'sweep') return w.time - (swept(w).get(g.id) ?? -Infinity) > SWEPT_FOR;
  const d = laneDepth(w, g.id);
  return d * SNOW_STEP_IN >= spec.worth && d > PLOWED;
}

/** Another truck's street this close (m) counts the nearer street as this much further, so the
 *  trucks spread out rather than queue behind one another down one road. */
const CROWD = 250, CROWDED = 600;
const mid = (g: Segment) => ({ x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2 });

/** The nearest street wanting it that no other truck has, away from the others: a main road if
 *  any, else (plowing) a side street. */
function pick(w: World, at: { x: number; y: number }, taken: Set<number>, work: CrewWork, spec: RoadCrewSpec, retry = false): Segment | undefined {
  const { main, side } = streetsOf(w);
  const others = [...taken].map((id) => mid(w.city.segs[id]));
  for (const list of work === 'plow' ? [main, side] : [main]) {
    let best: Segment | undefined, far = Infinity;
    for (const g of list) {
      if (taken.has(g.id) || !wants(w, g, work, spec, retry)) continue;
      const m = mid(g);
      let d = Math.abs(m.x - at.x) + Math.abs(m.y - at.y);
      if (others.some((o) => Math.abs(o.x - m.x) + Math.abs(o.y - m.y) < CROWD)) d += CROWDED;
      if (d < far) { far = d; best = g; }
    }
    if (best) return best;
  }
  return undefined;
}

/** Nobody this near (m) sees a truck: what it gets through then runs at its `pace`. */
const SEEN = 140;
/** Road a truck's banked out of sight (m) and where it was a tick ago; `next`: the street it's
 *  banking for. */
const ahead = new WeakMap<Unit, { x: number; y: number; m: number; next?: number }>();

/** Out of sight a truck gets through `pace` times the road it drives (the game's clock runs far
 *  faster than its traffic): what it drives beyond its own street goes on the nearest streets that
 *  want the work, main roads first, as if it had driven them. A truck going nowhere banks nothing. */
function unseenWork(w: World, u: Unit, v: Vehicle, units: Unit[], work: CrewWork, spec: RoadCrewSpec): void {
  const b = v.body, pace = spec.pace ?? 1;
  let a = ahead.get(u);
  if (!a) { ahead.set(u, a = { x: b.x, y: b.y, m: 0 }); return; }
  const moved = Math.hypot(b.x - a.x, b.y - a.y);
  a.x = b.x; a.y = b.y;
  if (pace <= 1 || w.nearestPlayerDist2(b.x, b.y) < SEEN * SEEN) { a.m = 0; delete a.next; return; }
  a.m += moved * (pace - 1);
  for (;;) {
    let g = a.next !== undefined ? w.city.segs[a.next] : undefined;
    if (!g || g.id === u.street || units.some((o) => o.street === g!.id) || !wants(w, g, work, spec)) {
      const taken = new Set(units.filter((o) => o.street !== undefined).map((o) => o.street!));
      g = pick(w, b, taken, work, spec);
      a.next = g?.id;
    }
    // (A plow's run is a lane: a street's as much work as it has lanes left to plow.)
    if (!g) return;
    const runs = work === 'plow' ? Math.max(1, laneStrips(g).filter((l) => !lanePlowed(w, g!.id, l)).length) : 1;
    if (a.m < lengthOf(g) * runs) return;
    a.m -= lengthOf(g) * runs;
    delete a.next;
    if (work === 'plow') plowStreet(w, g.id);
    else { swept(w).set(g.id, w.time); u.swept = (u.swept ?? 0) + 1; }
  }
}

/** Where to aim to drive down street `g`: near its far end from `at` (or the near end: `back`), in
 *  the lane that runs that way. */
function along(w: World, g: Segment, at: { x: number; y: number }, back: boolean): { x: number; y: number } {
  const A = w.city.nodes[g.a], B = w.city.nodes[g.b];
  const fromA = Math.hypot(at.x - A.x, at.y - A.y) <= Math.hypot(at.x - B.x, at.y - B.y);
  const dir: 1 | -1 = fromA !== back ? 1 : -1;
  return endOf(w, g, dir, 0);
}
const endOf = (w: World, g: Segment, dir: 1 | -1, lane: number): { x: number; y: number } => {
  const L = laneOf(w, g, dir, lane), inset = Math.min(8, lengthOf(g) / 3);
  return { x: L.ex - L.hx * inset, y: L.ey - L.hy * inset };
};

/** A plow's next run down street `g` from `at`: a lane that wants plowing (never plowed, or filled
 *  in again past `worth`; the way it's facing from the end it's nearest first, then back the other
 *  way), the far end to aim at; none left, undefined. */
function nextRun(w: World, g: Segment, at: { x: number; y: number }, spec: RoadCrewSpec): { goal: { x: number; y: number }; lane: number } | undefined {
  const A = w.city.nodes[g.a], B = w.city.nodes[g.b];
  const fromA = Math.hypot(at.x - A.x, at.y - A.y) <= Math.hypot(at.x - B.x, at.y - B.y);
  const refilled = w.snow.cutDepth[g.id] * SNOW_STEP_IN >= spec.worth;
  for (const dir of fromA ? [1, -1] as const : [-1, 1] as const) {
    for (let lane = 0; lane < g.lanes; lane++) {
      const L = laneOf(w, g, dir, lane), o = offsetOn(g, (L.sx + L.ex) / 2, (L.sy + L.ey) / 2);
      if (refilled || !lanePlowed(w, g.id, stripsBetween(g, o - LANE_W / 2, o + LANE_W / 2))) return { goal: endOf(w, g, dir, lane), lane };
    }
  }
  return undefined;
}

/** A truck on the road, every tick: a plow's blade clears what it drives down (plowBlade.ts), down
 *  on main roads and its own street, up going along a side street to get somewhere; a sweeper
 *  counts a street swept once it's done most of it. It takes the next street when its own is done
 *  (a plow, every lane of it), and aims down it. False: nothing left to do, back to the yard. */
export function crewStep(w: World, u: Unit, v: Vehicle, driver: Ped | undefined, units: Unit[], spec: RoadCrewSpec): boolean {
  const work: CrewWork = u.model === spec.sweeper && spec.sweeper !== spec.plow ? 'sweep' : 'plow';
  const drive = driver?.ai?.drive, on = drive?.seg, b = v.body;
  if (work === 'plow') {
    const g = on !== undefined ? w.city.segs[on] : undefined;
    v.work = !g || on === u.street || (g.lanes > 1 && !g.alley && !g.trail);
    bladeWork(w, v);
    if (drive && u.street !== undefined && u.lane !== undefined) drive.laneFor = { seg: u.street, lane: u.lane };
  } else if (on !== undefined) {
    // How far it's come down the street under it.
    const r = u.run;
    if (!r || r.seg !== on) u.run = { seg: on, m: 0, x: b.x, y: b.y };
    else {
      r.m += Math.hypot(b.x - r.x, b.y - r.y); r.x = b.x; r.y = b.y;
      const g = w.city.segs[on];
      if (r.m >= DONE * lengthOf(g) && !g.alley && !g.trail) {
        if (wants(w, g, work, spec)) { swept(w).set(on, w.time); u.swept = (u.swept ?? 0) + 1; }
        r.m = -Infinity; // counted
      }
    }
  }
  unseenWork(w, u, v, units, work, spec);
  if (work === 'sweep' && (u.swept ?? 0) >= (spec.sweeps ?? 6)) return false;
  let g = u.street !== undefined ? w.city.segs[u.street] : undefined;
  // Its street's done (by it, or another truck on the way past): the next; with nothing else
  // left, one it couldn't get down before has another go.
  if (!g || !wants(w, g, work, spec, true)) {
    const taken = new Set(units.filter((o) => o !== u && o.street !== undefined).map((o) => o.street!));
    g = pick(w, b, taken, work, spec) ?? pick(w, b, taken, work, spec, true);
    u.waypoint = 0;
    if (!g) { delete u.street; delete u.lane; return false; }
    u.street = g.id;
    aim(w, u, v, g, work, spec, false);
  }
  // At the end of a run: a plow takes the next lane, up to a run a lane and one more; a sweeper (or
  // one that came the wrong way around), back down it once. Then it's left for the next pass.
  const goal = v.serviceGoal;
  if (goal && Math.hypot(b.x - goal.x, b.y - goal.y) < 12) {
    if (u.waypoint++ < (work === 'plow' ? 2 * g.lanes + 1 : 1) && aim(w, u, v, g, work, spec, true)) return true;
    pass(w, g.id); delete u.street; delete u.lane;
  }
  return true;
}

/** Points a truck down street `g`: a plow down its next lane to plow (none: false, and it goes
 *  down it the way it's facing anyway), a sweeper down it the way it's facing, or `back`. */
function aim(w: World, u: Unit, v: Vehicle, g: Segment, work: CrewWork, spec: RoadCrewSpec, back: boolean): boolean {
  const run = work === 'plow' ? nextRun(w, g, v.body, spec) : undefined;
  if (run) { u.lane = run.lane; v.serviceGoal = run.goal; return true; }
  delete u.lane;
  v.serviceGoal = along(w, g, v.body, back);
  return work === 'sweep';
}
