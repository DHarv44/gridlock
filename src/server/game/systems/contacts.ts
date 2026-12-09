import { drivePath, firstImpact } from './pedestrianSweep';
// Dynamic contacts: vehicle-vehicle, vehicle-ped and ped-ped.
import { clamp } from '../../../shared/math';
import { contactBox } from '../ai/freightClearance';
import { RULES } from '../../../shared/packs';
import { flies, floats } from '../../../shared/sim/kinds';
import { materialOf } from '../../../shared/materials';
import { FX } from '../../../shared/protocol';
import { pedTop } from '../../../shared/sim/aimRay';
import { PED_RADIUS } from '../../../shared/sim/physics';
import { exposed } from '../../../shared/sim/truckBed';
import { obbVsCircle } from '../../../shared/world/collision';
import { bump, bumpMasses, type Hit, obbVsObb } from '../../../shared/sim/dynamic';
import { tunedSpec } from '../../../shared/sim/tuning';
import { damagePed, damageVehicle, protectedPlayer } from '../combat/damage';
import type { Ped, Vehicle } from '../entities';
import type { World } from '../world';
import { untouchable } from '../../../shared/kids';


const flying = (v: Vehicle) => flies(v.spec) && v.body.alt > 2;
/** Boats only meet boats (and swimmers): a boat passing under a bridge never touches the cars on it. */
const afloat = (v: Vehicle) => floats(v.spec);

export function resolveContacts(w: World): void {
  // Spatial queries run synchronously. Share the three visitors for this pass
  // instead of allocating closures and captured locals for every actor.
  let a: Vehicle, A: Vehicle['body'], floor: number, roof: number;
  let hl: number, hw: number, pedestrianReach: number, c: number, s: number;
  const carContact = (b: Vehicle) => {
    if ((b.towedBy && !b.liftedEnd) || b.towedBy === a.id || a.towedBy === b.id || b.id <= a.id || flying(a) !== flying(b) || afloat(a) !== afloat(b)) return;
    // A cell can be 16 m wide. Reject distant pairs before looking up
    // elevations and allocating contact boxes. Keep inset cab geometry exact.
    if (!a.spec.fifthWheel && !b.spec.fifthWheel) {
      const limit = hl + hw + b.spec.length / 2 + b.spec.width / 2;
      if (Math.abs(A.x - b.body.x) > limit || Math.abs(A.y - b.body.y) > limit) return;
    }
    const otherFloor = w.statics.groundAt(b.body.x, b.body.y) + b.body.alt;
    if (otherFloor >= roof || floor >= otherFloor + b.spec.height) return;
    const h = obbVsObb(contactBox(a,b), contactBox(b,a));
    if (h) vehicleHit(w, a, b, h);
  };
  let path: ReturnType<typeof drivePath>;
  const pedestrianContact = (p: Ped) => {
    if (p.vehicle || p.jumpT > 0) return; // hopping peds clear the car
    if (Math.abs(p.body.x - A.x) > pedestrianReach || Math.abs(p.body.y - A.y) > pedestrianReach) return;
    const circle = { x: p.body.x, y: p.body.y, r: PED_RADIUS };
    const overlap = obbVsCircle(A.x, A.y, c, s, hl, hw, circle);
    const entry = path && !p.dead ? firstImpact(path, hl, hw, circle) : undefined;
    const h = entry ?? overlap;
    if (!h) return;
    const foot = w.statics.groundAt(p.body.x, p.body.y) + p.body.alt;
    if (foot >= roof || foot + pedTop(p.down > 0 || p.dead) <= floor) return;
    if (afloat(a) !== w.map.isWater(p.body.x, p.body.y)) return;
    // h pushes the vehicle; the ped goes the other way. Only the car's own speed toward the
    // ped counts: running into a parked car must not floor you.
    const vx = entry?.vx ?? A.vx, vy = entry?.vy ?? A.vy;
    const rel = vx * -h.nx + vy * -h.ny;
    if (overlap) { p.body.x -= overlap.nx * overlap.depth; p.body.y -= overlap.ny * overlap.depth; }
    if (p.dead) return;
    // A kid is brushed aside, never run down, and the car doesn't feel it (docs/SPRINT.md 24).
    if (untouchable(p.spec)) { p.body.vx -= h.nx * 2; p.body.vy -= h.ny * 2; return; }
    if (rel > (p.player ? 7 : 5)) {
      const driver = a.seats[0];
      if (protectedPlayer(w, p, driver)) return;
      p.body.vx = vx * 0.8 - h.nx * rel * 0.3; p.body.vy = vy * 0.8 - h.ny * rel * 0.3;
      p.down = Math.max(p.down, 1.2);
      damagePed(w, p, rel * rel * 0.32 * clamp(a.spec.mass / 1400, 0.4, 3), driver, { vehicle: true });
      A.vx *= 0.97; A.vy *= 0.97;
    } else {
      p.body.vx -= h.nx * 1.5; p.body.vy -= h.ny * 1.5;
    }
  };
  for (a of w.vehicles.values()) {
    if (a.towedBy && !a.liftedEnd) continue;
    A = a.body;
    floor = w.statics.groundAt(A.x, A.y) + A.alt;
    roof = floor + a.spec.height;
    hl = a.spec.length / 2;
    hw = a.spec.width / 2;
    const reach = hl + 7;
    w.vehHash.query(A.x, A.y, reach, carContact);
    if (flying(a)) continue;
    pedestrianReach = hl + hw + PED_RADIUS;
    path = drivePath(a, w.time);
    if (path) {
      let extra = 0;
      for (let i = 0; i < path.count; i++) {
        const q = path.steps[i];
        extra = Math.max(extra, Math.abs(q.x - A.x), Math.abs(q.y - A.y));
      }
      pedestrianReach += extra;
    }
    c = Math.cos(A.angle);
    s = Math.sin(A.angle);
    w.pedHash.query(A.x, A.y, pedestrianReach, pedestrianContact);
    if (path) path.count = 0;
  }
  // Peds push each other apart.
  let p: Ped;
  const separate = (o: Ped) => {
    if (o.id <= p.id || o.dead || o.vehicle) return;
    const dx = o.body.x - p.body.x, dy = o.body.y - p.body.y;
    const d2 = dx * dx + dy * dy, min = PED_RADIUS * 2;
    if (d2 >= min * min) return;
    const d = Math.sqrt(d2), overlap = min - d;
    // Spawning at an identical position has no separation normal.
    const nx = d > 0 ? dx / d : Math.cos(p.body.angle + Math.PI / 2);
    const ny = d > 0 ? dy / d : Math.sin(p.body.angle + Math.PI / 2);
    // A player's own screen predicts where they walk but not this shove, so a passer-by bumping
    // them is a nudge out of nowhere when the snapshot lands: the passer-by gives way instead.
    // Two players (or two passers-by) share it.
    const pp = !!p.player, op = !!o.player;
    const mine = pp === op ? overlap / 2 : pp ? 0 : overlap, theirs = overlap - mine;
    p.body.x -= nx * mine; p.body.y -= ny * mine;
    o.body.x += nx * theirs; o.body.y += ny * theirs;
    w.statics.resolveCircle(p.body, PED_RADIUS);
    w.statics.resolveCircle(o.body, PED_RADIUS);
  };
  for (p of w.peds.values()) {
    if (!p.vehicle && !p.dead) w.pedHash.query(p.body.x, p.body.y, 1, separate);
  }
}

