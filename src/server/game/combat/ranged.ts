import { historicalExposure, rewindAge } from './hitHistory';
// Ranged impacts and directed flame; fire.ts owns trigger timing, ammunition and launch origin.
import { angleDiff, r2 } from '../../../shared/math';
import type { WeaponSpec } from '../../../shared/packs';
import { materialOf } from '../../../shared/materials';
import { isArmored } from '../../../shared/garage';
import { FX, HIT } from '../../../shared/protocol';
import { bedSpot, exposed } from '../../../shared/sim/truckBed';
import { shotRay, wallHit } from '../../../shared/sim/aimRay';
import { REGION } from '../../../shared/sim/hitRegions';
import { impactDamage, rangeDamageScale } from '../../../shared/sim/weaponDamage';
import { DAMAGE } from '../../../shared/combatEvents';
import { attackReport, flushReport, type AttackReport } from './reports';
import { stanceDrop, stanceOf } from '../../../shared/sim/combatStance';
import { untouchable } from '../../../shared/kids';
import type { Ped, Vehicle } from '../entities';
import type { World } from '../world';
import { damagePed, damageVehicle, spawnFire } from './damage';
import { solidHit } from './shotObstacles';
import { traceShot } from '../../../shared/sim/combatTrace';
import { shotTargets } from './shotTargets';

/** Every camera, NPC and vehicle hitscan follows the same finite 3D segment. */
export function hitscan(w: World, p: Ped, x0: number, y0: number, z: number, angle: number, spec: WeaponSpec, wIndex: number, ownVeh: number, pitch = 0, group?: AttackReport): void {
  const report = group ?? attackReport(w, p.id, wIndex, DAMAGE.bullet, { x: x0, y: y0 });
  const { dx, dy, dz } = shotRay(angle, pitch, spec.range);
  const ground = (x: number, y: number) => w.statics.groundAt(x, y);
  const z0 = z + ground(p.body.x, p.body.y);
  const wallT = wallHit(w.statics, x0, y0, z0, dx, dy, dz);
  const impact = traceShot({ x: x0, y: y0, z: z0, dx, dy, dz }, wallT, shotTargets(w, p, x0, y0, dx, dy, ownVeh, true));
  const { t, region } = impact;
  const distance = spec.range * t, scale = rangeDamageScale(spec, distance);
  const hitPed = impact.kind === 'ped' ? w.peds.get(impact.id) : undefined;
  const hitVeh = impact.kind === 'vehicle' ? w.vehicles.get(impact.id) : undefined;
  let victim = 0, dealt = 0;
  let hitType: number = impact.kind === 'wall' ? HIT.wall : HIT.none;
  if (hitPed && historicalExposure(w, p, hitPed, { x: x0, y: y0, z: z0 }, region)) {
    const on = hitPed as Ped, before = Math.max(0, on.hp) + on.armor;
    victim = on.id;
    damagePed(w, on, impactDamage(spec, region, distance), p.id, { attack: report, region });
    dealt = Math.max(0, before - Math.max(0, on.hp) - on.armor);
    hitType = HIT.flesh;
  } else if (hitVeh) {
    const v = hitVeh as Vehicle;
    // Sparks off metal, dust off wood, blood from a horse (shared/materials.ts).
    const mat = materialOf(v.spec);
    hitType = mat.hit;
    if (mat.bleeds) w.emit(FX.Blood, r2(x0 + dx * t), r2(y0 + dy * t));
    const before = Math.max(0, v.hp);
    damageVehicle(w, v, spec.damage * scale * spec.vehicleMul, p.id, { x: x0, y: y0 }, true);
    dealt = Math.max(0, before - Math.max(0, v.hp));
    // The driver feels a bullet strike even when the shooter is outside hearing range.
    const driver = w.peds.get(v.seats[0]);
    if (!v.wrecked && driver?.ai && !driver.dead && driver.spec.behaviour === 'civilian') {
      driver.ai.panicT = Math.max(driver.ai.panicT, 6);
    }
    // Bullets through glass, open tops and into a pickup's bed can reach occupants. Armor keeps
    // them off anyone in the cab, not off those riding out in the bed.
    const armored = isArmored(v.spec, v.mods);
    v.seats.forEach((sid, seat) => {
      if (armored && !bedSpot(v.spec, seat)) return;
      const occ = sid ? w.peds.get(sid) : undefined;
      if (occ && w.rng.chance(exposed(v.spec, seat) ? 0.6 : 0.18)) damagePed(w, occ, spec.damage * scale * 0.7, p.id, { attack: report, region: REGION.body });
    });
  }
  // The shooter goes along so the tracer can leave their gun as it's drawn (the hit line itself
  // runs from its muzzle as the server holds it), and how high over the ground the shot ended and
  // started, for the tracer when the gun isn't drawn (level: both the gun's height).
  const x1 = x0 + dx * t, y1 = y0 + dy * t;
  w.emit(FX.Shot, r2(x0), r2(y0), r2(x1), r2(y1), wIndex, hitType, p.id, r2(z0 + dz * t - ground(x1, y1)), r2(z0 - ground(x0, y0)), victim, region, r2(dealt), report.id, report.ack, rewindAge(w, p));
  if (!group) flushReport(w, report);
}

