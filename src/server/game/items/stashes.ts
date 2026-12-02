// Stashes: what players keep at their properties (a business or home bought from the city, or a home
// off the housing market), kept with the room's save. You get at yours standing at its door or
// inside it.
import { RULES, type SavedStack } from '../../../shared/packs';
import { roomAt } from '../ai/doors';
import type { Ped, Player } from '../entities';
import type { HousingMarket } from '../housing';
import { homeDoor } from '../housing';
import type { World } from '../world';
import { loadBag, saveBag, type Stack } from './bag';

/** How close (m) to a property's door counts as being at it. */
const AT_DOOR = 6;

export interface StashSpot { key: string; name: string }

export class Stashes {
  private store = new Map<string, Stack[]>();
  housing?: HousingMarket;

  constructor(private w: World, saved: [string, SavedStack[]][] = []) {
    for (const [key, rows] of saved) {
      const bag = loadBag(rows, RULES.stashCapacity);
      if (bag.length) this.store.set(key, bag);
    }
  }

  /** The stash of yours you're at (owned property or bought home), if any. */
  at(pl: Player, p: Ped): StashSpot | null {
    if (p.vehicle || p.dead) return null;
    const w = this.w, { x, y } = p.body;
    const inside = roomAt(w, x, y)?.place.lot;
    for (const id of pl.owned) {
      const pr = w.city.properties[id];
      const door = pr.counter ?? pr;
      if (inside === pr.lot || Math.hypot(pr.x - x, pr.y - y) < AT_DOOR || Math.hypot(door.x - x, door.y - y) < AT_DOOR) {
        return { key: `${pl.ownerKey}|p${id}`, name: pr.name };
      }
    }
    for (const h of this.housing?.owned(pl.ownerKey) ?? []) {
      const door = homeDoor(w, h);
      if (inside === h.lot || Math.hypot(door.x - x, door.y - y) < AT_DOOR) return { key: `${pl.ownerKey}|h${h.id}`, name: `Home, unit ${h.unit}` };
    }
    return null;
  }

  get(key: string): Stack[] {
    let bag = this.store.get(key);
    if (!bag) { bag = []; this.store.set(key, bag); }
    return bag;
  }

  save(): [string, SavedStack[]][] {
    return [...this.store].filter(([, bag]) => bag.length).map(([key, bag]) => [key, saveBag(bag)]);
  }
}
