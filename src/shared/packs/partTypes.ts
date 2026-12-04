// Weapon parts (docs/PLAN.md section O, "Weapon components"): an item that fits one of a gun's
// slots and changes its numbers, always at some cost. The pack says which slots each gun has and
// which parts fit each; the engine (shared/weaponParts.ts) works out the gun with them fitted.
import type { WeaponPart } from './types';

/** The places on a gun a part goes. */
export const PART_SLOTS = ['optic', 'muzzle', 'barrel', 'underbarrel', 'magazine', 'stock', 'grip', 'laser', 'skin'] as const;
export type PartSlot = (typeof PART_SLOTS)[number];

/** What a part does to the gun: multipliers on its numbers (1, or left out, is no change). `clip`
 *  scales the magazine; `noise` how far the shot is heard and noticed (a suppressor's well under 1);
 *  `zoom` is the aim zoom with it fitted (render/camera.ts: lower sees further). */
export interface PartMods {
  damage?: number; range?: number; spread?: number; rate?: number; reload?: number; clip?: number; noise?: number; zoom?: number;
}

/** An item that's a weapon part: the slot it goes in, what it does, and how it looks on the gun
 *  (`model`, in the gun's own space with the slot's spot as its origin: x toward the muzzle, y up).
 *  `tint`: a skin's colour over the whole gun. */
export interface PartSpec { slot: PartSlot; mods: PartMods; model?: WeaponPart[]; tint?: string }

/** A gun's slot: the part ids that fit it, and where on the model it is ([x, y], metres; left out,
 *  it's worked out from the model's shape: the muzzle at its tip, an optic on top and so on). */
export interface GunSlot { fits: string[]; at?: [number, number] }
