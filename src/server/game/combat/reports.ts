// Reports use per-attack ownership, never a global current-attacker variable. Nested explosions are safe.
import { FX } from '../../../shared/protocol';
import { DAMAGE, type DamageEvent } from '../../../shared/combatEvents';
import type { Ped } from '../entities';
import type { World } from '../world';
export interface AttackReport {
  id: number; by: number; weapon: number; kind: number; from: { x: number; y: number } | null; ack: number; at: number;
  hits: Map<number, DamageEvent>; outcomes: number[][];
}
const sequences = new WeakMap<World, number>();
export function attackReport(w: World, by: number, weapon = -1, kind: number = DAMAGE.other, from?: { x: number; y: number } | null): AttackReport {
  const id = (sequences.get(w) ?? 0) + 1; sequences.set(w, id);
  const p = w.peds.get(by), origin = from === undefined ? p ? w.pedPos(p) : null : from;
  return { id, by, weapon, kind, from: origin ? { x: origin.x, y: origin.y } : null,
    ack: p?.player?.ack ?? -1, at: Math.round(w.time * 1000), hits: new Map(), outcomes: [] };
}
export function reportDamage(a: AttackReport, v: Ped, health: number, armor: number, region: number, broken: boolean): void {
  if (health + armor <= 0) return;
  const prev = a.hits.get(v.id);
  if (prev) { prev.health += health; prev.armor += armor; prev.regions |= 1 << region; prev.broken ||= broken; return; }
  a.hits.set(v.id, { id: a.id, by: a.by, on: v.id, weapon: a.weapon, kind: a.kind, health, armor, regions: 1 << region,
    broken, x: v.body.x, y: v.body.y, from: a.from, ack: a.ack, at: a.at });
}
export function reportOutcome(a: AttackReport, v: Ped, outcome: number): void {
  a.outcomes.push([FX.Outcome, v.body.x, v.body.y, a.id, a.by, v.id, outcome, a.weapon, a.ack, a.at]);
}
/** Flush once after all pellets. Each victim's real loss is aggregated; overkill is not reported as damage. */
export function flushReport(w: World, a: AttackReport): void {
  const r = (n: number) => Math.round(n * 1000) / 1000;
  for (const d of a.hits.values()) w.emit(FX.Damage, r(d.x), r(d.y), d.id, d.by, d.on, d.weapon, d.kind,
    r(d.health), r(d.armor), d.regions, +d.broken, r(d.from?.x ?? 0), r(d.from?.y ?? 0), +!!d.from, d.ack, d.at);
  for (const e of a.outcomes) w.emit(...e);
  a.hits.clear(); a.outcomes.length = 0;
}
