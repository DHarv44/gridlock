// Firing weapons: cooldowns, ammo and reloads; melee, hitscan, flame and projectiles.
import { angleDiff, r2 } from '../../../shared/math';
import { VEHICLES, WEAPONS, type WeaponSpec, weaponIndex } from '../../../shared/packs';
import { flies } from '../../../shared/sim/kinds';
import { materialOf } from '../../../shared/materials';
import { isArmored } from '../../../shared/garage';
import { firesFromSeat, firingArc } from '../../../shared/sim/firingArc';
import { ARM_HOLD, armAcross, armMuzzle, armsOut, leanMuzzle, leansOut, REAR } from '../../../shared/sim/leanOut';
import { FX, HIT } from '../../../shared/protocol';
import { recoilCool, recoilOf } from '../../../shared/sim/recoil';
import { bedSpot, exposed } from '../../../shared/sim/truckBed';
import { rayCircle } from '../../../shared/world/collision';
import { rayObb } from '../../../shared/sim/dynamic';
import { EYE, hitBox, hitCylinder, pedTop, shotRay, wallHit } from '../../../shared/sim/aimRay';
import { hasMuzzle, muzzleAt } from '../../../shared/sim/gunHold';
import { type GunStats, gunStats, heldStats } from '../../../shared/weaponParts';
import { onNoise } from '../ai/reactions';
import { untouchable } from '../../../shared/kids';
import type { Ped, Vehicle } from '../entities';
import { crime } from '../systems/wanted';
import type { World } from '../world';
import { damagePed, damageVehicle, spawnFire } from './damage';
import { lobStart, nextToHand, readyThrow } from './throwing';
import { canTakeUp } from './driverGun';
import { bullets } from './gunAim';
import { leanOf } from './lean';
import { NO_LEAN } from '../../../shared/sim/coverLean';
import { melee, stepSwing } from './melee';

/** An NPC's missing share (1 - accuracy) aims each pull of the trigger up to this far off (rad);
 *  how their shots then stray is combat/gunAim.ts. */
const NPC_AIM_ERR = 0.06;

const vehicleWeaponIds = new Map<string, number>();
const vw = (id: string) => {
  let i = vehicleWeaponIds.get(id);
  if (i === undefined) { i = weaponIndex(id); vehicleWeaponIds.set(id, i); }
  return i;
};

/** Ticks cooldown and reload timers. */
export function tickWeapon(p: Ped, dt: number): void {
  p.fireCd = Math.max(0, p.fireCd - dt);
  // The aim settles back from its recoil at the gun in hand's own rate (shared/sim/recoil.ts).
  if (p.recoil) { const h = p.weapons[p.wi]; recoilCool(p.recoil, recoilOf(h ? heldStats(h) : WEAPONS[0]), dt); }
  if (p.reloadT > 0) {
    p.reloadT -= dt;
    if (p.reloadT <= 0) {
      p.reloadT = 0;
      const h = p.weapons[p.wi];
      if (h) {
        const need = heldStats(h).clip - h.clip;
        const take = Math.min(need, h.ammo);
        h.clip += take;
        h.ammo -= take;
      }
    }
  }
}

/** Drops an empty gun for the best weapon that still has ammo (fists as a last resort); at the wheel,
 *  a one-handed one (combat/driverGun.ts). */
function switchFromEmpty(w: World, p: Ped): void {
  const at = p.vehicle ? w.vehicles.get(p.vehicle)?.spec : undefined;
  for (let i = p.weapons.length - 1; i >= 0; i--) {
    const h = p.weapons[i];
    if ((WEAPONS[h.w].clip === 0 || h.clip + h.ammo > 0) && canTakeUp(p, i, at, p.seat)) { p.wi = i; return; }
  }
}

/** The magazine's empty: reload from the rounds carried, or with none left change weapon. */
function emptied(w: World, p: Ped, spec: WeaponSpec): void {
  if (p.weapons[p.wi].ammo > 0) p.reloadT = spec.reload;
  else switchFromEmpty(w, p);
}

/** Reload on purpose (R): a fresh magazine in a gun that isn't full, from the rounds carried. The
 *  rounds left in the old one go back with the rest. */
