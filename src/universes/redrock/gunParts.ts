// Redrock's weapon parts (packs/partTypes.ts): what a frontier gunsmith could fit in the 1880s. A
// brass telescopic sight for a rifle, a longer octagon barrel, ivory grips, a nickel finish. No
// suppressors, lasers or box magazines. Models in metres around the slot's spot (x toward the
// muzzle, y up, z right); each is also the part's picture in the inventory.
import type { GunSlot, ItemSpec, PartMods, PartSlot, WeaponPart, WeaponSpec } from '../../shared/packs/types';

const tube = (x: [number, number], r: number, y: number, mat: WeaponPart['mat']): WeaponPart => ({ shape: 'cyl', x, y: [y - r, y + r], z: [-r, r], mat });
const box = (x: [number, number], y: [number, number], hw: number, mat: WeaponPart['mat']): WeaponPart => ({ shape: 'box', x, y, z: [-hw, hw], mat });

interface Def { id: string; name: string; slot: PartSlot; mods: PartMods; price: number; for: string[]; model: WeaponPart[]; cells?: [number, number]; tint?: string }

const DEFS: Def[] = [
  { id: 'rifle_scope', name: 'Telescopic sight', slot: 'optic', mods: { spread: 0.7, range: 1.2, rate: 0.85, zoom: 0.4 }, price: 12, cells: [3, 1],
    for: ['lever_rifle', 'long_rifle'],
    model: [tube([-0.2, 0.2], 0.012, 0.04, 'brass'), tube([0.19, 0.24], 0.018, 0.04, 'brass'), box([-0.12, -0.1], [0, 0.03], 0.006, 'brass'), box([0.1, 0.12], [0, 0.03], 0.006, 'brass')] },
  { id: 'octagon_barrel', name: 'Long octagon barrel', slot: 'barrel', mods: { range: 1.2, spread: 0.9, rate: 0.92 }, price: 6, cells: [2, 1],
    for: ['revolver', 'lever_rifle'], model: [box([0, 0.14], [-0.011, 0.011], 0.011, 'steel')] },
  { id: 'ivory_grips', name: 'Ivory grips', slot: 'grip', mods: { spread: 0.95, rate: 0.97 }, price: 5, for: ['revolver', 'derringer'],
    model: [box([-0.025, 0.02], [-0.1, 0], 0.019, '#e8e0c8')] },
  { id: 'nickel_finish', name: 'Nickel finish', slot: 'skin', mods: {}, price: 4, tint: '#c9cdd0', for: ['derringer', 'revolver', 'shotgun', 'lever_rifle', 'long_rifle'],
    model: [box([-0.04, 0.04], [-0.03, 0.03], 0.005, '#c9cdd0')] },
];

/** The parts as items: Redrock's whole item list for now. */
export const GUN_PARTS: ItemSpec[] = DEFS.map((d) => ({
  id: d.id, name: d.name, weight: 0.3, cells: d.cells, model: d.model, sold: ['verb:gunshop'], price: d.price, value: Math.max(1, Math.round(d.price * 0.3)),
  part: { slot: d.slot, mods: d.mods, model: d.model, ...(d.tint ? { tint: d.tint } : {}) },
}));

/** A gun's slots and the parts that fit each (none: it takes no parts). */
export function gunSlots(gun: string): WeaponSpec['parts'] {
  const out: Partial<Record<PartSlot, GunSlot>> = {};
  for (const d of DEFS) if (d.for.includes(gun)) (out[d.slot] ??= { fits: [] }).fits.push(d.id);
  return Object.keys(out).length ? out : undefined;
}
