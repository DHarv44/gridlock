// A stash (MissionSpec.target.sitter): the package is up in a rival's apartment, one of theirs sitting on
// it and a lookout in the lobby (missions/watch.ts), the floor's neighbors out by their doors. The
// way in matters as it does for a hit upstairs: seen coming, the lookout radios up and the sitter
// grabs the package and runs for the street with it. Drop him and it's where he fell; lose him and
// it's gone. Unseen (over the roof, by the fire escape), it's there for the taking. The neighbors
// are the building's tenants (missions/crew.ts): trouble and they run, and anything they see they
// report (systems/wanted.ts).
import type { MissionState, Player } from '../entities';
import type { World } from '../world';
import { castNeighbour, castTarget } from './crew';
import { clearNear, type Indoors } from './indoors';
import { postWatch, watchTick } from './watch';

/** Posts the sitter by the package, a lookout in the lobby if the job has one, and `neighbours` of
 *  the floor's residents out at their doors. */
export function postStash(w: World, st: MissionState, ind: Indoors, lookout: boolean, neighbours: number): void {
  const at = clearNear(w, ind, ind.spot.x, ind.spot.y, 2.5) ?? ind.spot;
  const sitter = castTarget(w, st, ind, at, 1.2);
  sitter.ai!.post = { ...sitter.ai!.post!, doing: 'Minding something' };
  st.focus = sitter.id;
  postWatch(w, st, ind, sitter, 0, lookout);
  st.watch!.stash = 'there';
  const fl = ind.building.floors[ind.floor - 1];
  const doors = [...(fl?.doors ?? [])].sort(() => w.rng.next() - 0.5);
  for (const d of doors.slice(0, neighbours)) {
    const s = clearNear(w, ind, d.x, d.y, 1.2);
    const n = s && castNeighbour(w, st, ind, s);
    if (n) n.ai!.post = { ...n.ai!.post!, doing: 'At their door' };
  }
}

/** Each tick of a stash job before the pickup: the watch, and where the package is. 'fail': the
 *  sitter got away with it. */
export function stashTick(w: World, pl: Player, st: MissionState): 'fail' | null {
  const wt = st.watch;
  if (!wt?.stash) return null;
  if (watchTick(w, pl, st) === 'fail') return 'fail';
  if (!wt.alarm || wt.stash === 'dropped') return null;
  // Up in arms: the sitter grabs it, and where he goes, it goes; down, it's where he fell. Down
  // before he could grab it, it's still where it was.
  const m = w.peds.get(st.focus);
  if (m && !m.dead) { wt.stash = 'held'; st.point = { x: m.body.x, y: m.body.y }; }
  else if (wt.stash === 'held') wt.stash = 'dropped';
  return null;
}
