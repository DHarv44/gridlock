// The gunsmith screen's lists and numbers (hud/gunsmith.ts): your guns that take parts (on you and in
// the stash you're at), what you have that fits a slot, and the gun's stat bars with a choice made
// against how it is now.
import { lengthText } from '../game/units';
import type { GearItem, GearView } from '../../shared/gearView';
import { ITEMS, itemIndex, PART_SLOTS, type PartSlot, WEAPONS, weaponIndex } from '../../shared/packs';
import { gunStats, partIn, slotFor } from '../../shared/weaponParts';
import { gearItems } from './inventory/view';
import { statBars } from './showroom';

/** A gun on the bench: its thing `u`, weapon index, fitted parts (item indices), and whether it's yours. */
export interface SmithGun { u: number; w: number; parts: number[]; bought: boolean }

/** A choice for a slot: the part that's on (`on`: taking it off), or one you have (`u` one of them,
 *  `n` how many). `no`: why it can't be fitted. */
export interface SmithOption { i: number; u: number; n: number; on?: true; no?: string }

/** The aim zoom with no optic (render/camera.ts). */
const PLAIN_ZOOM = 0.6;

const things = (v: GearView | null): GearItem[] => (v ? [...gearItems(v), ...(v.stash?.grid.at.map((p) => p[3]) ?? [])] : []);

export function smithGuns(v: GearView | null): SmithGun[] {
  return things(v).flatMap((t) => {
    const w = t.gun ? weaponIndex(t.id) : -1;
    if (w < 0 || !WEAPONS[w].parts) return [];
    return [{ u: t.u, w, parts: (t.parts ?? []).map(itemIndex).filter((i) => i >= 0), bought: !!t.bought }];
  });
}

export const slotsOf = (w: number): PartSlot[] => PART_SLOTS.filter((s) => WEAPONS[w].parts?.[s]);

/** What there is to choose for `slot`: the part on it first, then each kind of part you have that fits. */
export function slotOptions(v: GearView | null, gun: SmithGun, slot: PartSlot): SmithOption[] {
  const out: SmithOption[] = [];
  const on = partIn(gun.parts, slot);
  if (on >= 0) out.push({ i: on, u: 0, n: 1, on: true });
  const kinds = new Map<number, GearItem[]>();
  for (const t of things(v)) {
    const i = t.gun ? -1 : itemIndex(t.id);
    if (i >= 0 && slotFor(gun.w, i) === slot) (kinds.get(i) ?? kinds.set(i, []).get(i)!).push(t);
  }
  for (const [i, ts] of kinds) {
    // A bought part can't go on a found gun (it would go with the gun if you died).
    const ok = gun.bought ? ts : ts.filter((t) => !t.bought);
    out.push({ i, u: (ok[0] ?? ts[0]).u, n: ts.reduce((a, t) => a + t.n, 0), ...(ok.length ? {} : { no: 'Buy the gun first to fit a part you bought' }) });
  }
  return out;
}

/** The parts the gun would have with option `o` chosen in `slot`. */
export function partsWith(gun: SmithGun, slot: PartSlot, o: SmithOption | undefined): number[] {
  const rest = gun.parts.filter((i) => ITEMS[i]?.part?.slot !== slot);
  return !o || o.on ? rest : [...rest, o.i];
}

/** The gun's bars with `next` fitted, each marked with where it is now (`now`). */
export function smithStats(w: number, now: readonly number[], next: readonly number[]): string {
  const a = gunStats(w, now), b = gunStats(w, next), base = WEAPONS[w];
  const dmg = (s: { damage: number; pellets?: number }) => s.damage * (s.pellets ?? 1);
  const rows: [string, number, number, string, number?][] = [
    ['Damage', dmg(b), dmg(base) * 1.6, `${Math.round(b.damage)}${b.pellets ? ` ×${b.pellets}` : ''}`, dmg(a)],
    ['Range', b.range, base.range * 1.8, lengthText(b.range), a.range],
  ];
  if (base.spread > 0) rows.push(['Accuracy', base.spread / b.spread, 2.2, `${Math.round((100 * base.spread) / b.spread)}%`, base.spread / a.spread]);
  rows.push(['Fire rate', b.rate, base.rate * 1.4, `${b.rate.toFixed(1)}/s`, a.rate]);
  if (base.clip > 1) {
    rows.push(['Magazine', b.clip, base.clip * 2.6, `${b.clip}`, a.clip]);
    rows.push(['Reload', base.reload / b.reload, 2, `${b.reload.toFixed(1)} s`, base.reload / a.reload]);
  }
  rows.push(['Quiet', 1 / b.noise, 4, b.noise === 1 ? 'Plain' : `Heard ${Math.round(b.noise * 100)}%`, 1 / a.noise]);
  if (a.zoom || b.zoom) rows.push(['Aim zoom', PLAIN_ZOOM / (b.zoom || PLAIN_ZOOM), 2.2, `${(PLAIN_ZOOM / (b.zoom || PLAIN_ZOOM)).toFixed(1)}×`, PLAIN_ZOOM / (a.zoom || PLAIN_ZOOM)]);
  const same = now.length === next.length && now.every((i) => next.includes(i));
  return statBars(rows, same ? '' : 'Now');
}
