// Local diagnostic counters, never sent as damage claims. Confirmation delay includes tick and transport time.
import { FX, type YouState } from '../../shared/protocol';
import { OUTCOME, type DamageEvent, type OutcomeEvent } from '../../shared/combatEvents';
import { ACTION, actionLabel } from '../../shared/sim/weaponAction';
export class CombatTelemetry {
  private pid = 0;
  private sent = new Map<number, number>();
  private shots = new Set<number>();
  private targets = new Map<number, { hits: Set<number>; start: number }>();
  discharges = 0; health = 0; armor = 0; confirmations = 0; delay = -1;
  lastTarget = ''; private action = ''; private reloadStart = -1; private reloadLast = '';
  identity(pid: number): void {
    if (pid === this.pid) return;
    this.pid = pid; this.sent.clear(); this.shots.clear(); this.targets.clear();
    this.discharges = this.health = this.armor = this.confirmations = 0; this.delay = -1;
    this.lastTarget = this.action = this.reloadLast = ''; this.reloadStart = -1;
  }
  input(seq: number, now = performance.now()): void {
    this.sent.set(seq, now); if (this.sent.size > 256) this.sent.delete(this.sent.keys().next().value!);
  }
  observeShots(events: readonly number[][], pid: number, now = performance.now()): void {
    for (const e of events) {
      if (e[0] !== FX.Shot || e[7] !== pid || !e[13] || this.shots.has(e[13])) continue;
      this.shots.add(e[13]); if (this.shots.size > 512) this.shots.delete(this.shots.values().next().value!);
      this.discharges++;
      const start = this.sent.get(e[14]);
      if (start !== undefined) this.delay = Math.max(0, now - start);
    }
  }
  damage(d: DamageEvent, pid: number): void {
    if (d.by !== pid || d.on === pid) return;
    this.health += d.health; this.armor += d.armor; this.confirmations++;
    let t = this.targets.get(d.on);
    if (!t) { t = { hits: new Set(), start: d.at }; this.targets.set(d.on, t); }
    t.hits.add(d.id);
    if (this.targets.size > 64) this.targets.delete(this.targets.keys().next().value!);
    // Long sessions against invulnerable/reset targets must not accumulate unbounded attack IDs.
    if (t.hits.size > 512) t.hits.delete(t.hits.values().next().value!);
  }
  outcome(o: OutcomeEvent, pid: number): void {
    if (o.by !== pid) return;
    const t = this.targets.get(o.on);
    if (t) this.lastTarget = `${o.outcome === OUTCOME.down ? 'Down' : 'Elimination'}: ${t.hits.size} damaging discharges, ${((o.at - t.start) / 1000).toFixed(2)}s from first hit`;
    this.targets.delete(o.on);
  }
  state(you: YouState | null, now = performance.now()): void {
    if (you) this.identity(you.pid);
    const a = you?.wa;
    this.action = a ? `${actionLabel(a)} ${(a[2] - a[1]).toFixed(2)}s` : 'Ready';
    if (a && a[0] !== ACTION.equip && this.reloadStart < 0) this.reloadStart = now - a[1] * 1000;
    if ((!a || a[0] === ACTION.equip) && this.reloadStart >= 0) {
      this.reloadLast = `Last reload ended/canceled after ${((now - this.reloadStart) / 1000).toFixed(2)}s observed`;
      this.reloadStart = -1;
    }
  }
  summary(): string {
    return `Fired ${this.discharges} | target confirmations ${this.confirmations} | HP ${this.health.toFixed(1)} / armor ${this.armor.toFixed(1)}
`
      + `Server firing-confirmation delay: ${this.delay < 0 ? '—' : this.delay.toFixed(0) + ' ms'} (not pure network RTT)
`
      + this.action + '\n' + this.reloadLast + '\n' + this.lastTarget;
  }
}
