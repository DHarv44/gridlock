// The tick's safety net (room.ts tick): every system runs inside `run`, so one that throws is logged
// and the tick goes on with the next, instead of the room's thread dying and dropping everyone in it.
// What a throw most often leaves behind, and what makes the same system throw again next tick, is an
// entity whose position or speed isn't a number: after a failure, passers-by and traffic like that
// are dropped, and anyone else's speeds are stopped (a player's or a garage car's position is never
// thrown away; that's logged).
import type { Body } from '../../../shared/sim/physics';
import { removePed, removeVehicle } from '../factory';
import type { World } from '../world';

/** Each system's failures are logged once, then at most this often (s) with how many since. */
const QUIET = 10;

const finite = (b: Body) => Number.isFinite(b.x) && Number.isFinite(b.y);

export class TickGuard {
  private failures = new Map<string, { at: number; since: number }>();

  constructor(private code: string, private w: World) {}

  /** Runs one system; a throw is logged and the room carries on. */
  run(name: string, system: () => void): void {
    try { system(); } catch (e) { this.failed(name, e); }
  }

  private failed(name: string, e: unknown): void {
    const now = this.w.time, f = this.failures.get(name);
    const loud = !f || now - f.at >= QUIET;
    if (loud) {
      const more = f?.since ? ` (and ${f.since} more since)` : '';
      console.error(`[room ${this.code}] ${name} failed${more}:`, e);
      this.failures.set(name, { at: now, since: 0 });
    } else f.since++;
    this.dropBroken(loud);
  }

  /** Passers-by and traffic whose position isn't a number go; anything's speeds that aren't, stop.
   *  `loud`: say so of what's left broken (only when the failure itself was logged). */
  private dropBroken(loud: boolean): void {
    const w = this.w;
    for (const v of [...w.vehicles.values()]) {
      const aboard = v.seats.some((id) => id && w.peds.get(id)?.player);
      if (!finite(v.body) && !v.persistent && !v.owner && !aboard) {
        console.warn(`[room ${this.code}] dropped vehicle ${v.id} (${v.spec.id}): its position isn't a number`);
        removeVehicle(w, v);
      } else calm(v.body, loud && `[room ${this.code}] vehicle ${v.id}`);
    }
    for (const p of [...w.peds.values()]) {
      if (!finite(p.body) && !p.player && !p.persistent) {
        console.warn(`[room ${this.code}] dropped ped ${p.id} (${p.spec.id}): its position isn't a number`);
        removePed(w, p);
      } else calm(p.body, loud && `[room ${this.code}] ped ${p.id}${p.player ? ` (${p.player.name})` : ''}`);
    }
  }
}

/** Speeds that aren't numbers are stopped; a position that isn't is logged as `who` (it isn't ours
 *  to move). */
function calm(b: Body, who: string | false): void {
  if (!Number.isFinite(b.vx)) b.vx = 0;
  if (!Number.isFinite(b.vy)) b.vy = 0;
  if (!Number.isFinite(b.av)) b.av = 0;
  if (who && !finite(b)) console.warn(`${who}: its position isn't a number`);
}
