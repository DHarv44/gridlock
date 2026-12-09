// Weapon parts fitted to a gun (packs/partTypes.ts, docs/PLAN.md section O): the gun's numbers with
// its parts, which part goes in which of its slots, and fitting one. Shared, so the server's shots,
// the client's gunsmith screen and its aim zoom all agree.
import { ITEMS, type PartSlot, WEAPONS, type WeaponSpec } from './packs';

/** A gun's numbers with its parts fitted. `noise`: how far its shots are heard and noticed (1 is
 *  a plain gun's); `zoom`: its optic's aim zoom (0: no optic). */
export type GunStats = WeaponSpec & { noise: number; zoom: number };

/** Per gun spec, its numbers by the parts fitted (part ids, so a change of packs can't mix them up). */
const cache = new WeakMap<WeaponSpec, Map<string, GunStats>>();

/** Gun `w` (a weapon index) with `parts` (item indices) fitted. */
export function gunStats(w: number, parts: readonly number[] = []): GunStats {
  const base = WEAPONS[w];
  let by = cache.get(base);
  if (!by) cache.set(base, (by = new Map()));
  const key = parts.map((i) => ITEMS[i]?.id ?? '').join(',');
  let out = by.get(key);
  if (out) return out;
  const k = { damage: 1, range: 1, spread: 1, rate: 1, reload: 1, clip: 1, noise: 1 };
  let zoom = 0;
  for (const i of parts) {
    const m = ITEMS[i]?.part?.mods;
    if (!m) continue;
    for (const s of Object.keys(k) as (keyof typeof k)[]) k[s] *= m[s] ?? 1;
    if (m.zoom) zoom = zoom ? Math.min(zoom, m.zoom) : m.zoom;
  }
  out = {
    ...base, damage: base.damage * k.damage, range: base.range * k.range, spread: base.spread * k.spread,
    ...(base.ballistics ? { ballistics: { ...base.ballistics, fullDamage: base.ballistics.fullDamage * k.range } } : {}),
    rate: base.rate * k.rate, reload: base.reload * k.reload, noise: k.noise, zoom,
    // Parts that steady a gun (a compensator, a grip, a stock) cut its kick and cone as its spread.
    ...(base.recoil && k.spread !== 1 ? { recoil: { ...base.recoil, kick: base.recoil.kick * k.spread, drift: base.recoil.drift * k.spread,
      cone: base.recoil.cone * k.spread, bloom: base.recoil.bloom * k.spread } } : {}),
    // A magazine's whole rounds; a single-shot gun stays single-shot.
    clip: base.clip > 1 ? Math.max(1, Math.round(base.clip * k.clip)) : base.clip,
  };
  by.set(key, out);
  return out;
}

/** A held gun's numbers (`parts` on it, if any). */
export const heldStats = (h: { w: number; parts?: number[] }): GunStats => gunStats(h.w, h.parts);

/** The slot part `i` (an item index) would go in on gun `w`, or null if it doesn't fit it. */
export function slotFor(w: number, i: number): PartSlot | null {
  const part = ITEMS[i]?.part, slot = part ? WEAPONS[w]?.parts?.[part.slot] : undefined;
  return part && slot?.fits.includes(ITEMS[i].id) ? part.slot : null;
}

/** The part in `slot` among `parts`, or -1. */
export const partIn = (parts: readonly number[] | undefined, slot: PartSlot): number =>
  parts?.find((i) => ITEMS[i]?.part?.slot === slot) ?? -1;

/** `parts` with `i` fitted (whatever was in its slot taken off): the new list, and what came off (-1:
 *  nothing). The caller checks it fits (slotFor). */
export function withPart(parts: readonly number[] | undefined, i: number): { parts: number[]; off: number } {
  const slot = ITEMS[i].part!.slot, off = partIn(parts, slot);
  return { parts: [...(parts ?? []).filter((p) => p !== off), i], off };
}

/** `parts` with the one in `slot` taken off. */
export function withoutSlot(parts: readonly number[] | undefined, slot: PartSlot): { parts: number[]; off: number } {
  const off = partIn(parts, slot);
  return { parts: (parts ?? []).filter((p) => p !== off), off };
}
