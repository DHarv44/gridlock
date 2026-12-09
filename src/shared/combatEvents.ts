// Authoritative damage/outcomes. Text notices and visual contact effects are never proof of damage.
import { FX } from './protocol';
export const DAMAGE = { other: 0, bullet: 1, melee: 2, blast: 3, fire: 4, vehicle: 5 } as const;
export const OUTCOME = { down: 1, eliminated: 2 } as const;
export interface DamageEvent {
  id: number; by: number; on: number; weapon: number; kind: number;
  health: number; armor: number; regions: number; broken: boolean;
  x: number; y: number; from: { x: number; y: number } | null; ack: number; at: number;
}
export interface OutcomeEvent { id: number; by: number; on: number; outcome: number; weapon: number; ack: number; at: number }
/** Damage: [14, x, y, attack, by, on, weapon, source, health, armor, region mask, armor break,
 * from x, from y, has direction, input ack, simulation ms]. One per victim per firearm discharge. */
export function readDamage(e: readonly number[]): DamageEvent | null {
  if (e[0] !== FX.Damage || e.length < 17 || !e.every(Number.isFinite) || e[8] < 0 || e[9] < 0 || e[8] + e[9] <= 0) return null;
  return { id: e[3], by: e[4], on: e[5], weapon: e[6], kind: e[7], health: e[8], armor: e[9], regions: e[10], broken: !!e[11],
    x: e[1], y: e[2], from: e[14] ? { x: e[12], y: e[13] } : null, ack: e[15], at: e[16] };
}
/** Outcome: [15, x, y, attack, by, on, outcome, weapon, input ack, simulation ms]. Down is not a kill. */
export function readOutcome(e: readonly number[]): OutcomeEvent | null {
  if (e[0] !== FX.Outcome || e.length < 10 || !e.every(Number.isFinite) || ![OUTCOME.down, OUTCOME.eliminated].includes(e[6] as 1 | 2)) return null;
  return { id: e[3], by: e[4], on: e[5], outcome: e[6], weapon: e[7], ack: e[8], at: e[9] };
}