export function reload(w: World, p: Ped): void {
  const aw = activeWeapon(w, p);
  if (!aw || aw.mounted || p.reloadT > 0) return;
  const h = p.weapons[p.wi];
  if (aw.spec.clip > 0 && h.clip < aw.spec.clip && h.ammo > 0) p.reloadT = aw.spec.reload;
}

/** The weapon a ped would fire right now (vehicle-mounted when driving an armed vehicle), with the
 *  parts fitted to it (shared/weaponParts.ts). */
export function activeWeapon(w: World, p: Ped): { spec: GunStats; index: number; mounted: Vehicle | null } | null {
  if (p.vehicle) {
    const v = w.vehicles.get(p.vehicle);
    if (!v) return null;
    if (p.seat === 0 && v.spec.weapons?.length) {
      const id = v.spec.weapons[v.vw % v.spec.weapons.length];
      const index = vw(id);
      return { spec: gunStats(index), index, mounted: v };
    }
    const h = p.weapons[p.wi];
    if (!h || !firesFromSeat(WEAPONS[h.w], p.seat, v.spec)) return null;
    return { spec: heldStats(h), index: h.w, mounted: null };
  }
  const h = p.weapons[p.wi];
  return h ? { spec: heldStats(h), index: h.w, mounted: null } : null;
}

/** Fires if the trigger is held and the weapon is ready. */
export function tryFire(w: World, p: Ped): void {
  const prev = p.triggerPrev;
  p.triggerPrev = p.trigger;
  // A melee swing under way runs its course before anything else goes (combat/melee.ts).
  if (stepSwing(w, p)) return;
  // A player's throw goes on letting go of the trigger, held as long as they aimed (throwing.ts).
  const held = p.player || p.cook ? readyThrow(w, p, prev, p.vehicle ? undefined : WEAPONS[p.weapons[p.wi]?.w]) : -1;
  if (held === null) return;
  if (!(p.trigger || held >= 0) || p.dead || p.down > 0 || (p.stagger ?? 0) > 0 || p.fireCd > 0) return;
  const aw = activeWeapon(w, p);
  if (!aw) return;
  const { spec, index, mounted } = aw;
  if (!spec.auto && prev && held < 0) return;
  // A player swings once a press (held, the swing's a heavy one, not another).
  if (spec.kind === 'melee' && p.player && prev) return;
  // A hand weapon from a vehicle: not behind you (shared/sim/firingArc.ts; a little slack for the
  // heading moving on since the client aimed).
  if (!mounted && p.vehicle) {
    const v = w.vehicles.get(p.vehicle);
    if (v && !flies(v.spec) && Math.abs(angleDiff(v.body.angle, p.aim)) > firingArc(v.spec, p.seat > 0) + 0.1) return;
  }
  if (!mounted && spec.clip > 0) {
    // Fire the magazine dry, then a fresh one goes in (the gun's reload time, nothing fired till
    // it's in); out of rounds altogether, on to another weapon.
    const h = p.weapons[p.wi];
    if (p.reloadT > 0) return;
    if (h.clip <= 0) { emptied(w, p, spec); return; }
    h.clip--;
    // Thrown: the next one's straight to hand, no reload (throwing.ts).
    if (spec.kind === 'thrown') { if (!nextToHand(p)) switchFromEmpty(w, p); }
    else if (h.clip === 0) emptied(w, p, spec);
  }
  p.fireCd = 1 / spec.rate;
  // At the wheel, the arm's out of the window with the gun till a moment after the last shot.
  const car = p.vehicle ? w.vehicles.get(p.vehicle) : undefined;
  if (car && !mounted && armsOut(car.spec, p.seat)) p.armUntil = w.time + ARM_HOLD[0] + w.rng.next() * (ARM_HOLD[1] - ARM_HOLD[0]);

  const origin = muzzle(w, p, mounted, spec);
  // A suppressor's shot is heard and noticed closer in (its `noise`).
  if (spec.kind !== 'melee' && p.player) crime(w, p, 'gunfire', origin.x, origin.y, spec.noise);
  if (spec.kind !== 'melee') onNoise(w, origin.x, origin.y, (spec.kind === 'flame' ? 20 : 45) * spec.noise, p.id, false);

  // NPCs miss as their archetype's `accuracy` says: each pull of the trigger is aimed a little off
  // (all of a shotgun's pellets with it), and their shots stray more (combat/gunAim.ts). A perfect
  // shot (accuracy 1) is as good as a player.
  const miss = p.player ? 0 : 1 - p.spec.accuracy;
  const aim = origin.angle + (spec.kind === 'melee' ? 0 : (w.rng.next() - 0.5) * 2 * NPC_AIM_ERR * miss);
  switch (spec.kind) {
    case 'melee': melee(w, p, spec, aim, index); break;
    case 'hitscan': {
      // Aimed freely at eye level, up or down as well (shared/sim/aimRay.ts); each bullet in the
      // gun's cone, with its recoil (combat/gunAim.ts).
      const pitch = p.vehicle ? undefined : p.aimPitch;
      for (const b of bullets(w, p, spec, aim, pitch, !!mounted)) hitscan(w, p, origin.x, origin.y, origin.z, b.yaw, spec, index, mounted?.id ?? p.vehicle, b.pitch);
      break;
    }
    case 'flame': flame(w, p, origin.x, origin.y, aim, spec, index); break;
    case 'projectile':
    case 'thrown': launch(w, p, origin.x, origin.y, origin.z, aim, spec, index, held); break;
  }
}

