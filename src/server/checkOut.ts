// Checking out early (Jail Time): a prisoner ends their character for good from the charge sheet
// (client hud/chargeSheet.ts). Kept the way One Life keeps a death (server/fate.ts: any game they try
// to come back into turns them away), and cleared up the way a start over is (server/startOver.ts):
// in this game as they leave (Room.leave), in every other the next time it opens. Nothing's counted
// for it: no death, no stats.
import { UNIVERSE } from '../shared/packs';
import type { Player } from './game/entities';
import { goneFor } from './fate';
import { markStartedOver } from './startOver';

/** `pl` checks out, now; or why not (only a prisoner can, from their cell). */
export function checkOut(pl: Player, now = Date.now()): string | null {
  if (!pl.character || !pl.jailed || pl.gone) return 'Only while you\'re serving time.';
  goneFor(pl.character.id, now);
  markStartedOver(pl.character.id, UNIVERSE.id, now);
  pl.gone = now;
  return null;
}
