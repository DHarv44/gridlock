// The tuning garage's rules (the verbs for packs/garageTypes.ts): which parts a vehicle takes, what's
// fitted to it, fitting one, how a car's look goes over the wire, and making saved mods safe.
// Shared: the server sells and fits, the client lists and shows.
import { CAR_PARTS, GARAGE_MENU, PALETTE } from './packs';
import type { CarMods, CarModsOf, CarPart, GarageHeading, ModSlot, VehicleSpec } from './packs';
import { materialOf } from './materials';
import { tunable } from './sim/kinds';

export type { CarMods, CarPart, ModSlot };

export const partById = (id: string | undefined): CarPart | undefined => (id ? CAR_PARTS.find((p) => p.id === id) : undefined);

/** Whether a vehicle takes a part (a horse takes none; armor only on what's marked for it; a part
 *  that changes how it drives only on what rolls on tires). */
export function takes(spec: VehicleSpec, part: CarPart): boolean {
  return !!materialOf(spec).tuned && (!part.needs || !!spec[part.needs]) && ((!part.tune && !part.nitro && !part.stance) || tunable(spec));
}

/** The nitrous kit fitted (its bottle), if any. */
export const nitroOf = (spec: VehicleSpec, mods: CarMods | undefined) => fitted(spec, mods, 'nitrous')?.nitro;

/** The armor fitted, if any. */
export const armorOf = (spec: VehicleSpec, mods: CarMods | undefined) => fitted(spec, mods, 'armor')?.armor;

/** Whether who's inside is safe from small arms: built that way, or armored at the garage. */
export const isArmored = (spec: VehicleSpec, mods: CarMods | undefined): boolean => !!spec.armored || !!armorOf(spec, mods);

/** How far its body sits raised (+) or lowered (-) and how big its wheels are, from its suspension and lift. */
export function stanceOf(parts: Partial<Record<ModSlot, CarPart>>): { ride: number; wheels: number } {
  let ride = 0, wheels = 1;
  for (const p of Object.values(parts)) if (p?.stance) { ride += p.stance.ride; wheels *= p.stance.wheels ?? 1; }
  return { ride, wheels };
}

/** The parts a vehicle takes in a slot, in the pack's order (stock first where it is). */
export function partsFor(spec: VehicleSpec, slot: ModSlot): CarPart[] {
  return CAR_PARTS.filter((p) => p.slot === slot && takes(spec, p));
}

/** The garage's headings this vehicle has something under: paint always, a slot once there's more
 *  than its stock part to pick. */
export function menuFor(spec: VehicleSpec): GarageHeading[] {
  return GARAGE_MENU.filter((h) => h.paint || h.slots.some((s) => partsFor(spec, s).some((p) => !p.stock)));
}

/** The part fitted in a slot: what's been fitted, else the stock part (none: nothing there). */
export function fitted(spec: VehicleSpec, mods: CarMods | undefined, slot: ModSlot): CarPart | undefined {
  const part = partById(mods?.fit[slot]);
  if (part && part.slot === slot && takes(spec, part)) return part;
  return CAR_PARTS.find((p) => p.slot === slot && p.stock && takes(spec, p));
}

/** Whether the car already has a part (stock parts it always has): fitting it again is free. */
export const has = (mods: CarMods | undefined, part: CarPart): boolean => !!part.stock || !!mods?.own.includes(part.id);

/** The car's mods with a part fitted (bought, if it wasn't its already). */
export function withPart(mods: CarMods | undefined, part: CarPart): CarMods {
  const fit = { ...mods?.fit };
  if (part.stock) delete fit[part.slot]; else fit[part.slot] = part.id;
  const own = mods?.own.includes(part.id) || part.stock ? [...(mods?.own ?? [])] : [...(mods?.own ?? []), part.id];
  // A nitrous kit comes with its bottle full.
  return { ...mods, fit, own, ...(part.nitro && !has(mods, part) ? { nitro: part.nitro.seconds } : {}) };
}

/** Nothing done to it at all. */
export const plain = (m: CarMods | undefined): boolean => !m || (!Object.keys(m.fit).length && !m.own.length && m.color === undefined);

/** The slots that show on a car (everyone sees them), in the order they're packed into its look. */
export const LOOK_SLOTS: ModSlot[] = ['finish', 'decal', 'lift', 'armor', 'tires', 'suspension'];

/** A car's look as one number for its snapshot row: each showing slot's fitted part, its place
 *  among that slot's parts + 1 (0: stock, or nothing). */
export function lookCode(spec: VehicleSpec, mods: CarMods | undefined): number {
  if (!mods) return 0;
  let code = 0, scale = 1;
  for (const slot of LOOK_SLOTS) {
    const all = CAR_PARTS.filter((p) => p.slot === slot);
    const part = fitted(spec, mods, slot);
    if (part && !part.stock) code += (all.indexOf(part) + 1) * scale;
    scale *= all.length + 1;
  }
  return code;
}

/** What a look code shows: the part in each showing slot that isn't stock. */
export function lookOf(code: number): Partial<Record<ModSlot, CarPart>> {
  const out: Partial<Record<ModSlot, CarPart>> = {};
  for (const slot of LOOK_SLOTS) {
    const all = CAR_PARTS.filter((p) => p.slot === slot);
    const k = code % (all.length + 1);
    code = Math.floor(code / (all.length + 1));
    if (k > 0 && all[k - 1]) out[slot] = all[k - 1];
  }
  return out;
}

/** Saved mods made safe: known parts in their own slots, a real palette color. */
export function cleanMods(raw: unknown): CarMods | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as { fit?: unknown; own?: unknown; color?: unknown; nitro?: unknown };
  const fit: CarMods['fit'] = {};
  for (const [slot, id] of Object.entries(r.fit && typeof r.fit === 'object' ? r.fit : {})) {
    const part = partById(String(id));
    if (part && part.slot === slot && !part.stock) fit[part.slot] = part.id;
  }
  const own = [...new Set((Array.isArray(r.own) ? r.own : []).map(String))].filter((id) => { const p = partById(id); return !!p && !p.stock; });
  for (const id of Object.values(fit)) if (!own.includes(id!)) own.push(id!);
  const color = Number(r.color);
  const nitro = Number(r.nitro), bottle = Math.max(0, ...own.map((id) => partById(id)?.nitro?.seconds ?? 0));
  const m: CarMods = { fit, own, ...(Number.isInteger(color) && color >= 0 && color < PALETTE.length ? { color } : {}),
    ...(bottle && Number.isFinite(nitro) ? { nitro: Math.max(0, Math.min(bottle, nitro)) } : {}) };
  return plain(m) ? undefined : m;
}

/** A character's cars' mods, one entry per car (its model: a pack vehicle id), made safe: no more
 *  entries of a model than they have cars of it (`garage`: their cars' models). */
export function cleanGarageMods(raw: unknown, garage: string[]): CarModsOf[] {
  const out: CarModsOf[] = [];
  if (!Array.isArray(raw)) return out;
  const left = new Map<string, number>();
  for (const m of garage) left.set(m, (left.get(m) ?? 0) + 1);
  for (const e of raw) {
    const model = String((e as Partial<CarModsOf>)?.model), n = left.get(model) ?? 0;
    const mods = n > 0 ? cleanMods((e as Partial<CarModsOf>).mods) : undefined;
    const id = String((e as Partial<CarModsOf>)?.id ?? '');
    const known = /^[a-f0-9-]{36}$/.test(id) && !out.some((o) => o.id === id);
    if (mods) { out.push({ model, ...(known ? { id } : {}), mods }); left.set(model, n - 1); }
  }
  return out;
}
