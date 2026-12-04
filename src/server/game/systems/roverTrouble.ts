// Trouble with the sidewalk robots (PedArchetype.rover): what happens when a player robs one, knocks
// one over or wrecks one, and the character's record of it (Player.robots, saved with them: the
// awake robots go by it). Robbed (its lid broken: systems/rovers.ts counts the blows), what it was
// carrying falls out to be picked up; it shouts, reports you to the police whether anyone saw or
// not, and the firm texts you. Knocked over, it lies there till it rights itself, then complains.
import { ITEMS, itemIndex } from '../../../shared/packs';
import type { RobotRecord } from '../../../shared/packs/characters';
import { PK } from '../../../shared/protocol';
import type { Ped, Player } from '../entities';
import { textTo } from '../missions/cell';
import type { World } from '../world';
import { isUnit } from './roverMinds';
import { roverSays } from './roverTalk';
import { addHeat } from './wanted';

/** How long a knock counts as the last hitter's doing (s); how long the dropped order lies (s). */
const KNOCK = 4, LIFE = 240;

/** A player's record with the robots, started if they've none. */
export const recordOf = (pl: Player): RobotRecord => (pl.robots ??= { wrecked: 0, robbed: 0, tipped: 0 });
const record = recordOf;

/** The awake unit hit by a player who'd not yet made their choice about it: they hurt it. */
export function unitHurt(w: World, p: Ped, by: Ped): void {
  if (by.player && isUnit(w, p)) recordOf(by.player).unit ??= 'hurt';
}

/** Its lid's been broken open by `by`: out falls `cargo` (an item id), and it raises the alarm. */
export function robbed(w: World, p: Ped, by: Ped, cargo: string): void {
  const item = itemIndex(cargo);
  if (item >= 0 && !w.map.isWater(p.body.x, p.body.y)) {
    const id = w.id();
    w.pickups.set(id, { id, kind: 'pickup', type: PK.item, x: p.body.x + w.rng.range(-0.4, 0.4), y: p.body.y + w.rng.range(-0.4, 0.4), value: 1, weapon: item, life: LIFE });
  }
  roverSays(w, p, 'robbed');
  const pl = by.player;
  if (!pl) return;
  const robot = p.spec.rover!;
  addHeat(pl, robot.report);
  const what = (ITEMS[item]?.name ?? cargo).toLowerCase();
  textTo(pl, robot.persona.sender, w.rng.pick(robot.persona.texts).replace('{item}', what));
  record(pl).robbed++;
}

const tipped = new WeakMap<Ped, number>();

/** Each population tick, for every robot: knocked over, it remembers who did it; back up, it complains. */
export function watchTipped(w: World, p: Ped): void {
  if (p.down > 0) {
    if (!tipped.has(p)) {
      const by = w.time - p.lastHitT < KNOCK ? w.peds.get(p.lastHitBy) : undefined;
      tipped.set(p, by?.player ? by.id : 0);
    }
    return;
  }
  const by = tipped.get(p);
  if (by === undefined) return;
  tipped.delete(p);
  roverSays(w, p, 'righted');
  const pl = by ? w.peds.get(by)?.player : undefined;
  if (pl) record(pl).tipped++;
}

/** Helped back up: no complaint about who knocked it over. */
export const clearTipped = (p: Ped): void => { tipped.delete(p); };

/** Wrecked: it goes on its wrecker's kill count. */
export function roverWrecked(v: Ped, killer: Ped | null): void {
  const pl = killer && killer !== v ? killer.player : undefined;
  if (pl) record(pl).wrecked++;
}
