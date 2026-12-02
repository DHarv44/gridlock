// Where items come from and where they lie: what turns up on a body, in a trunk, a safe or the
// street (packs ITEMS `found`, RULES.loot), and items dropped on the ground as pickups.
import { ITEMS, RULES } from '../../../shared/packs';
import type { LootSource } from '../../../shared/packs/types';
import { PK } from '../../../shared/protocol';
import type { Rng } from '../../../shared/rng';
import type { World } from '../world';
import type { Stack } from './bag';

/** What turns up at a source: maybe nothing, else one to RULES.loot's most items, by their weights. */
export function roll(rng: Rng, source: LootSource): Stack[] {
  const [chance, most] = RULES.loot[source];
  const table = ITEMS.flatMap((it, i) => (it.found?.[source] ? [{ i, w: it.found[source]! }] : []));
  if (!table.length || rng.next() >= chance) return [];
  const total = table.reduce((s, e) => s + e.w, 0);
  const out: Stack[] = [];
  const count = 1 + Math.floor(rng.next() * most);
  for (let k = 0; k < count; k++) {
    let r = rng.next() * total;
    const pick = table.find((e) => (r -= e.w) < 0) ?? table[table.length - 1];
    const had = out.find((s) => s.i === pick.i);
    if (had) had.n++; else out.push({ i: pick.i, n: 1 });
  }
  return out;
}

/** Items left on the ground, one pickup a row, a little apart. */
export function drop(w: World, x: number, y: number, stacks: readonly Stack[], life = RULES.itemPickupLife): number[] {
  const ids: number[] = [];
  stacks.forEach((s, k) => {
    const a = k * 2.4, r = k ? 0.5 + 0.15 * k : 0;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (w.map.isWater(px, py)) return;
    const id = w.id();
    w.pickups.set(id, { id, kind: 'pickup', type: PK.item, x: px, y: py, value: s.n, weapon: s.i, life, ...(s.vin ? { vin: s.vin } : {}) });
    ids.push(id);
  });
  return ids;
}
