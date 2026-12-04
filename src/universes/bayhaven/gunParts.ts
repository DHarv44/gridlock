// Bayhaven's weapon parts (packs/partTypes.ts): sights, suppressors, barrels, grips, magazines,
// stocks, lasers and finishes, sold at the gun shops' counters and now and then found. Every one
// costs something for what it gives. Each part lists the guns it fits; gunSlots() turns that into
// each gun's own slot list for weapons.ts. Their looks: gunPartModels.ts.
import type { GunSlot, ItemSpec, PartMods, PartSlot, WeaponSpec } from '../../shared/packs/types';
import { PART_MODELS } from './gunPartModels';

const RIFLES = ['carbine', 'rifle'];
const SMGS = ['smg', 'tac_smg'];
const SIDEARMS = ['pistol', 'revolver'];
const SHOTGUNS = ['shotgun', 'auto_shotgun'];
const EVERY_GUN = [...SIDEARMS, ...SMGS, 'shotgun', 'sawnoff', 'auto_shotgun', ...RIFLES, 'sniper', 'lmg'];

interface Def { id: string; name: string; slot: PartSlot; mods: PartMods; price: number; for: string[]; cells?: [number, number]; tint?: string;
  found?: ItemSpec['found']; contraband?: true }

const DEFS: Def[] = [
  // Sights: a steadier aim and a longer look, a slower gun to handle.
  { id: 'red_dot', name: 'Red-dot sight', slot: 'optic', mods: { spread: 0.85, rate: 0.97, zoom: 0.55 }, price: 350, for: ['pistol', ...SMGS, ...SHOTGUNS, ...RIFLES, 'lmg'], found: { trunk: 0.4 } },
  { id: 'scope_4x', name: '4× scope', slot: 'optic', mods: { spread: 0.7, range: 1.15, rate: 0.88, zoom: 0.42 }, price: 900, cells: [2, 1], for: ['revolver', 'tac_smg', ...RIFLES, 'sniper', 'lmg'] },
  { id: 'scope_8x', name: '8× scope', slot: 'optic', mods: { spread: 0.6, range: 1.3, rate: 0.8, zoom: 0.3 }, price: 1800, cells: [3, 1], for: ['sniper', 'rifle'] },
  // At the muzzle: a suppressor's quiet costs reach and punch; a compensator's steadiness is loud.
  { id: 'suppressor', name: 'Suppressor', slot: 'muzzle', mods: { noise: 0.3, range: 0.85, damage: 0.92 }, price: 1200, cells: [2, 1], for: ['pistol', ...SMGS, ...RIFLES, 'sniper'], contraband: true, found: { safe: 0.3 } },
  { id: 'compensator', name: 'Compensator', slot: 'muzzle', mods: { spread: 0.82, noise: 1.25 }, price: 450, for: ['pistol', ...SMGS, ...RIFLES, 'lmg'] },
  { id: 'choke', name: 'Shotgun choke', slot: 'muzzle', mods: { spread: 0.65, range: 1.2, damage: 0.9 }, price: 300, for: SHOTGUNS },
  // Barrels: longer reaches further and handles slower; heavier hits harder and wanders more.
  { id: 'long_barrel', name: 'Long barrel', slot: 'barrel', mods: { range: 1.25, spread: 0.88, rate: 0.92 }, price: 700, cells: [2, 1], for: ['revolver', 'shotgun', ...RIFLES] },
  { id: 'heavy_barrel', name: 'Heavy barrel', slot: 'barrel', mods: { damage: 1.12, spread: 1.08, reload: 1.1 }, price: 850, cells: [2, 1], for: [...RIFLES, 'sniper', 'lmg'] },
  // Under the barrel.
  { id: 'foregrip', name: 'Vertical foregrip', slot: 'underbarrel', mods: { spread: 0.85, reload: 1.08 }, price: 250, for: ['tac_smg', 'auto_shotgun', ...RIFLES, 'lmg'], found: { trunk: 0.3 } },
  { id: 'bipod', name: 'Bipod', slot: 'underbarrel', mods: { spread: 0.7, rate: 0.9, reload: 1.15 }, price: 400, cells: [2, 1], for: [...RIFLES, 'sniper', 'lmg'] },
  // Magazines: more rounds take longer to change.
  { id: 'ext_mag', name: 'Extended magazine', slot: 'magazine', mods: { clip: 1.5, reload: 1.2 }, price: 300, for: ['pistol', ...SMGS, ...RIFLES, 'sniper'], found: { body: 0.3, trunk: 0.3 } },
  { id: 'drum_mag', name: 'Drum magazine', slot: 'magazine', mods: { clip: 2.5, reload: 1.6, rate: 0.95 }, price: 800, cells: [2, 2], for: [...SMGS, 'auto_shotgun', ...RIFLES] },
  { id: 'quick_mag', name: 'Speed magazine', slot: 'magazine', mods: { reload: 0.65, clip: 0.8 }, price: 350, for: ['pistol', ...SMGS, ...RIFLES, 'sniper'] },
  // Stocks: padded is steadier and slower; folding is quicker and wilder.
  { id: 'padded_stock', name: 'Padded stock', slot: 'stock', mods: { spread: 0.85, reload: 1.1 }, price: 300, cells: [2, 1], for: ['tac_smg', ...SHOTGUNS, ...RIFLES, 'sniper'] },
  { id: 'folding_stock', name: 'Folding stock', slot: 'stock', mods: { spread: 1.15, reload: 0.85 }, price: 250, cells: [2, 1], for: [...SMGS, 'shotgun', ...RIFLES] },
  { id: 'rubber_grip', name: 'Rubber grip', slot: 'grip', mods: { spread: 0.9, rate: 0.96 }, price: 120, for: [...SIDEARMS, ...SMGS, 'sawnoff', ...RIFLES], found: { trunk: 0.3, street: 0.2 } },
  // A laser puts shots where it points, and shows everyone where you are.
  { id: 'laser', name: 'Laser sight', slot: 'laser', mods: { spread: 0.85, noise: 1.15 }, price: 500, for: [...SIDEARMS, ...SMGS, 'shotgun', ...RIFLES] },
  // Finishes change the look only.
  { id: 'finish_gold', name: 'Gold finish', slot: 'skin', mods: {}, price: 2500, tint: '#c9a43a', for: EVERY_GUN },
  { id: 'finish_desert', name: 'Desert finish', slot: 'skin', mods: {}, price: 400, tint: '#a8916a', for: EVERY_GUN },
];

/** The parts as items, for items.ts. */
export const GUN_PARTS: ItemSpec[] = DEFS.map((d) => ({
  id: d.id, name: d.name, weight: 0.3, cells: d.cells, model: PART_MODELS[d.id], sold: ['verb:gunshop'], price: d.price,
  value: Math.round(d.price * 0.3), ...(d.found ? { found: d.found } : {}), ...(d.contraband ? { contraband: true } : {}),
  part: { slot: d.slot, mods: d.mods, model: PART_MODELS[d.id], ...(d.tint ? { tint: d.tint } : {}) },
}));

/** A gun's slots and the parts that fit each (none: it takes no parts). */
export function gunSlots(gun: string): WeaponSpec['parts'] {
  const out: Partial<Record<PartSlot, GunSlot>> = {};
  for (const d of DEFS) if (d.for.includes(gun)) (out[d.slot] ??= { fits: [] }).fits.push(d.id);
  return Object.keys(out).length ? out : undefined;
}