function muzzle(w: World, p: Ped, mounted: Vehicle | null, spec: WeaponSpec): { x: number; y: number; z: number; angle: number } {
  if (p.vehicle) {
    const v = w.vehicles.get(p.vehicle)!;
    const b = v.body;
    if (mounted) {
      const isHeli = flies(mounted.spec);
      // Helicopter guns fire within a cone around the nose; turrets use their own angle.
      const angle = isHeli ? b.angle + Math.max(-0.5, Math.min(0.5, angleDiff(b.angle, p.aim))) : mounted.turret;
      const reach = isHeli ? mounted.spec.length * 0.45 : mounted.spec.length * 0.55;
      return { x: b.x + Math.cos(angle) * reach, y: b.y + Math.sin(angle) * reach, z: Math.max(1.2, b.alt), angle };
    }
    // A passenger leans out of the window they aim from (or kneels up to the back one): from the gun
    // out there (shared/sim/leanOut.ts, as every client draws them).
    if (leansOut(v.spec, p.seat)) return { ...leanMuzzle(v.spec, p.seat, b.x, b.y, b.alt, b.angle, p.aim, spec), angle: p.aim };
    // The driver: an arm out of their window, the gun in that hand, the other on the wheel; aimed
    // over to the far side, the arm across the passenger's seat (systems/players.ts keeps which).
    if (armsOut(v.spec, p.seat)) {
      const across = p.armAcross ?? armAcross(v.spec, angleDiff(b.angle, p.aim), undefined);
      return { ...armMuzzle(v.spec, b.x, b.y, b.alt, b.angle, p.aim, spec, across), angle: p.aim };
    }
    // Astride (a bike, a horse) or flying: out to the side, or twisted around, out of the back.
    const d = angleDiff(b.angle, p.aim);
    if (Math.abs(d) > REAR) {
      const back = v.spec.length / 2 + 0.3;
      return { x: b.x - Math.cos(b.angle) * back, y: b.y - Math.sin(b.angle) * back, z: Math.max(1.2, b.alt), angle: p.aim };
    }
    const off = v.spec.width / 2 + 0.3;
    const side = d > 0 ? 1 : -1;
    return { x: b.x - Math.sin(b.angle) * off * side, y: b.y + Math.cos(b.angle) * off * side, z: Math.max(1.2, b.alt), angle: p.aim };
  }
  // Leaning out past a wall or a car you're up against (combat/lean.ts): from out there.
  const lean = spec.kind === 'melee' ? NO_LEAN : leanOf(w, p);
  const x = p.body.x - Math.sin(p.aim) * lean.side, y = p.body.y + Math.cos(p.aim) * lean.side;
  // A gun fires from its muzzle, held up as it's drawn (shared/sim/gunHold.ts): a handgun aimed down
  // the sights by a player holding Aim or anyone else firing (systems/snapshot.ts PF.sight), else
  // out at arm's length. Aimed at eye level it's turned at what the crosshair's on (client
  // game/freeAim.ts), so it lands there unless something's between the gun and it.
  if (hasMuzzle(spec)) {
    const m = muzzleAt(spec, !!p.aimHeld || !p.player, x, y, p.body.alt, p.aim);
    return { x: m.x, y: m.y, z: m.z - (lean.hug ? EYE.hug : 0), angle: p.aim };
  }
  const reach = 0.4 + spec.size * 0.6;
  // Up on a roof, from the roof (over its parapet, and walls lower than it).
  return { x: x + Math.cos(p.aim) * reach, y: y + Math.sin(p.aim) * reach, z: p.body.alt + 1.2, angle: p.aim };
}

