// The street's walking budget. Each player brings up to RULES.pedCapPerPlayer people out on foot:
// ambient passers-by and residents stepping out or carrying on their way. Drivers, and those kept
// in the world anyway (staff at their posts, cops on patrol, crews), aren't counted against it, or
// a player on a busy block would see the sidewalks empty while the cars and counters filled up.
// RULES.pedCap still bounds everyone together.
import { RULES } from '../../shared/packs';
import type { World } from './world';

const counted = new WeakMap<World, { time: number; size: number; walkers: number }>();

/** People out walking that the budget covers. Counted again once a tick, or when someone's made or cleared. */
export function walkersOut(w: World): number {
  const last = counted.get(w);
  if (last && last.time === w.time && last.size === w.peds.size) return last.walkers;
  let walkers = 0;
  for (const p of w.peds.values()) if (!p.player && !p.persistent && !p.vehicle && !p.dead && !p.spec.rover) walkers++;
  counted.set(w, { time: w.time, size: w.peds.size, walkers });
  return walkers;
}

/** Whether another walker may come out now. */
export function roomToWalk(w: World): boolean {
  return w.peds.size < RULES.pedCap && walkersOut(w) < Math.min(RULES.pedCap, w.players.size * RULES.pedCapPerPlayer);
}
