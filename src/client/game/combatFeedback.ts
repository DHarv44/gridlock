// Pure bounded event ledger: one strongest confirmation per attack, independent of text, names or FX order.
import { readDamage, readOutcome, OUTCOME, type DamageEvent, type OutcomeEvent } from '../../shared/combatEvents';
import { REGION } from '../../shared/sim/hitRegions';
export type Confirmation = 'hit' | 'armor' | 'head' | 'break' | 'down' | 'kill';
const rank: Record<Confirmation, number> = { hit: 0, armor: 1, head: 2, break: 3, down: 4, kill: 5 };
export class CombatFeedback {
  private seen = new Set<string>();
  private pid = 0;
  accept(events: readonly number[][], pid: number): { damage: DamageEvent[]; outcomes: OutcomeEvent[]; confirmations: Confirmation[] } {
    if (pid !== this.pid) { this.seen.clear(); this.pid = pid; }
    const damage: DamageEvent[] = [], outcomes: OutcomeEvent[] = [], marks = new Map<number, Confirmation>();
    const mark = (id: number, kind: Confirmation) => { if (!marks.has(id) || rank[kind] > rank[marks.get(id)!]) marks.set(id, kind); };
    for (const e of events) {
      const d = readDamage(e), o = readOutcome(e), event = d ?? o;
      if (!event) continue;
      const key = `${e[0]}:${event.id}:${event.on}`;
      if (this.seen.has(key)) continue;
      this.seen.add(key);
      if (this.seen.size > 1024) this.seen.delete(this.seen.values().next().value!);
      if (d) {
        damage.push(d);
        if (pid && d.by === pid && d.on !== pid) mark(d.id, d.broken ? 'break' : d.regions & (1 << REGION.head) ? 'head' : d.health <= 0 ? 'armor' : 'hit');
      } else if (o) {
        outcomes.push(o);
        if (pid && o.by === pid && o.on !== pid) mark(o.id, o.outcome === OUTCOME.down ? 'down' : 'kill');
      }
    }
    return { damage, outcomes, confirmations: [...marks.values()] };
  }
}
