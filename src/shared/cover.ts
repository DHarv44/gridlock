// What car insurance costs (RULES.insurer): shared, so the phone's Insurance app (client
// hud/phoneCover.ts) shows the prices the server charges (server systems/insurance.ts).
import { RULES, VEHICLES } from './packs';

/** Cover for one car of this type: a share of its price. */
export const premiumOf = (vi: number): number => Math.round(((VEHICLES[vi]?.price ?? 0) * (RULES.insurer?.premium ?? 0)) / 10) * 10;

/** The excess on a claim for one: a share of its price, never less than the insurer's minimum. */
export const excessOf = (vi: number): number => {
  const ins = RULES.insurer;
  return ins ? Math.max(ins.minExcess, Math.round(((VEHICLES[vi]?.price ?? 0) * ins.excess) / 10) * 10) : 0;
};
