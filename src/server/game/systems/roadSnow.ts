// How deep the snow lies on each street (shared/sim/snow.ts RoadSnow), which drives grip for
// everyone (sim/physics.ts) and is drawn by the client. It builds while it snows (a blizzard
// fastest, and it drifts deeper off the road), up to 6 inches on a street and 3 feet off it, and
// melts once it stops: slowly at midwinter, quickly in a mild month, faster on a street (traffic
// and salt) and faster still in the rain. Each street fills a little faster or slower than the
// next (shelter, traffic), so the numbers change a few streets at a time; a snapshot sends only
// the streets that changed (snapshot.ts snowWire). Rain leaves the roads wet for a while. A busy
// road gets less of it and loses it sooner than a quiet street or an alley (systems/roadUse.ts).
import { coldOf, dateOf } from '../../../shared/calendar';
import { RULES } from '../../../shared/packs';
import { GROUND_CAP, PACKED, ROAD_CAP, RoadSnow, SNOW_STEP_IN } from '../../../shared/sim/snow';
import { freezes, type Sky, skyOf } from '../../../shared/world/weather';
import type { Player, Vehicle } from '../entities';
import type { World } from '../world';
import { countUse, type RoadUse, roadUse } from './roadUse';

/** The streets are looked at this often (real seconds). */
const EVERY = 1;
/** Snow falling, inches a game hour, at a blizzard's (sky.snow 1); a steady snow (0.55) about 1.5. */
const FALL = 3.5;
/** A blizzard's wind piles it this much deeper off the road. */
const DRIFT = 0.6;
/** Melting, inches a game hour: at midwinter on a street (traffic, salt) and off it... */
const MELT_ROAD = 0.45, MELT_GROUND = 0.25;
/** ...and this much more in the warmest month, and in the rain (at sky.rain 1). */
const MELT_WARM = 4, MELT_RAIN = 1.5;
/** A wet road dries in about this many game hours once the rain stops. */
const DRY_H = 4;
/** How fast the snow builds on a street and how fast it melts off, by its use (USE_*: ordinary,
 *  busy, quiet, alley): traffic packs it and salt melts it on a busy road. */
const FILL_BY_USE = [1, 0.75, 1.1, 1.2], MELT_BY_USE = [1, 1.5, 0.85, 0.7];

export interface SnowState {
  field: RoadSnow;
  /** Each street's depth (half inches, unrounded); the field holds it rounded. */
  depth: Float32Array;
  /** Off the road (half inches, unrounded), and how wet the roads are (0..1). */
  ground: number;
  wet: number;
  /** Bumped each time a number changed; `changed`: the streets that changed then, `globals`: the
   *  ground or the wet did too. */
  version: number;
  changed: number[];
  /** Streets plowed since the last look, to send with it. */
  plowed: number[];
  next: number;
  /** The traffic counted on each street, for its use (systems/roadUse.ts); set up on first use. */
  use?: RoadUse;
}

export const newSnow = (segments: number): SnowState =>
  ({ field: new RoadSnow(segments), depth: new Float32Array(segments), ground: 0, wet: 0, version: 0, changed: [], plowed: [], next: 0 });

/** What a plow leaves (half inches): a thin packed layer. Snow falling on it keeps the packed grip
 *  underneath until it's deeper than PACK_UNDER (half inches) on top. */
export const PLOWED = 1, PACK_UNDER = 4;

/** A plow's pass down street `i` (systems/roadCrew.ts). */
export function plowStreet(w: World, i: number): void {
  const s = w.snow;
  if (s.depth[i] <= PLOWED) return;
  s.depth[i] = PLOWED;
  s.field.seg[i] = PLOWED | PACKED;
  s.plowed.push(i);
}

/** How open street `id` is, against the city's average: 0.6..1.4, the same every time. An open
 *  street fills faster, and a sheltered one melts slower. */
const exposure = (id: number): number => 0.6 + (((id * 2654435761) >>> 0) % 1000) / 1250;

const sky: Sky = { cloud: 0, rain: 0, storm: 0, fog: 0, snow: 0 };

