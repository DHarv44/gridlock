// A zoo's stands (docs/ZOO.md slice 4): the owner puts them up in the promenade's slots (Grounds.stalls)
// and pulls them down, from the office (game/zoo/zooBook.ts). What they bring in and cost is
// shared/zoo/stands.ts; their vendors are the crew's (zooCrew.ts). Here: the works, and what they
// collide as (a layer of the world's placed boxes, shared/world/placedBoxes.ts; clients set the same
// from the zoo view).
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import type { Grounds } from '../../../shared/world/grounds';
import { standOf, zooStandBoxes, type ZooStands } from '../../../shared/zoo/stands';
import type { World } from '../world';

/** The slots as saved, fitted to the grounds' (an unknown stand or a slot that's gone, dropped). */
export function startStands(spec: ZooSpec, g: Grounds, saved: ZooStands | undefined): ZooStands {
  return (g.stalls ?? []).map((_, k) => (standOf(spec, saved?.[k]) ? saved![k] : null));
}

/** Puts stand `id` up in `slot`, or ('' ) pulls down what's there: what went wrong, or null.
 *  `pay` takes the price (from the till, then the owner). */
export function standWorks(spec: ZooSpec, stands: ZooStands, slot: number, id: string, pay: (cost: number) => boolean): string | null {
  if (!Number.isInteger(slot) || slot < 0 || slot >= stands.length) return 'No such spot.';
  if (!id) {
    if (!stands[slot]) return 'There\'s nothing there.';
    stands[slot] = null;
    return null;
  }
  const s = standOf(spec, id);
  if (!s) return 'No such stand.';
  if (stands[slot]) return 'Pull down what\'s there first.';
  if (!pay(s.price)) return `A ${s.name.toLowerCase()} is $${s.price.toLocaleString('en-US')}. You haven't got it.`;
  stands[slot] = s.id;
  return null;
}

/** Every zoo's stands into the world's collision. */
export function solidStands(w: World, books: readonly { g: Grounds; spec: ZooSpec; stands: ZooStands }[]): void {
  w.statics.placed.set(books.flatMap((b) => zooStandBoxes(b.g, b.spec, b.stands)), 'zoo');
}