function vehicleHit(w: World, a: Vehicle, b: Vehicle, h: Hit): void {
  // The same bump a player's own car is predicted with (shared/sim/dynamic.ts). A wheel lift holds
  // its car to the rig: that end doesn't give way, the other vehicle takes it all. Each at its tuned
  // weight (armor's heavy: shared/sim/tuning.ts).
  const sa = tunedSpec(a.spec, a.mods), sb = tunedSpec(b.spec, b.mods);
  const impact = bump(a.body, sa, b.body, sb, h, afloat(a), !!(a.liftedEnd || a.wheelLoad), !!(b.liftedEnd || b.wheelLoad));
  if (impact <= 0) return;
  const [ma, mb] = bumpMasses(sa, sb);
  if (impact > RULES.crashSafe) {
    const base = (impact - RULES.crashSafe) * RULES.crashDamage;
    const da = a.seats[0], db = b.seats[0];
    // Each takes the dent on the side facing the other (the normal points from b toward a).
    damageVehicle(w, a, base * clamp(mb / ma, 0.15, 4) * (b.spec.crushes ? 4 : 1), db, { x: a.body.x - h.nx * 50, y: a.body.y - h.ny * 50 });
    damageVehicle(w, b, base * clamp(ma / mb, 0.15, 4) * (a.spec.crushes ? 4 : 1), da, { x: b.body.x + h.nx * 50, y: b.body.y + h.ny * 50 });
    // Metal on metal strikes sparks (a horse or a wagon doesn't: shared/materials.ts).
    if (impact > 8 && materialOf(a.spec).dents && materialOf(b.spec).dents) w.emit(FX.Spark, Math.round((a.body.x + b.body.x) / 2), Math.round((a.body.y + b.body.y) / 2));
    for (const v of [a, b]) {
      v.seats.forEach((sid, seat) => {
        const occ = sid ? w.peds.get(sid) : undefined;
        if (occ && impact > 14) damagePed(w, occ, (impact - 14) * (exposed(v.spec, seat) ? 6 : 1.5), v === a ? db : da, { vehicle: true });
      });
    }
  }
}
