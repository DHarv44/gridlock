// Where the streets fill in round the players (population.ts): parked cars, cars left on the street,
// traffic. Round every player, and for one driving fast round a point down the road ahead of them
// too, so the street ahead is filled before they get there; what they leave behind, out of sight,
// is let go as they go, so there's no more about than round a player standing still. Past that,
// whatever a player can already see down the street is made a little beyond what's sent
// (snapshot.ts sends vehicles out to SIGHT), so nothing appears in plain view (systems/sightLines.ts).
import { RULES } from '../../../shared/packs';
import { dist2 } from '../../../shared/math';
import { groundOf } from '../../../shared/world/levels';
import type { World } from '../world';
import { inSight, SIGHT, seenFrom } from './sightLines';

/** Faster than this (m/s) the world streams in ahead: round a point LEAD seconds down the road, at
 *  most LEAD_MAX (m) out. What's seen is looked for from the way there too, at these seconds (a
 *  view through a gap off to the side opens before they're beside it). */
const FAST = 12, LEAD = 4, LEAD_MAX = 150, LOOKS = [1, 2];
/** What a player can see down the street is made out to LOAD_IN (m: past what's sent, by more than
 *  a fast car covers between two passes) and kept till LET_GO. */
export const LOAD_IN = SIGHT + 25, LET_GO = SIGHT + 55;

export interface Point { x: number; y: number }
interface Eye extends Point { vx: number; vy: number; fast: boolean }

/** One pass's view of the players: where they are and, driving fast, where they're headed. */
export class Watch {
  /** The point ahead of each fast player (by their ped id). */
  readonly ahead = new Map<number, Point>();
  /** Each player on the ground, and how they're moving. */
  private readonly eyes: Eye[] = [];
  /** Points on the way to the point ahead that what's seen is looked for from. */
  private readonly looks: Point[] = [];
  private readonly left = new Map<string, boolean>();

  constructor(private w: World) {
    for (const pl of w.players.values()) {
      const p = w.peds.get(pl.pid);
      if (!p) continue;
      const car = p.vehicle ? w.vehicles.get(p.vehicle) : undefined;
      const b = car?.body ?? p.body, speed = Math.hypot(b.vx, b.vy);
      const at = w.pedPos(p), g = groundOf(at.x, at.y), fast = speed >= FAST;
      this.eyes.push({ x: g.x, y: g.y, vx: b.vx, vy: b.vy, fast });
      if (!fast) continue;
      const k = Math.min(LEAD, LEAD_MAX / speed);
      this.ahead.set(pl.pid, { x: g.x + b.vx * k, y: g.y + b.vy * k });
      for (const s of LOOKS) if (s < k) this.looks.push({ x: g.x + b.vx * s, y: g.y + b.vy * s });
    }
  }

  /** Squared distance (m²) to the nearest player, or point ahead of one. */
  near2(x: number, y: number): number {
    let best = this.w.nearestPlayerDist2(x, y);
    for (const a of this.ahead.values()) best = Math.min(best, dist2(x, y, a.x, a.y));
    return best;
  }

  /** A player sees (x, y) down the street from within `range` (m), or will on their way to the
   *  point ahead (past a cross street, its far end shows for a moment). */
  seen(x: number, y: number, range = LOAD_IN): boolean {
    if (inSight(this.w, x, y, range)) return true;
    for (const a of this.ahead.values()) if (seenFrom(this.w, a, x, y, range)) return true;
    for (const a of this.looks) if (seenFrom(this.w, a, x, y, range)) return true;
    return false;
  }

  /** Something at (x, y) may be made now: within `r` (m) of a player or the point ahead of one, or
   *  out to LOAD_IN where a player sees it down the street. */
  wants(x: number, y: number, r: number): boolean {
    return this.near2(x, y) <= r * r || this.seen(x, y);
  }

  /** Left behind by a fast player and out of everyone's sight: let go, though they're not out of
   *  the despawn ring yet. Not within the near ring of anyone, the despawn ring of anyone it isn't
   *  behind, or the spawn ring round a point ahead. */
  behind(x: number, y: number): boolean {
    if (!this.ahead.size) return false;
    const key = `${x},${y}`, known = this.left.get(key);
    if (known !== undefined) return known;
    const near = RULES.spawnRadius[0] ** 2, far = RULES.despawnRadius ** 2;
    let past = false, held = false;
    for (const e of this.eyes) {
      const d = dist2(x, y, e.x, e.y);
      if (d <= near) { held = true; break; }
      if (e.fast && (x - e.x) * e.vx + (y - e.y) * e.vy < 0) past = true;
      else if (d <= far) { held = true; break; }
    }
    if (!held) for (const a of this.ahead.values()) if (dist2(x, y, a.x, a.y) <= RULES.spawnRadius[1] ** 2) { held = true; break; }
    const out = past && !held && !inSight(this.w, x, y);
    this.left.set(key, out);
    return out;
  }
}
