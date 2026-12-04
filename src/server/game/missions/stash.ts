// A stash (MissionSpec.target.sitter): the package is up in a rival's flat, one of theirs sitting on
// it and a lookout in the lobby (missions/watch.ts), the floor's neighbours out by their doors. The
// way in matters as it does for a hit upstairs: seen coming, the lookout radios up and the sitter
// grabs the package and runs for the street with it. Drop him and it's where he fell; lose him and
// it's gone. Unseen (over the roof, by the fire escape), it's there for the taking. The neighbours
// are ordinary folk: trouble and they run, and anything they see they report (systems/wanted.ts).
import { PEDS } from '../../../shared/packs';
import { setTask } from '../ai/tasks';
import type { MissionState, Player } from '../entities';
import { spawnPed } from '../factory';
import type { World } from '../world';
import { spawnMark } from './helpers';
import { clearNear, type Indoors } from './indoors';
import { postWatch, watchTick } from './watch';

/** Posts the sitter by the package, a lookout in the lobby if the job has one, and `neighbours` of
 *  the floor's residents out at their doors. */
export function postStash(w: World, st: MissionState, ind: Indoors, lookout: boolean, neighbours: number): void {
  const at = clearNear(w, ind, ind.spot.x, ind.spot.y, 2.5) ?? ind.spot;
  const sitter = spawnMark(w, st, st.rival, at, 1.2);
  sitter.ai!.post = { ...sitter.ai!.post!, doing: 'Minding something' };
  st.focus = sitter.id;
  postWatch(w, st, ind, sitter, 0, lookout);
  st.watch!.stash = 'there';
  const fl = ind.building.floors[ind.floor - 1], civ = PEDS.flatMap((p, i) => (p.behaviour === 'civilian' ? [i] : []));
  const doors = [...(fl?.doors ?? [])].sort(() => w.rng.next() - 0.5);
  for (const d of doors.slice(0, neighbours)) {
    const s = clearNear(w, ind, d.x, d.y, 1.2);
    if (!s || !civ.length) continue;
    const n = spawnPed(w, civ[Math.floor(w.rng.next() * civ.length)], s.x, s.y, s.angle);
    n.ai!.post = { x: s.x, y: s.y, angle: s.angle, doing: 'At their door' };
    setTask(n, 'stand');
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
