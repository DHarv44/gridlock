// Weapon parts in words (packs/partTypes.ts): the slot's name, what a part does to a gun as
// signed percentages (marked better or worse), and the guns it fits. Used by the gun shop counter,
// the inventory and the gunsmith screen.
import { type ItemSpec, type PartMods, type PartSlot, WEAPONS } from '../../shared/packs';
import './gunsmith.css';

export const SLOT_NAME: Record<PartSlot, string> = {
  optic: 'Optic', muzzle: 'Muzzle', barrel: 'Barrel', underbarrel: 'Underbarrel', magazine: 'Magazine',
  stock: 'Stock', grip: 'Grip', laser: 'Laser', skin: 'Finish',
};

/** The numbers a part can change, their names, and whether more is better. */
export const MOD_ROWS: { key: Exclude<keyof PartMods, 'zoom'>; name: string; up: boolean }[] = [
  { key: 'damage', name: 'Damage', up: true },
  { key: 'range', name: 'Range', up: true },
  { key: 'spread', name: 'Spread', up: false },
  { key: 'rate', name: 'Fire rate', up: true },
  { key: 'clip', name: 'Magazine', up: true },
  { key: 'reload', name: 'Reload time', up: false },
  { key: 'noise', name: 'Noise', up: false },
];

/** Each change a part makes: its name, the signed percentage, and whether that's for the better. */
export function modChanges(m: PartMods): { name: string; text: string; good: boolean }[] {
  const out = MOD_ROWS.flatMap(({ key, name, up }) => {
    const k = m[key];
    if (k === undefined || k === 1) return [];
    const pct = Math.round((k - 1) * 100);
    return [{ name, text: `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`, good: pct > 0 === up }];
  });
  if (m.zoom) out.unshift({ name: 'Aim zoom', text: `${(0.6 / m.zoom).toFixed(1)}×`, good: true });
  return out;
}

/** The guns a part fits, by name. */
export const fitsNames = (id: string): string[] => WEAPONS.filter((w) => Object.values(w.parts ?? {}).some((s) => s?.fits.includes(id))).map((w) => w.name);

/** A part's one-line note: its slot and what it changes. */
export function partNote(it: ItemSpec): string {
  const p = it.part!;
  const changes = modChanges(p.mods).map((c) => `${c.name} ${c.text}`);
  return [SLOT_NAME[p.slot], ...(changes.length ? changes : ['Looks only'])].join(' · ');
}
