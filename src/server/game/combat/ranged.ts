import { historicalExposure, rewindAge } from './hitHistory';
// Ranged impacts and directed flame; fire.ts owns trigger timing, ammunition and launch origin.
import { clamp, r2 } from '../../../shared/math';
import type { WeaponSpec } from '../../../shared/packs';
import { materialOf } from '../../../shared/materials';
import { isArmored } from '../../../shared/garage';
import { FX, HIT } from '../../../shared/protocol';
import { bedSpot, exposed } from '../../../shared/sim/truckBed';
import { pedTop, shotRay, wallHit } from '../../../shared/sim/aimRay';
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

export function flame(w: World, p: Ped, x0: number, y0: number, z: number, aim: number, spec: WeaponSpec, wIndex: number, pitch = 0): void {
  const range = spec.range, z0 = z + w.statics.groundAt(p.body.x, p.body.y);
  const clear = (x: number, y: number, h: number, vehicle = 0) => {
    const t = solidHit(w, x0, y0, z0, x - x0, y - y0, h - z0, p.vehicle, vehicle);
    return t === null || t >= 1;
  };
  const dir = shotRay(aim, pitch, 1);
  // Sample the height the stream passes through on each body. A close standing target
  // can be hit at shoulder height even when its center is below the muzzle.
  const contactHeight = (x: number, y: number, foot: number, height: number, spread: number) => {
    const dx = x - x0, dy = y - y0;
    const along = dx * Math.cos(aim) + dy * Math.sin(aim);
    const z = clamp(z0 - Math.tan(pitch) * along, foot + 0.02, foot + height);
    const dz = z - z0, d = Math.hypot(dx, dy, dz);
    return d <= range && dx * dir.dx + dy * dir.dy + dz * dir.dz >= d * Math.cos(spread) ? z : null;
  };
  const endX = x0 + dir.dx * range, endY = y0 + dir.dy * range;
  w.emit(FX.Shot, r2(x0), r2(y0), r2(endX), r2(endY), wIndex, HIT.none, p.id,
    r2(z0 + dir.dz * range - w.statics.groundAt(endX, endY)), r2(z0 - w.statics.groundAt(x0, y0)));
  w.pedsNear(x0, y0, range, (o) => {
    if (o === p || o.dead || untouchable(o.spec)) return;
    const h = contactHeight(o.body.x, o.body.y, w.statics.groundAt(o.body.x, o.body.y) + o.body.alt,
      pedTop(o.down > 0) - stanceDrop(stanceOf(o)), spec.spread * 1.4);
    if (h === null || !clear(o.body.x, o.body.y, h)) return;
    const before = o.hp + o.armor;
    damagePed(w, o, spec.damage, p.id, { fire: true, weapon: wIndex, from: { x: x0, y: y0 } });
    // Protected players must not ignite just because damage was rejected.
    if (!o.dead && o.hp + o.armor < before) { o.burning = Math.max(o.burning, 3.5); o.burnOwner = p.id; }
  });
  w.vehiclesNear(x0, y0, range + 3, (v) => {
    if (v.id === p.vehicle) return;
    const h = contactHeight(v.body.x, v.body.y, w.statics.groundAt(v.body.x, v.body.y) + v.body.alt,
      v.spec.height, spec.spread * 1.6);
    if (h !== null && clear(v.body.x, v.body.y, h, v.id)) damageVehicle(w, v, spec.damage * spec.vehicleMul, p.id);
  });
  if (w.rng.chance(0.08)) {
    const d = range * w.rng.range(0.6, 1);
    const tx = x0 + dir.dx * d, ty = y0 + dir.dy * d;
    const floor = w.statics.floorAt(tx, ty), ground = w.statics.groundAt(tx, ty);
    const surface = ground + floor + 0.05;
    if (contactHeight(tx, ty, surface - 0.02, 0.02, spec.spread * 1.4) !== null && clear(tx, ty, surface))
      spawnFire(w, tx, ty, 1.8, 5, p.id, floor);
  }
}
