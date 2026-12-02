// A mechanic's menu (hud/places.ts): each part of the car you've driven in, how sound it is and
// what it costs to fix (shared/sim/repairs.ts, the server's prices), and the lot at once.
import { VEHICLES } from '../../shared/packs';
import type { YouState } from '../../shared/protocol';
import { PART_NAMES, type PartName, unpackParts } from '../../shared/sim/parts';
import { type Condition, partCondition, repairPrice } from '../../shared/sim/repairs';
import type { PaneRow } from './pane';

const LABEL: Record<PartName, string> = { engine: 'Engine', radiator: 'Radiator', brakes: 'Brakes', steering: 'Steering', tyres: 'Tyres' };
const $ = (n: number) => `$${n.toLocaleString('en-US')}`;

export function mechanicRows(you: YouState, cash: number, fix: (part: PartName | 'all') => void): PaneRow[] {
  const spec = VEHICLES[you.vt];
  const c: Condition = { health: you.vhp, parts: unpackParts(you.vparts) };
  const rows: PaneRow[] = [];
  let total = 0;
  for (const n of PART_NAMES) {
    const price = repairPrice(spec, c, n);
    total += price;
    const pct = Math.round(partCondition(c, n) * 100);
    rows.push(price
      ? { name: LABEL[n], sub: `${pct}%${note(you, c, n)}`, price: $(price), affordable: cash >= price, group: 'Repairs', onClick: () => fix(n) }
      : { name: LABEL[n], sub: 'Good', group: 'Repairs', disabled: true });
  }
  if (total) rows.unshift({ name: 'Fix everything', price: $(total), affordable: cash >= total, onClick: () => fix('all') });
  return rows;
}

/** What's showing: flats, steam. */
function note(you: YouState, c: Condition, n: PartName): string {
  if (n === 'tyres') {
    const flat = c.parts.tyres.filter((t) => t <= 0).length;
    return flat ? ` · ${flat} flat` : '';
  }
  if (n === 'radiator' && (you.vheat ?? 0) > 0.5) return ' · overheating';
  return '';
}
