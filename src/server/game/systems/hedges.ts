// Yard hedges (shared/world/hedges.ts): vehicles meet them every tick, held up or breaking through,
// and what's flattened grows back over a few game days (packs HEDGE.regrowDays). A car breaking
// through takes a scratch (a hedge is soft). Every player is told how flattened each length is.
import { HEDGE, RULES } from '../../../shared/packs';
import { HEDGE_STEPS, type S2C } from '../../../shared/protocol';
import { flies, floats, isScripted } from '../../../shared/sim/kinds';
import { Hedges } from '../../../shared/world/hedges';
import { damageVehicle } from '../combat/damage';
import type { Player } from '../entities';
import type { World } from '../world';

/** How often regrowth is worked out (s), and the least time between two lists sent (s). */
const GROW_EVERY = 5, SEND_GAP = 0.2;

export class HedgeGrowth {
  private sent = new Map<number, number>();
  private growT = 0;
  private sendT = 0;
  private dirty = false;

  constructor(private w: World) {}

  private get hedges(): Hedges { return this.w.statics.hedges; }

  /** Every tick, after everything has moved. */
  update(dt: number): void {
    if (!HEDGE.on || !this.hedges.list.length) return;
    const w = this.w, hedges = this.hedges;
    let now = false;
    for (const v of w.vehicles.values()) {
      if (v.body.vx === 0 && v.body.vy === 0) continue;
      if (v.wrecked || floats(v.spec) || isScripted(v.spec) || (flies(v.spec) && v.body.alt > 1)) continue;
      hedges.meet(v.body, v.spec, dt, (hit) => {
        if (hit.broke) {
          const h = hedges.list[hit.i];
          damageVehicle(w, v, hedges.damage(hit.i), v.seats[0], { x: (h.x0 + h.x1) / 2, y: (h.y0 + h.y1) / 2 });
          now = true;
        } else hedges.flat[hit.i] = Math.min(1, hedges.flat[hit.i] + Hedges.wear(v.spec, hit.m));
        this.dirty = true;
      });
    }
    if ((this.growT += dt) >= GROW_EVERY) {
      const back = this.growT / (HEDGE.regrowDays * 24 * 60 / RULES.gameMinutesPerSecond);
      this.growT = 0;
      for (const i of this.sent.keys()) { hedges.flat[i] = Math.max(0, hedges.flat[i] - back); this.dirty = true; }
    }
    this.sendT -= dt;
    if (this.dirty && (now || this.sendT <= 0)) this.send();
  }

  /** Sends the list if any length's step has changed. */
  private send(): void {
    this.dirty = false;
    this.sendT = SEND_GAP;
    const flat = this.hedges.flat, next = new Map<number, number>();
    let changed = false;
    // Only lengths that have been touched can be flattened: the ones sent last time, and new ones.
    for (let i = 0; i < flat.length; i++) {
      if (!flat[i]) continue;
      const step = Math.ceil(flat[i] * HEDGE_STEPS - 1e-6);
      if (step) next.set(i, step);
      if (this.sent.get(i) !== step) changed = true;
    }
    for (const i of this.sent.keys()) if (!next.has(i)) changed = true;
    this.sent = next;
    if (changed) this.w.broadcast(this.message());
  }

  /** How flattened the hedges are, for a player joining. */
  sendTo(pl: Player): void { if (this.sent.size) pl.send(this.message()); }

  private message(): S2C { return { t: 'hedges', flat: [...this.sent] }; }
}
