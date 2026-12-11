// Nearby vehicles are sampled once by EntityStore, including the lead for
// local prediction. Contacts must use the same pose the player sees.
import { VEHICLES } from '../../shared/packs';
import { EK } from '../../shared/protocol';
import { obbVsObb, type Obb } from '../../shared/sim/dynamic';
import { DT } from '../../shared/sim/physics';
import { flies, floats } from '../../shared/sim/kinds';
import type { StaticWorld } from '../../shared/world/collision';
import { circleVsObb2 } from '../../shared/world/shapes';
import type { EntityStore, ViewEntity } from '../net/entities';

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

/** Visual-only continuation of an immediate predicted impact. The predictor
 *  already shows a car taking the hit before the server snapshot arrives, but
 *  the car in front has not yet received that snapshot: without a short local
 *  chain, the pushed car appears to pass through the next bumper.
 *
 *  Operates only on frame-local interpolated poses, not the physics bodies,
 *  server state or snapshot history. With no local kick it does zero work. */
export function propagateVehicleKicks(store: EntityStore, kicks: ReadonlyMap<number, { dx: number; dy: number }>,
    ownVid: number, statics: StaticWorld): void {
  if (!kicks.size) return;
  const queue: ViewEntity[] = [], anchored = new Set<number>();
  for (const [id, k] of kicks) {
    const e = store.all.get(id);
    if (!e || e.kind !== EK.Veh || id === ownVid || Math.abs(k.dx) + Math.abs(k.dy) < 1e-5) continue;
    anchored.add(id); queue.push(e);
  }
  if (!queue.length) return;
  const vehicles: ViewEntity[] = [];
  for (const e of store.all.values()) if (e.kind === EK.Veh && e.id !== ownVid) vehicles.push(e);
  // Each newly pushed car can push the one ahead; cap the propagation to
  // nearby vehicles so a pathological pile-up cannot stall a render frame.
  for (let i = 0; i < queue.length && i < 24; i++) {
    const a = queue[i], sa = VEHICLES[a.data[2]];
    if (!sa) continue;
    const floatA = floats(sa), airA = flies(sa) && a.alt > 2;
    for (const b of vehicles) {
      if (anchored.has(b.id) || b.id === a.id) continue;
      const sb = VEHICLES[b.data[2]];
      if (!sb || floats(sb) !== floatA || (flies(sb) && b.alt > 2) !== airA) continue;
      const span = (sa.length + sa.width + sb.length + sb.width) / 2;
      if (Math.abs(a.x - b.x) > span || Math.abs(a.y - b.y) > span) continue;
      const za = statics.groundAt(a.x, a.y) + a.alt, zb = statics.groundAt(b.x, b.y) + b.alt;
      if (za >= zb + sb.height || zb >= za + sa.height) continue;
      const h = obbVsObb({ x: a.x, y: a.y, angle: a.angle, hl: sa.length / 2, hw: sa.width / 2 },
        { x: b.x, y: b.y, angle: b.angle, hl: sb.length / 2, hw: sb.width / 2 });
      if (!h || h.depth <= 1e-4) continue;
      b.x -= h.nx * h.depth; b.y -= h.ny * h.depth;
      anchored.add(b.id); queue.push(b);
    }
  }
}
