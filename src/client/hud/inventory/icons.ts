// Pictures of things in the inventory: each item's or gun's model (packs ITEMS / WEAPONS `model`),
// drawn once in the shape of the cells it takes and kept (render/weaponStage.ts).
import type { GearItem } from '../../../shared/gearView';
import { weaponThumbs } from '../../render/weaponStage';
import { specOf } from './view';

/** Pixels a cell in a picture (drawn sharper than shown). */
const PX = 72;

const made = new Map<string, string>();

/** The picture of each of these things, as an image URL ('' if it has no model). */
export function iconsFor(things: Pick<GearItem, 'id' | 'gun'>[]): (t: Pick<GearItem, 'id' | 'gun'>) => string {
  const byCells = new Map<string, { key: string; parts: NonNullable<ReturnType<typeof specOf>['model']> }[]>();
  for (const t of things) {
    const key = `inv:${t.gun ? 'g' : 'i'}:${t.id}`;
    if (made.has(key)) continue;
    const s = specOf(t);
    if (!s.model?.length) { made.set(key, ''); continue; }
    const c = `${s.cells[0]}x${s.cells[1]}`;
    const list = byCells.get(c) ?? [];
    if (!list.some((x) => x.key === key)) list.push({ key, parts: s.model });
    byCells.set(c, list);
  }
  for (const [c, list] of byCells) {
    const [w, h] = c.split('x').map(Number);
    const urls = weaponThumbs(list, [w * PX, h * PX]);
    for (const { key } of list) made.set(key, urls.get(key) ?? '');
  }
  return (t) => made.get(`inv:${t.gun ? 'g' : 'i'}:${t.id}`) ?? '';
}