/** Each tick: once a second, the snow builds or melts. */
export function tickRoadSnow(w: World): void {
  const s = w.snow;
  if (w.time < s.next) return;
  s.next = w.time + EVERY;
  const date = dateOf(w.calendarDay, w.gameMinutes);
  skyOf(w.weather.from, w.weather.to, w.weather.t, sky, freezes(date.season));
  const hours = (EVERY * RULES.gameMinutesPerSecond) / 60;
  const cold = coldOf(date.yearT);
  const version = s.version;
  stepSnow(s, w, sky, cold, hours);
  // Streets whose use changed go out with this second's snow (one version, either way).
  const snowed = s.changed.length;
  countUse(w, s);
  if (s.changed.length > snowed && s.version === version) s.version++;
}

/** The snow after `hours` of game time under `sky`, `cold` (0 midsummer..1 midwinter): what's
 *  falling or melting, rounded into the field; the streets whose numbers moved go in `changed`. */
export function stepSnow(s: SnowState, w: Pick<World, 'city'> & Partial<Pick<World, 'map'>>, sky: Sky, cold: number, hours: number): void {
  const f = s.field, segs = w.city.segs;
  const falling = sky.snow > 0.05 ? FALL * sky.snow ** 1.4 * hours / SNOW_STEP_IN : 0;
  const warm = MELT_WARM * (1 - cold) ** 2, rain = MELT_RAIN * sky.rain;
  const meltRoad = falling ? 0 : (MELT_ROAD + warm + rain) * hours / SNOW_STEP_IN;
  const meltGround = falling ? 0 : (MELT_GROUND + warm + rain) * hours / SNOW_STEP_IN;
  s.changed = s.plowed; s.plowed = [];
  roadUse(s, segs, w.map);
  let moved = false;
  for (let i = 0; i < segs.length; i++) {
    const was = s.depth[i];
    // A busy road's traffic packs it down and its salt melts it; a quiet street keeps more.
    const open = exposure(i), use = f.use[i];
    const fill = falling * open * FILL_BY_USE[use];
    const d = Math.min(ROAD_CAP, Math.max(0, was + fill - meltRoad * (0.5 + open / 2) * MELT_BY_USE[use]));
    if (d === was) continue;
    s.depth[i] = d;
    const v = Math.round(d) | (f.seg[i] & PACKED && d > 0 && d <= PLOWED + PACK_UNDER ? PACKED : 0);
    if (v !== f.seg[i]) { f.seg[i] = v; if (!s.changed.includes(i)) s.changed.push(i); }
  }
  s.ground = Math.min(GROUND_CAP, Math.max(0, s.ground + falling * (1 + DRIFT * sky.storm) - meltGround));
  const wetTo = sky.snow > 0.05 ? 0 : sky.rain;
  s.wet = wetTo > s.wet ? Math.min(wetTo, s.wet + hours * 3) : Math.max(wetTo, s.wet - hours / DRY_H);
  const ground = Math.round(s.ground), wet = Math.round(s.wet * 3);
  if (ground !== f.ground || wet !== f.wet) { f.ground = ground; f.wet = wet; moved = true; }
  if (moved || s.changed.length) { s.version++; f.live = f.any; }
}

/** Lays `inches` on every street (up to 6) and three times that off them (the `snow` cheat, and
 *  checks); returns what the streets got. */
export function setSnow(w: World, inches: number): number {
  const s = w.snow, f = s.field;
  const d = Math.min(ROAD_CAP, Math.round(inches / SNOW_STEP_IN));
  s.depth.fill(d); f.seg.fill(d);
  s.ground = Math.min(GROUND_CAP, d * 3); f.ground = Math.round(s.ground);
  s.changed = []; s.plowed = []; s.version += 2; // everyone gets it all
  f.live = f.any;
  return d * SNOW_STEP_IN;
}

/** The surface code under vehicle `v` (kept on it for its driver's caution: ai/driving.ts); a car
 *  standing with no one driving it doesn't need to know. */
export function surfaceUnder(w: World, v: Vehicle, driven: boolean): number {
  const f = w.snow.field;
  const b = v.body;
  return (v.surface = f.live && (driven || b.vx || b.vy) ? f.at(w.map, b.x, b.y) : 0);
}

/** For player `pl`'s snapshot: nothing if they've seen it all, the streets that just changed if
 *  they saw the last version, else everything (on joining, or after missing one). */
export function snowWire(w: World, pl: Player): number[] | undefined {
  const s = w.snow;
  if ((pl.snowSeen ?? 0) === s.version) return undefined;
  const all = pl.snowSeen !== s.version - 1;
  pl.snowSeen = s.version;
  return s.field.wire(all ? undefined : s.changed);
}
