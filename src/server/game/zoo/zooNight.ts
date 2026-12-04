// A zoo's night (docs/ZOO.md slice 3), run by its book at midnight (game/zoo/zooBook.ts) after the
// feed. In order:
// - The wages come out of the till, and what it can't cover out of the owner's own money. If even
//   that can't, staff walk out, the dearest first, until it can.
// - The vets treat the sick. A sick animal nobody treats may die.
// - Healthy animals may fall sick, the more likely the worse they fare (shared/zoo/staff.ts).
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import { curesFor, SICK_DIES, sickChance, wageBill, type ZooStaff } from '../../../shared/zoo/staff';
import type { ZooPen } from '../../../shared/zoo/wellbeing';

/** What the night did: the wages paid, who walked out (job id, how many), how many were treated
 *  and fell sick, and which animals died (pen, animal). */
export interface NightReport { wages: number; quit: [string, number][]; cured: number; fell: number; died: [number, string][] }

/** Runs the night on a book's pens and staff. `afford`: what there is to pay the wages with (the till,
 *  then the owner's own money); the wages to take are in the report. */
export function overnight(spec: ZooSpec, pens: ZooPen[], staff: ZooStaff, afford: number, chance: (p: number) => boolean): NightReport {
  const report: NightReport = { wages: 0, quit: [], cured: 0, fell: 0, died: [] };
  // Wages: staff walk out, the dearest first, until there's enough to pay those left.
  const dearest = [...spec.staff].sort((a, b) => b.wage - a.wage);
  while (wageBill(spec, staff) > afford) {
    const j = dearest.find((x) => (staff[x.id] ?? 0) > 0);
    if (!j) break;
    staff[j.id]--;
    const q = report.quit.find(([id]) => id === j.id);
    if (q) q[1]++; else report.quit.push([j.id, 1]);
  }
  report.wages = wageBill(spec, staff);
  // The sick: treated while the vets can, the rest take their chances.
  let cures = curesFor(spec, staff);
  pens.forEach((pen, p) => {
    const treat = Math.min(pen.sick, cures);
    pen.sick -= treat; cures -= treat; report.cured += treat;
    for (let i = pen.sick; i > 0; i--) {
      if (!chance(SICK_DIES)) continue;
      pen.sick--; pen.count--;
      report.died.push([p, pen.animal]);
    }
  });
  // New cases.
  for (const pen of pens) {
    const odds = sickChance(pen.well);
    for (let i = pen.count - pen.sick; i > 0; i--) if (chance(odds)) { pen.sick++; report.fell++; }
  }
  return report;
}
