// Stashes: what players keep at their properties (a business or home bought from the city, or a home
// off the housing market), a grid each (RULES.stashGrid), kept with the room's save. You get at yours
// standing at its door or inside it.
import { RULES, type SavedPlaced } from '../../../shared/packs';
import { roomAt } from '../ai/doors';
import type { Ped, Player } from '../entities';
import type { HousingMarket } from '../housing';
import { homeDoor } from '../housing';
import type { World } from '../world';
import { type Grid, newGrid } from './gear';
import { loadGrid, saveGrid } from './gearSave';

/** How close (m) to a property's door counts as being at it. */
const AT_DOOR = 6;

export interface StashSpot { key: string; name: string }

export class Stashes {
  private store = new Map<string, Grid>();
  housing?: HousingMarket;

  constructor(private w: World, saved: [string, SavedPlaced[]][] = []) {
    for (const [key, rows] of Array.isArray(saved) ? saved : []) {
      const grid = loadGrid(rows, RULES.stashGrid);
      if (grid.at.length) this.store.set(String(key), grid);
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

  get(key: string): Grid {
    let g = this.store.get(key);
    if (!g) { g = newGrid(RULES.stashGrid); this.store.set(key, g); }
    return g;
  }

  save(): [string, SavedPlaced[]][] {
    return [...this.store].filter(([, g]) => g.at.length).map(([key, g]) => [key, saveGrid(g)]);
  }
}
