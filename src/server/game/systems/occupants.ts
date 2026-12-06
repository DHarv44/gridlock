// Who sits in each vehicle a player can see, so their client draws them in their seats (client
// render/seated.ts): drivers and passengers, players and everyone else, in closed cars, buses and
// cabs as well as open ones. People on a saddle (a bike, a horse) are sent as peds of their own
// (systems/snapshot.ts) and left out here. Sent only when it changes (who's in, or the vehicle coming
// back into view) and on every full snapshot: it changes far less often than where the car is.
import type { Player, Vehicle } from '../entities';
import type { World } from '../world';

/** [vehicle, then for each seat up to the last one taken: ped, archetype, resident (0: none)], ped 0
 *  for an empty seat. Just [vehicle] once it's empty. */
export function occupantRow(w: World, v: Vehicle): number[] {
  const row = [v.id];
  const saddles = v.spec.saddles?.length ?? 0;
  let last = 0;
  v.seats.forEach((pid, seat) => {
    const p = pid && seat >= saddles ? w.peds.get(pid) : undefined;
    row.push(p ? p.id : 0, p ? p.arch : 0, p?.resident?.id ?? 0);
    if (p) last = row.length;
  });
  row.length = Math.max(1, last);
  return row;
}

/** The rows that have changed since this player was last sent them (all on a full snapshot); the
 *  vehicles not in `rows` are forgotten, so they're sent again when they come back into view. */
export function occupantDelta(pl: Player, rows: number[][], full: boolean): number[][] {
  const before = pl.sentOcc ?? new Map<number, string>();
  const next = new Map<number, string>();
  const out: number[][] = [];
  for (const r of rows) {
    const key = r.join(',');
    next.set(r[0], key);
    // A vehicle first seen empty needs nothing sent: the client starts it empty.
    const was = before.get(r[0]);
    if (full ? r.length > 1 || was !== key : was !== key && (was !== undefined || r.length > 1)) out.push(r);
  }
  pl.sentOcc = next;
  return out;
}
