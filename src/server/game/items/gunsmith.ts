// Working on guns (docs/PLAN.md section O; the screen is hud/gunsmith.ts): a part out of your things
// onto one of a gun's slots (what was in it comes off into your things), or off again. Only at a
// workbench: a gun shop's, or at a place of yours (where your stash is), never out in the street.
// A part on a gun is owned as the gun is: one you bought can't go on a gun you only picked up.
import { ITEMS, PART_SLOTS, WEAPONS } from '../../../shared/packs';
import { gunStats, slotFor, withPart, withoutSlot } from '../../../shared/weaponParts';
import type { HeldWeapon, Ped } from '../entities';
import type { World } from '../world';
import { carried, find, type Gear, type Grid, isGun, stowItem, takeOff } from './gear';

/** How close (m) to a gun shop's workbench counts as at it. */
const AT_BENCH = 2.2;

/** Whether `p` is on foot at a gun shop's workbench. */
export function atShopBench(w: World, p: Ped): boolean {
  if (p.vehicle || p.dead) return false;
  const { x, y } = p.body;
  return w.city.services.some((s) => s.bench && Math.hypot(s.bench.x - x, s.bench.y - y) < AT_BENCH);
}

const lower = (i: number) => ITEMS[i].name.toLowerCase();

/** A part into your things (the stash you're at if they're full); whether it went. */
function stowPart(gear: Gear, stash: Grid | null, i: number, bought: boolean): boolean {
  return stowItem(carried(gear), i, 1, { bought }) > 0 || (!!stash && stowItem([stash], i, 1, { bought }) > 0);
}

/** The gun's parts now; a magazine that's shrunk hands its extra rounds back to the spare ammo. */
function setParts(h: HeldWeapon, parts: number[]): void {
  if (parts.length) h.parts = parts; else delete h.parts;
  const max = gunStats(h.w, parts).clip;
  if (h.clip > max) { h.ammo += h.clip - max; h.clip = max; }
}

/** Fits part `partU` to gun `gunU` (either may be in the stash you're at). An error, or null. */
export function fitPart(gear: Gear, stash: Grid | null, gunU: number, partU: number): string | null {
  const extra = stash ?? undefined;
  const g = find(gear, gunU, extra), pt = find(gear, partU, extra);
  if (!g || !isGun(g.t) || !pt || isGun(pt.t)) return null;
  const h = g.t.h, i = pt.t.i, name = WEAPONS[h.w].name;
  if (!slotFor(h.w, i)) return `The ${lower(i)} doesn't fit the ${name}.`;
  if (pt.t.bought && !h.bought) return `Buy the ${name} first: what's fitted to a found gun goes with it.`;
  const bought = !!pt.t.bought, { parts, off } = withPart(h.parts, i);
  if (!takeOff(gear, partU, 1, extra)) return null;
  if (off >= 0 && !stowPart(gear, stash, off, !!h.bought)) {
    stowPart(gear, stash, i, bought); // back where it came from (it just left room there)
    return `No room for the ${lower(off)} that comes off.`;
  }
  setParts(h, parts);
  return null;
}

/** Takes the part in slot `slot` (a PART_SLOTS index) off gun `gunU` into your things. */
export function unfitPart(gear: Gear, stash: Grid | null, gunU: number, slot: number): string | null {
  const g = find(gear, gunU, stash ?? undefined), s = PART_SLOTS[slot];
  if (!g || !isGun(g.t) || !s) return null;
  const h = g.t.h, { parts, off } = withoutSlot(h.parts, s);
  if (off < 0) return null;
  if (!stowPart(gear, stash, off, !!h.bought)) return `No room for the ${lower(off)}.`;
  setParts(h, parts);
  return null;
}