export function flame(w: World, p: Ped, x0: number, y0: number, z: number, aim: number, spec: WeaponSpec, wIndex: number): void {
  const range = spec.range, z0 = z + w.statics.groundAt(p.body.x, p.body.y);
  const clear = (x: number, y: number, h: number, vehicle = 0) => {
    const t = solidHit(w, x0, y0, z0, x - x0, y - y0, h - z0, p.vehicle, vehicle);
    return t === null || t >= 1;
  };
  w.emit(FX.Shot, r2(x0), r2(y0), r2(x0 + Math.cos(aim) * range), r2(y0 + Math.sin(aim) * range), wIndex, HIT.none, p.id);
  w.pedsNear(x0, y0, range, (o) => {
    if (o === p || o.dead || untouchable(o.spec)) return;
    const ang = Math.atan2(o.body.y - y0, o.body.x - x0);
    if (Math.abs(angleDiff(aim, ang)) > spec.spread * 1.4) return;
    const h = w.statics.groundAt(o.body.x, o.body.y) + o.body.alt + (o.down > 0 ? 0.3 : 1.1 - stanceDrop(stanceOf(o)));
    if (!clear(o.body.x, o.body.y, h)) return;
    const before = o.hp + o.armor;
    damagePed(w, o, spec.damage, p.id, { fire: true, weapon: wIndex, from: { x: x0, y: y0 } });
    // Protected players must not ignite just because damage was rejected.
    if (!o.dead && o.hp + o.armor < before) o.burning = Math.max(o.burning, 3.5);
  });
  w.vehiclesNear(x0, y0, range + 3, (v) => {
    if (v.id === p.vehicle) return;
    const ang = Math.atan2(v.body.y - y0, v.body.x - x0);
    if (Math.abs(angleDiff(aim, ang)) > spec.spread * 1.6) return;
    const h = w.statics.groundAt(v.body.x, v.body.y) + v.body.alt + v.spec.height * 0.5;
    if (clear(v.body.x, v.body.y, h, v.id)) damageVehicle(w, v, spec.damage * spec.vehicleMul, p.id);
  });
  if (w.rng.chance(0.08)) {
    const d = range * w.rng.range(0.6, 1);
    const wall = w.statics.raycast(x0, y0, x0 + Math.cos(aim) * d, y0 + Math.sin(aim) * d);
    const t = wall ? wall.t * 0.9 : 1;
    spawnFire(w, x0 + Math.cos(aim) * d * t, y0 + Math.sin(aim) * d * t, 1.8, 5, p.id);
  }
}
