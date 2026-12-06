// Kids crying (server kids/kidMinds.ts, PF.cry): the nearest two heard, each a quiet loop of a child
// crying, and a scream as a kid goes down by a parent's body (PF.grief). All recordings (ASSETS.md
// kid_cry_*, kid_scream_*), mixed under the street (audio/sound.ts cries, scream).
import { EK, PF } from '../../shared/protocol';
import type { Sound } from '../audio/sound';
import type { EntityStore } from '../net/entities';

/** Heard this far off at most (m). */
const HEAR = 45;

export class KidCries {
  private grieving = new Set<number>();

  constructor(private store: EntityStore, private sound: Sound) {}

  /** Every frame, with where you hear from (null: nowhere yet). */
  update(at: { x: number; y: number } | null): void {
    const near: { x: number; y: number; v: number; d: number }[] = [];
    const now = new Set<number>();
    for (const e of this.store.all.values()) {
      if (e.kind !== EK.Ped) continue;
      const f = e.data[6];
      if (f & PF.grief) {
        now.add(e.id);
        if (!this.grieving.has(e.id)) this.sound.scream(e.id, e.x, e.y);
      }
      if (!(f & PF.cry) || !at) continue;
      const d = Math.hypot(e.x - at.x, e.y - at.y);
      if (d < HEAR) near.push({ x: e.x, y: e.y, v: e.id, d });
    }
    this.grieving = now;
    near.sort((a, b) => a.d - b.d);
    this.sound.cries(near.slice(0, 2));
  }
}
