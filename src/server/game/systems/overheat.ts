// A leaking radiator (shared/sim/parts.ts, below RULES.leakFrom) lets the engine run hot: driving,
// it heats up, the worse the leak and the harder it's worked; standing, it cools. Overheated, it
// steams (VF.steam) and cooks the engine (its health), down to RULES.cookFloor, where it seizes
// rather than catching fire. The driver's told once it starts steaming.
import { RULES } from '../../../shared/packs';
import type { World } from '../world';

/** Heat (0..1) at which it steams and the driver's told. */
export const STEAM_FROM = 0.8;

export function updateOverheat(w: World, dt: number): void {
  for (const v of w.vehicles.values()) {
    if (v.wrecked || v.spec.movement !== 'wheels') continue;
    if (!v.heat && v.parts.radiator >= RULES.leakFrom) continue;
    const leak = Math.max(0, (RULES.leakFrom - v.parts.radiator) / RULES.leakFrom);
    const working = v.seats[0] ? 0.4 + 0.6 * Math.abs(v.ctl.throttle) : 0;
    const heat = v.heat ?? 0;
    v.heat = Math.max(0, Math.min(1, heat + (leak * working * RULES.heatRate - (working ? 0 : RULES.coolRate)) * dt));
    if (v.heat >= STEAM_FROM && !v.heatTold) {
      v.heatTold = true;
      const pl = w.peds.get(v.seats[0])?.player;
      if (pl) w.notify('warn', 'Engine\'s overheating: the radiator\'s leaking.', pl);
    }
    if (v.heat < 1) continue;
    const floor = v.spec.hp * RULES.cookFloor;
    if (v.hp > floor) v.hp = Math.max(floor, v.hp - v.spec.hp * RULES.cookHp * dt);
  }
}
