// What a player loses (docs/INVENTORY.md). Dying: everything found (picked up, looted, taken off a
// body) is left on the body; what was bought stays. A found rig or backpack goes too, unless it's
// still holding bought things. Busted: the guns you found (not a blade), and the contraband, bought or
// not; guns you bought stay yours.
import { gunCarry } from '../../../shared/gearGrid';
import { ITEMS, RULES } from '../../../shared/packs';
import { type Gear, holdsAnything, isBought, isGun, nameOf, removeWhere, type Thing } from './gear';

const isContainer = (t: Thing) => !isGun(t) && !!ITEMS[t.i].container;

/** Takes off what a death leaves behind: found things, then found containers left empty. `guns`
 *  false (RULES.loseWeaponsOnDeath off): found guns stay too. */
export function lostOnDeath(gear: Gear, guns = RULES.loseWeaponsOnDeath): Thing[] {
  const usable = (t: Thing) => !isGun(t) || t.h.ammo + t.h.clip > 0 || gunCarry(t.h.w) === 'melee';
  const found = removeWhere(gear, (t) => !isBought(t) && !isContainer(t) && (guns || !isGun(t)));
  const empty = removeWhere(gear, (t) => isContainer(t) && !isBought(t) && !holdsAnything(t));
  return [...found.filter(usable), ...empty];
}

/** Takes off what the police keep: names of what went. Guns you bought are yours for good (as in
 *  GTA): only ones you picked up go, with the contraband. */
export function lostOnBust(gear: Gear): string[] {
  const gone = removeWhere(gear, (t) => (isGun(t) ? !isBought(t) && gunCarry(t.h.w) !== 'melee' : !!ITEMS[t.i].contraband));
  return [...new Set(gone.map(nameOf))];
}
