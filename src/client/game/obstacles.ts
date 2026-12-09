// Nearby vehicles are sampled once by EntityStore, including the lead for
// local prediction. Contacts must use the same pose the player sees.
import { VEHICLES } from '../../shared/packs';
import { EK } from '../../shared/protocol';
import type { Obb } from '../../shared/sim/dynamic';
import { DT } from '../../shared/sim/physics';
import { flies, floats } from '../../shared/sim/kinds';
import type { StaticWorld } from '../../shared/world/collision';
import { circleVsObb2 } from '../../shared/world/shapes';
import type { EntityStore } from '../net/entities';

/** Only vehicles this close (m) can be in the way within a tick. */
const NEAR = 30;

/** Maximum time bias for both the displayed vehicle and its contact box. */
const MAX_LEAD = 0.3;

/** Advance from the usual interpolation clock toward input arrival, in seconds. */
export function obstacleLead(rttMs: number, delayMs: number): number {
  return Math.min(MAX_LEAD, (delayMs + rttMs) / 1000 + DT);
}

/** How far (m) your eyes keep from a vehicle's side or a container's (the near plane's 5 cm). */
const EYE_CLEAR = 0.15;

/** First person on foot: moves your eyes (p, `z` over the ground) out of any vehicle taller than
 *  them or solid thing they've ended up inside (street audit C1), which would otherwise fill the
 *  screen with its dark inside. */
export function eyeClear(store: EntityStore, statics: StaticWorld, p: { x: number; y: number }, z: number): void {
  statics.resolveCircle(p, EYE_CLEAR, z);
  for (const e of store.all.values()) {
    if (e.kind !== EK.Veh || Math.abs(e.x - p.x) > 12 || Math.abs(e.y - p.y) > 12) continue;
    const spec = VEHICLES[e.data[2]];
    if (!spec || spec.height < z - 0.1 || e.alt > z) continue;
    const h = circleVsObb2(p.x, p.y, EYE_CLEAR, { cx: e.x, cy: e.y, ux: Math.cos(e.angle), uy: Math.sin(e.angle), hl: spec.length / 2, hw: spec.width / 2 });
    if (h) { p.x += h.nx * h.depth; p.y += h.ny * h.depth; }
  }
}

/** `ownVid`: the vehicle you're in (0 on foot); `afloat`: you're in a boat. */
export function vehicleObstacles(store: EntityStore, x: number, y: number, ownVid: number, afloat: boolean): Obb[] {
  const out: Obb[] = [];
  for (const e of store.all.values()) {
    if (e.kind !== EK.Veh || e.id === ownVid || Math.abs(e.x - x) > NEAR || Math.abs(e.y - y) > NEAR) continue;
    const spec = VEHICLES[e.data[2]];
    if (!spec || (flies(spec) && e.alt > 2) || floats(spec) !== afloat) continue;
    out.push({ x: e.x, y: e.y, angle: e.angle, hl: spec.length / 2, hw: spec.width / 2, id: e.id, vx: e.vx, vy: e.vy, heft: spec, h: spec.height, alt: e.alt });
  }
  return out;
}
