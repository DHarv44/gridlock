import type { Ped } from '../entities';
import { removePed } from '../factory';
import type { World } from '../world';
import { npcObserved } from './streamIn';

/** The old employee no longer occupies the post. Ordinary population cleanup can take the body
 *  after observers leave, while their replacement can already report to work. */
export function vacatePost(w: World, p: Ped): void {
  p.persistent = false;
  if (p.ai) p.ai.post = null;
  if (!npcObserved(w, p.body.x, p.body.y)) removePed(w, p);
}
