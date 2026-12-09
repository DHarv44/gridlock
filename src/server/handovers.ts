// A deleted game's goods for one of its players (server/deleteGame.ts): the refunds for their places,
// the bought things out of its stashes and their own cars. The store stages them when the game is
// deleted, a world claims them as the character joins it (db/types.ts JoinPass), and the world's next
// save records them, in the same transaction as the goods themselves; a world that crashed first takes
// them in again when the character comes back.
import { RULES, type SavedPlaced } from '../shared/packs';
import type { Registration } from './game/vehicleRegistry';
import type { Stashes } from './game/items/stashes';
import { loadGrid } from './game/items/gearSave';
import type { World } from './game/world';

export interface Handover { refund: number; notes: string[]; stashes: [string, SavedPlaced[]][]; vehicles: Registration[] }

/** The goods into this world: the things into the character's safe deposit box, the cars into
 *  storage. */
export function depositHandover(w: World, stashes: Stashes, owner: string, h: Handover): void {
  for (const [key, rows] of h.stashes) {
    const m = /\|(\d+)x(\d+)$/.exec(key);
    stashes.deposit(owner, loadGrid(rows, m ? [Number(m[1]), Number(m[2])] : RULES.stashGrid).at.map((p) => p.t));
  }
  w.registry.adopt(h.vehicles.map((r) => ({ ...r, owner: 'player:' + owner })));
}