export function rayVehicle(x0: number, y0: number, dx: number, dy: number, v: Vehicle): number | null {
  const b = v.body;
  return rayObb(x0, y0, dx, dy, { x: b.x, y: b.y, angle: b.angle, hl: v.spec.length / 2, hw: v.spec.width / 2 });
}

/** `pitch`: aimed freely at eye level (rad, + down), the shot runs up or down that way and hits only
 *  what's at the height it passes (shared/sim/aimRay.ts, the client's crosshair the same); otherwise
 *  it's level, everyone in its line at any height. */
function hitscan(w: World, p: Ped, x0: number, y0: number, z: number, angle: number, spec: WeaponSpec, wIndex: number, ownVeh: number, pitch?: number): void {
  const ray = pitch === undefined ? null : shotRay(angle, pitch, spec.range);
  const dx = ray ? ray.dx : Math.cos(angle) * spec.range, dy = ray ? ray.dy : Math.sin(angle) * spec.range, dz = ray ? ray.dz : 0;
  // Aimed freely, a straight line over hills: true heights, the ground's own included (aimRay.ts),
  // from the gun's height over the ground where you stand (the client's crosshair the same).
  const ground = (x: number, y: number) => w.statics.groundAt(x, y);
  const z0 = ray ? z + ground(p.body.x, p.body.y) : z;
  // From the air, aimed down past what's under the gun; on foot (a roof too), level.
  const wallT = ray ? wallHit(w.statics, x0, y0, z0, dx, dy, dz)
    : w.statics.raycast(x0, y0, x0 + dx, y0 + dy, p.vehicle ? (z > 4 ? z - 2 : 1.2) : z)?.t ?? null;
  let t = wallT ?? 1;
  let hitPed: Ped | null = null, hitVeh: Vehicle | null = null;
  const mx = x0 + dx / 2, my = y0 + dy / 2, rr = Math.hypot(dx, dy) / 2 + 2;
  w.pedHash.query(mx, my, rr, (o) => {
    // (A kid isn't hit: the shot goes on past them, shared/kids.ts.)
    if (o === p || o.dead || untouchable(o.spec)) return;
    const down = o.down > 0, r = down ? 0.3 : 0.45, b = o.body;
    const foot = ray ? ground(b.x, b.y) + b.alt : 0;
    const ht = ray ? hitCylinder(x0, y0, z0, dx, dy, dz, b.x, b.y, r, foot, foot + pedTop(down))
      : rayCircle(x0, y0, dx, dy, b.x, b.y, r)?.t ?? null;
    if (ht !== null && ht < t) { t = ht; hitPed = o; hitVeh = null; }
  });
  w.vehHash.query(mx, my, rr + 8, (v) => {
    if (v.id === ownVeh) return;
    const b = v.body;
    const floor = ray ? ground(b.x, b.y) + b.alt : 0;
    const ht = ray ? hitBox(x0, y0, z0, dx, dy, dz, { x: b.x, y: b.y, angle: b.angle, hl: v.spec.length / 2, hw: v.spec.width / 2 }, floor, floor + v.spec.height)
      : rayVehicle(x0, y0, dx, dy, v);
    if (ht !== null && ht < t) { t = ht; hitVeh = v; hitPed = null; }
  });
  let hitType: number = wallT !== null && t === wallT ? HIT.wall : HIT.none;
  if (hitPed) {
    damagePed(w, hitPed, spec.damage, p.id);
    hitType = HIT.flesh;
  } else if (hitVeh) {
    const v = hitVeh as Vehicle;
    // Sparks off metal, dust off wood, blood from a horse (shared/materials.ts).
    const mat = materialOf(v.spec);
    hitType = mat.hit;
    if (mat.bleeds) w.emit(FX.Blood, r2(x0 + dx * t), r2(y0 + dy * t));
    damageVehicle(w, v, spec.damage * spec.vehicleMul, p.id, { x: x0, y: y0 }, true);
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
      if (occ && w.rng.chance(exposed(v.spec, seat) ? 0.6 : 0.18)) damagePed(w, occ, spec.damage * 0.7, p.id);
    });
  }
  // The shooter goes along so the tracer can leave their gun as it's drawn (the hit line itself
  // runs from its muzzle as the server holds it), and how high over the ground the shot ended and
  // started, for the tracer when the gun isn't drawn (level: both the gun's height).
  const x1 = x0 + dx * t, y1 = y0 + dy * t;
  if (ray) w.emit(FX.Shot, r2(x0), r2(y0), r2(x1), r2(y1), wIndex, hitType, p.id, r2(z0 + dz * t - ground(x1, y1)), r2(z0 - ground(x0, y0)));
  else w.emit(FX.Shot, r2(x0), r2(y0), r2(x1), r2(y1), wIndex, hitType, p.id, r2(z), r2(z));
}

