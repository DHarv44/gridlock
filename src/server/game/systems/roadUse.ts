// How much use each street gets (shared/sim/snow.ts USE_*), which decides how hard the weather hits
// it: how deep the snow lies, how slippery the wet and the snow are, and so the handbrake too. A
// street starts at its class (a main road or avenue busy, a back alley an alley, a residential
// street or a dirt trail quiet), then the traffic that actually drives it decides: counted wherever
// a player is (traffic runs only around players), against how long it's been watched. A street no
// one's watched for long keeps its class. Server only: the uses go to everyone with the snow
// (snapshot `sn`).
import { ZONES } from '../../../shared/packs';
import { USE_ALLEY, USE_BUSY, USE_ORDINARY, USE_QUIET } from '../../../shared/sim/snow';
import type { CityMap } from '../../../shared/world/city';
import type { Segment } from '../../../shared/world/cityTypes';
import type { World } from '../world';
import type { SnowState } from './roadSnow';

/** Watched this long (seconds, fading) and a street's own traffic counts in full. */
const WATCHED = 120;
/** The counts fade, half gone in half an hour (counted once a second). */
const FADE = Math.exp(-Math.LN2 / 1800);
/** Traffic is seen this far around a player (m). */
const SEEN = 150;
/** A vehicle counts while it's going at least this fast (m/s). */
const MOVING = 2;
/** A street's score to start with (busy 2, ordinary 1, quiet 0.4), and the score it takes to be
 *  busy or to stay ordinary; scores this near a line don't flip it back and forth. */
const PRIOR = [1, 2, 0.4, 0.2], BUSY = 1.5, ORDINARY = 0.6, SLACK = 0.1;

export interface RoadUse {
  /** Each street's vehicles seen on it (vehicle-seconds) and how long it's been watched (s), fading. */
  cars: Float32Array;
  watched: Float32Array;
  /** Each street's class (its use before any traffic's been seen). */
  cls: Uint8Array;
}

/** A street's use by its class alone: `map`, when given, tells a residential street (a zone of
 *  houses) from an ordinary one. */
export function classUse(s: Segment, map?: CityMap): number {
  if (s.alley) return USE_ALLEY;
  if (s.lanes > 1) return USE_BUSY;
  if (s.trail) return USE_QUIET;
  if (map && ZONES[map.zoneAt((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2)]?.layout === 'houses') return USE_QUIET;
  return USE_ORDINARY;
}

/** The snow state's street uses, set from their classes the first time. */
export function roadUse(s: SnowState, segs: Segment[], map?: CityMap): RoadUse {
  if (s.use) return s.use;
  const cls = new Uint8Array(segs.length);
  for (let i = 0; i < segs.length; i++) s.field.use[i] = cls[i] = classUse(segs[i], map);
  s.version += 2; // everyone gets them all
  return (s.use = { cars: new Float32Array(segs.length), watched: new Float32Array(segs.length), cls });
}

const lengthOf = (s: Segment) => Math.max(10, Math.abs(s.x1 - s.x0) + Math.abs(s.y1 - s.y0));

/** Once a second: the traffic on the streets around players counted, and the streets whose use
 *  changed put in `s.changed` (they go out with the snow). */
export function countUse(w: World, s: SnowState): void {
  const segs = w.city.segs, u = roadUse(s, segs, w.map);
  for (let i = 0; i < segs.length; i++) { u.cars[i] *= FADE; u.watched[i] *= FADE; }
  const eyes = [...w.players.values()].map((pl) => w.peds.get(pl.pid)).filter((p) => !!p).map((p) => w.pedPos(p!));
  if (!eyes.length) return;
  for (let i = 0; i < segs.length; i++) {
    const g = segs[i], mx = (g.x0 + g.x1) / 2, my = (g.y0 + g.y1) / 2, r = SEEN + lengthOf(g) / 2;
    if (eyes.some((e) => Math.abs(e.x - mx) < r && Math.abs(e.y - my) < r)) u.watched[i] += 1;
  }
  for (const v of w.vehicles.values()) {
    const b = v.body;
    if (v.spec.movement !== 'wheels' || !v.seats[0] || b.vx * b.vx + b.vy * b.vy < MOVING * MOVING || !w.map.onRoad(b.x, b.y)) continue;
    u.cars[w.map.nearestSegment(b.x, b.y).seg.id] += 1;
  }
  classify(s, segs, u);
}

/** Each street's use from its class and its traffic (per meter, against the city's average of the
 *  streets watched long enough). */
function classify(s: SnowState, segs: Segment[], u: RoadUse): void {
  let sum = 0, n = 0;
  for (let i = 0; i < segs.length; i++) {
    if (u.watched[i] < WATCHED || segs[i].alley) continue;
    sum += u.cars[i] / (u.watched[i] * lengthOf(segs[i])); n++;
  }
  const mean = n ? sum / n : 0, f = s.field;
  for (let i = 0; i < segs.length; i++) {
    const g = segs[i], cls = u.cls[i];
    if (cls === USE_ALLEY) continue;
    const seen = mean > 0 ? Math.min(1, u.watched[i] / WATCHED) : 0;
    const traffic = mean > 0 ? u.cars[i] / (Math.max(1, u.watched[i]) * lengthOf(g)) / mean : 0;
    const score = PRIOR[cls] * (1 - 0.6 * seen) + traffic * 0.6 * seen;
    const was = f.use[i];
    const next = score >= BUSY + (was === USE_BUSY ? -SLACK : SLACK) ? USE_BUSY
      : score >= ORDINARY + (was === USE_QUIET ? SLACK : -SLACK) ? USE_ORDINARY : USE_QUIET;
    if (next !== was) { f.use[i] = next; s.changed.push(i); }
  }
}
