// The unique courier roams only after its world unlock. Its relationship is per character.
import { UNIVERSE, pedIndex } from '../../../shared/packs';
import { spawnPed } from '../factory';
import { setTask } from '../ai/tasks';
import { dist } from '../../../shared/math';
import type { Ped, Player } from '../entities';
import type { World } from '../world';
import { isUnit, mutter, unitOf, wake } from './roverMinds';
import { launchAwake } from './rovers';
import { roverSays } from './roverTalk';
import { clearTipped, recordOf } from './roverTrouble';

/** Down this long it's stuck for good, till someone helps; back this soon (s) once it's left the
 *  street; how near (m) and how often (s) it begs. */
const STUCK = 1e6, AWAY = 45, BEG = 12, BEG_GAP = 20;

const begged = new WeakMap<Ped, number>();

/** Called with each player's street position as the population ticks: the unit turns up near them
 *  if it isn't out (and its time's come round), and begs them if they come close. Stuck on its side
 *  for someone who's yet to find it; for whoever already has (helped it up, or hurt it), on its
 *  wheels, about its rounds: it doesn't fall straight back over for them. */
export function keepUnit(w: World, x: number, y: number, pl?: Player): void {
  const story = UNIVERSE.salvageStory;
  if (story && w.salvage?.phase !== 'awake') return;
  const u = unitOf(w);
  const p = u.id !== undefined ? w.peds.get(u.id) : undefined;
  if (p && !p.dead) {
    if (p.down > 0 && dist(x, y, p.body.x, p.body.y) < BEG && w.time - (begged.get(p) ?? -BEG_GAP) > BEG_GAP) {
      begged.set(p, w.time);
      mutter(w, p, w.rng.pick(p.spec.rover!.awake!.lines.stuck));
    }
    return;
  }
  if (u.id !== undefined) {
    u.back = w.time + (p?.dead ? p.spec.rover!.awake!.unit.respawn : AWAY);
    delete u.id;
    return;
  }
  if (w.time < u.back) return;
  const gate = story && w.city.grounds?.find(g => g.kind === 'junkyard')?.gate;
  const home = gate && dist(x, y, gate.x, gate.y) < 100;
  const q = home && story ? spawnPed(w, pedIndex(story.unit), gate.x, gate.y) : launchAwake(w, x, y);
  if (home && q) {
    q.ai!.post = { x: gate.x, y: gate.y, angle: 0, doing: story!.stay };
    setTask(q, 'stand');
  }
  if (!q) return;
  q.npcName = q.spec.rover!.awake!.unit.name;
  wake(q);
  if (!pl?.robots?.unit) q.down = STUCK;
  u.id = q.id;
}

/** A player's heaved a robot on its side back onto its wheels (systems/righting.ts). The unit thanks
 *  them (and their character remembers they helped, if they'd not hurt it first); any other thanks
 *  them in its mood. */
export function helpUp(w: World, pl: Player, p: Ped): void {
  p.down = 0;
  clearTipped(p);
  if (!isUnit(w, p)) { roverSays(w, p, 'helped', pl); return; }
  recordOf(pl).unit ??= 'helped';
  mutter(w, p, w.rng.pick(p.spec.rover!.awake!.lines.helped), pl);
}