function flame(w: World, p: Ped, x0: number, y0: number, aim: number, spec: WeaponSpec, wIndex: number): void {
  const range = spec.range;
  w.emit(FX.Shot, r2(x0), r2(y0), r2(x0 + Math.cos(aim) * range), r2(y0 + Math.sin(aim) * range), wIndex, HIT.none, p.id);
  w.pedsNear(x0, y0, range, (o) => {
    if (o === p || o.dead || untouchable(o.spec)) return;
    const ang = Math.atan2(o.body.y - y0, o.body.x - x0);
    if (Math.abs(angleDiff(aim, ang)) > spec.spread * 1.4) return;
    o.burning = Math.max(o.burning, 3.5);
    damagePed(w, o, spec.damage, p.id, { fire: true });
  });
  w.vehiclesNear(x0, y0, range + 3, (v) => {
    if (v.id === p.vehicle) return;
    const ang = Math.atan2(v.body.y - y0, v.body.x - x0);
    if (Math.abs(angleDiff(aim, ang)) > spec.spread * 1.6) return;
    damageVehicle(w, v, spec.damage * spec.vehicleMul, p.id);
  });
  if (w.rng.chance(0.08)) {
    const d = range * w.rng.range(0.6, 1);
    const wall = w.statics.raycast(x0, y0, x0 + Math.cos(aim) * d, y0 + Math.sin(aim) * d);
    const t = wall ? wall.t * 0.9 : 1;
    spawnFire(w, x0 + Math.cos(aim) * d * t, y0 + Math.sin(aim) * d * t, 1.8, 5, p.id);
  }
}

/** `held`: a thrown one, how long it was readied (s; -1 thrown on the pull), off its fuse. */
function launch(w: World, p: Ped, x: number, y: number, z: number, angle: number, spec: WeaponSpec, wIndex: number, held = -1): void {
  const pr = spec.projectile!;
  const id = w.id();
  if (spec.kind === 'thrown' && pr.arc) {
    // Lobbed from the hand as far as was asked (throwing.ts, shared/sim/lob.ts); a molotov flies
    // till it breaks, a grenade till its fuse runs out.
    const s = lobStart(w, p, x, y, angle, spec, held);
    w.projectiles.set(id, { id, kind: 'proj', weapon: wIndex, owner: p.id, ...s, angle, life: pr.fuse ? s.fuse + 1 : 8 });
  } else {
    // A launcher's lob lands around 80% of its range.
    const flight = pr.arc ? (spec.range * 0.8) / pr.speed : 0;
    const isHeli = p.vehicle && flies(VEHICLES[w.vehicles.get(p.vehicle)!.type]);
    const vz = pr.arc ? (9.8 * flight) / 2 : isHeli ? -z / ((spec.range * 0.6) / pr.speed) : 0;
    w.projectiles.set(id, {
      id, kind: 'proj', weapon: wIndex, owner: p.id, x, y, z: pr.arc ? 1.4 : z,
      vx: Math.cos(angle) * pr.speed, vy: Math.sin(angle) * pr.speed, vz, angle,
      life: Math.max(1, spec.range / pr.speed + 1.5), fuse: pr.fuse ?? 0,
    });
  }
  w.emit(FX.Throw, p.id, wIndex);
}
