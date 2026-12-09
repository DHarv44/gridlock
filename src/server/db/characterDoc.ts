// A character as the database keeps it (docs/ACCOUNTS-DB.md "Growing without fighting the
// database"): identity, money and locks in columns; everything else in documents keyed by pack ids,
// never by list position. One tolerant reader each way: a missing key gets its default, and an id the
// game no longer knows (a car, gun or item renamed or removed) is carried through untouched and logged,
// never dropped, so the next save doesn't lose what the player bought.
import { ITEMS, VEHICLES, WEAPONS, type CharacterSave, type SavedPlaced, type SavedThing } from '../../shared/packs';
import type { CarModsOf } from '../../shared/packs/garageTypes';

/** The garage document: cars by model id, their insurance and their mods. `held`: entries whose model
 *  the game doesn't know now, kept as they were. */
export interface GarageDoc {
  cars: string[];
  insured: string[];
  claims: [string, number, number][];
  mods: CarModsOf[];
  held?: { cars: string[]; insured: string[]; claims: [string, number, number][]; mods: CarModsOf[] };
}

/** Saved gear, and the things in it the game no longer knows (kept aside, as they were). */
export interface GearDoc { gear?: CharacterSave['gear']; held?: SavedThing[] }

/** What goes in columns; the rest of a CharacterSave is the progress document. */
export const COLUMNS = ['id', 'universe', 'name', 'look', 'voice', 'created', 'lastPlayed', 'played', 'days', 'cash', 'bank', 'xp', 'deaths', 'rules', 'fate', 'garage', 'cover', 'mods', 'gear', 'games'] as const;

const modelIndex = (id: string) => VEHICLES.findIndex((v) => v.id === id);
const known = (id: string) => modelIndex(id) >= 0;

/** The game's garage (vehicle indexes) as the document; `prev`'s unknown entries (set aside before,
 *  or still among its cars from when the game knew them) carried through. */
export function garageDoc(c: Pick<CharacterSave, 'garage' | 'cover' | 'mods'>, prev?: GarageDoc | null, who = ''): GarageDoc {
  const id = (vi: number) => VEHICLES[vi]?.id;
  const doc: GarageDoc = {
    cars: c.garage.map(id).filter((x): x is string => !!x),
    insured: (c.cover?.insured ?? []).map(id).filter((x): x is string => !!x),
    claims: (c.cover?.claims ?? []).filter(([vi]) => !!id(vi)).map(([vi, fee, at]) => [id(vi)!, fee, at]),
    mods: c.mods ?? [],
  };
  const held = prev ? readGarage(prev, who).doc.held : undefined;
  if (held && (held.cars.length || held.insured.length || held.claims.length || held.mods.length)) doc.held = held;
  return doc;
}

/** The document as the game's garage; entries for models it doesn't know set aside in `held` (logged). */
export function readGarage(raw: unknown, who: string): { garage: number[]; cover: NonNullable<CharacterSave['cover']>; mods: CarModsOf[]; doc: GarageDoc } {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<GarageDoc>;
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const cars = strs(d.cars), insured = strs(d.insured);
  const claims = (Array.isArray(d.claims) ? d.claims : []).filter((c): c is [string, number, number] => Array.isArray(c) && typeof c[0] === 'string');
  const mods = (Array.isArray(d.mods) ? d.mods : []) as CarModsOf[];
  const prevHeld = d.held ?? { cars: [], insured: [], claims: [], mods: [] };
  const held = {
    cars: [...strs(prevHeld.cars), ...cars.filter((m) => !known(m))],
    insured: [...strs(prevHeld.insured), ...insured.filter((m) => !known(m))],
    claims: [...(prevHeld.claims ?? []), ...claims.filter(([m]) => !known(m))],
    mods: [...(prevHeld.mods ?? []), ...mods.filter((m) => !known(String(m?.model)))],
  };
  if (who && held.cars.length > strs(prevHeld.cars).length) console.warn(`[characters] ${who}: cars of unknown models kept aside: ${held.cars.join(', ')}`);
  // The document as it should be kept: the known entries in place, the unknown ones set aside.
  const doc: GarageDoc = { cars: cars.filter(known), insured: insured.filter(known), claims: claims.filter(([m]) => known(m)), mods: mods.filter((m) => known(String(m?.model))),
    ...(held.cars.length || held.insured.length || held.claims.length || held.mods.length ? { held } : {}) };
  return {
    garage: cars.filter(known).map(modelIndex),
    cover: { insured: insured.filter(known).map(modelIndex), claims: claims.filter(([m]) => known(m)).map(([m, fee, at]) => [modelIndex(m), Number(fee) || 0, Number(at) || 0]) },
    mods: mods.filter((m) => known(String(m?.model))),
    doc,
  };
}

const knownThing = (t: SavedThing): boolean =>
  typeof t.g === 'string' ? WEAPONS.some((w) => w.id === t.g) : ITEMS.some((i) => i.id === t.i);

/** Saved gear with the things the game doesn't know taken out (and logged), to be kept aside. */
export function splitGear(gear: CharacterSave['gear'], who: string): GearDoc {
  if (!gear) return {};
  const held: SavedThing[] = [];
  const keep = (t: SavedThing | undefined): SavedThing | undefined => {
    if (!t) return t;
    if (!knownThing(t)) { held.push(t); return undefined; }
    return t.in ? { ...t, in: t.in.map(grid) } : t;
  };
  const grid = (rows: SavedPlaced[]): SavedPlaced[] => rows.flatMap((p) => { const t = keep(p[3]); return t ? [[p[0], p[1], p[2], t] as SavedPlaced] : []; });
  const slots: Record<string, SavedThing> = {};
  for (const [k, t] of Object.entries(gear.slots ?? {})) { const kept = keep(t); if (kept) slots[k] = kept; }
  const out: GearDoc = { gear: { ...gear, slots, ...(gear.pockets ? { pockets: gear.pockets.map(grid) } : {}) } };
  if (held.length) {
    if (who) console.warn(`[characters] ${who}: ${held.length} thing(s) of unknown ids kept aside: ${held.map((t) => t.g ?? t.i).join(', ')}`);
    out.held = held;
  }
  return out;
}
