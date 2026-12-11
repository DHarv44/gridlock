// Nearby vehicles are sampled once by EntityStore, including the lead for
// local prediction. Contacts must use the same pose the player sees.
import { VEHICLES } from '../../shared/packs';
import { EK } from '../../shared/protocol';
import { bumperContact, type Obb } from '../../shared/sim/dynamic';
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
  // Every queued displacement records how far THIS frame moved the source.
  // Only a new bumper penetration due to that movement may propagate: never
  // clear a stale snapshot overlap by teleporting an unrelated car sideways.
  const queue: { e: ViewEntity; dx: number; dy: number }[] = [];
  const anchored = new Set<number>();
  for (const [id, k] of kicks) {
    const e = store.all.get(id);
    if (!e || e.kind !== EK.Veh || id === ownVid || Math.hypot(k.dx, k.dy) < 1e-5) continue;
    anchored.add(id);
    queue.push({ e, dx: k.dx, dy: k.dy });
  }
  if (!queue.length) return;
  const vehicles: ViewEntity[] = [];
  for (const e of store.all.values()) if (e.kind === EK.Veh && e.id !== ownVid) vehicles.push(e);
  // Follow only nose-to-tail contacts in the direction of the source kick.
  // An actual side impact or an old interpolation overlap remains the server's
  // job; it must not trigger an arbitrary lateral 2m visual correction.
  for (let i = 0; i < queue.length && i < 24; i++) {
    const { e: a, dx, dy } = queue[i], sa = VEHICLES[a.data[2]];
    if (!sa) continue;
    const floatA = floats(sa), airA = flies(sa) && a.alt > 2;
    const movedFrom = { x: a.x - dx, y: a.y - dy, angle: a.angle, hl: sa.length / 2, hw: sa.width / 2 };
    const current = { x: a.x, y: a.y, angle: a.angle, hl: sa.length / 2, hw: sa.width / 2 };
    for (const b of vehicles) {
      if (anchored.has(b.id) || b.id === a.id) continue;
      const sb = VEHICLES[b.data[2]];
      if (!sb || floats(sb) !== floatA || (flies(sb) && b.alt > 2) !== airA) continue;
      const span = (sa.length + sa.width + sb.length + sb.width) / 2;
      if (Math.abs(a.x - b.x) > span || Math.abs(a.y - b.y) > span) continue;
      const za = statics.groundAt(a.x, a.y) + a.alt, zb = statics.groundAt(b.x, b.y) + b.alt;
      if (za >= zb + sb.height || zb >= za + sa.height) continue;
      const other = { x: b.x, y: b.y, angle: b.angle, hl: sb.length / 2, hw: sb.width / 2 };
      const hit = bumperContact(current, other);
      if (!hit) continue; // never propagate a sidelong separation
      // hit.normal points from b toward a. Only kick b if a moved INTO it.
      const approach = -(dx * hit.nx + dy * hit.ny);
      if (approach <= 1e-4) continue;
      // If the two cars were already overlapping before this frame, push only
      // the INCREASE in penetration caused by the immediate predicted kick.
      const prior = bumperContact(movedFrom, other);
      const extra = Math.min(approach, hit.depth - (prior?.depth ?? 0));
      if (extra <= 1e-4) continue;
      const ox = -hit.nx * extra, oy = -hit.ny * extra;
      b.x += ox; b.y += oy;
      anchored.add(b.id);
      queue.push({ e: b, dx: ox, dy: oy });
    }
  }
}
