// Firing weapons: cooldowns, ammo and reloads; melee, hitscan, flame and projectiles.
import { DAMAGE } from '../../../shared/combatEvents';
import { attackReport, flushReport } from './reports';
import { beginReload, equipWeapon, interruptReload, tickAction } from './weaponActions';
import { shelterBlocksFire } from '../../../shared/sim/coverIntent';
import { BTN } from '../../../shared/protocol';
import { angleDiff } from '../../../shared/math';
import { WEAPONS, type WeaponSpec, weaponIndex } from '../../../shared/packs';
import { flies } from '../../../shared/sim/kinds';
import { firesFromSeat, firingArc } from '../../../shared/sim/firingArc';
import { ARM_HOLD, armAcross, armMuzzle, armsOut, leanMuzzle, leansOut, REAR } from '../../../shared/sim/leanOut';
import { FX } from '../../../shared/protocol';
import { recoilCool, recoilOf } from '../../../shared/sim/recoil';
import { rayObb } from '../../../shared/sim/dynamic';
import { projectileLife } from '../../../shared/sim/projectileFlight';
import { EYE, shotRay } from '../../../shared/sim/aimRay';
import { hasMuzzle, muzzleAt } from '../../../shared/sim/gunHold';
import { type GunStats, gunStats, heldStats } from '../../../shared/weaponParts';
import { onNoise } from '../ai/reactions';
import type { Ped, Vehicle } from '../entities';
import { crime } from '../systems/wanted';
import type { World } from '../world';
import { lobStart, nextToHand, readyThrow } from './throwing';
import { canTakeUp } from './driverGun';
import { bullets } from './gunAim';
import { leanOf } from './lean';
import { automaticPitch } from './shotTargets';
import { NO_LEAN } from '../../../shared/sim/coverLean';
import { melee, stepSwing } from './melee';
import { hitscan, flame } from './ranged';
import { clearMuzzle } from '../../../shared/sim/muzzleClear';
import { stanceDrop, stanceOf } from '../../../shared/sim/combatStance';
import { solidHit } from './shotObstacles';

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
  tickAction(p, dt);
}

/** Drops an empty gun for the best weapon that still has ammo (fists as a last resort); at the wheel,
 *  a one-handed one (combat/driverGun.ts). */
function switchFromEmpty(w: World, p: Ped): void {
  const at = p.vehicle ? w.vehicles.get(p.vehicle)?.spec : undefined;
  for (let i = p.weapons.length - 1; i >= 0; i--) {
    const h = p.weapons[i];
    if ((WEAPONS[h.w].clip === 0 || h.clip + h.ammo > 0) && canTakeUp(p, i, at, p.seat)) { equipWeapon(p, i); return; }
  }
}

/** The magazine's empty: reload from the rounds carried, or with none left change weapon. */
function emptied(w: World, p: Ped, spec: WeaponSpec): void {
  if (p.weapons[p.wi].ammo > 0) beginReload(p);
  else switchFromEmpty(w, p);
}

/** Reload on purpose (R): a fresh magazine in a gun that isn't full, from the rounds carried. The
 *  rounds left in the old one go back with the rest. */
export function reload(w: World, p: Ped): void {
  const aw = activeWeapon(w, p);
  if (!aw || aw.mounted || p.reloadT > 0) return;
  const h = p.weapons[p.wi];
  if (aw.spec.clip > 0 && h.clip < aw.spec.clip && h.ammo > 0) beginReload(p);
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
  // Deliberate shelter is not blind fire. Still advance trigger edges so holding a semi-auto
  // does not turn a blocked press into a new press when Aim is pressed.
  if (shelterBlocksFire(p.coverState ?? 0, p.aimHeld ? BTN.aim : 0)) { p.triggerPrev = p.trigger; return; }
  const prev = p.triggerPrev;
  p.triggerPrev = p.trigger;
  interruptReload(p, p.trigger && !prev);
  // A melee swing under way runs its course before anything else goes (combat/melee.ts).
  if (stepSwing(w, p)) return;
  // A player's throw goes on letting go of the trigger, held as long as they aimed (throwing.ts).
  const held = p.player || p.cook ? readyThrow(w, p, prev, p.vehicle ? undefined : WEAPONS[p.weapons[p.wi]?.w]) : -1;
  if (held === null) return;
  if (!(p.trigger || held >= 0) || p.dead || p.down > 0 || (p.stagger ?? 0) > 0 || p.fireCd > 0) return;
  const aw = activeWeapon(w, p);
  if (!aw || p.weaponAction?.kind === 'equip') return;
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
      const fromView = !p.vehicle && p.aimPitch !== undefined;
      const pitch = fromView ? p.aimPitch! : automaticPitch(w, p, origin, spec.range, true);
      const report = attackReport(w, p.id, index, DAMAGE.bullet, origin);
      for (const b of bullets(w, p, spec, aim, pitch, !!mounted, fromView)) hitscan(w, p, origin.x, origin.y, origin.z, b.yaw, spec, index, mounted?.id ?? p.vehicle, b.pitch, report);
      flushReport(w, report);
      break;
    }
    case 'flame': {
      const pitch = (!p.vehicle ? p.aimPitch : undefined) ?? automaticPitch(w, p, origin, spec.range);
      flame(w, p, origin.x, origin.y, origin.z, aim, spec, index, pitch);
      break;
    }
    case 'projectile':
    case 'thrown': launch(w, p, origin.x, origin.y, origin.z, aim, spec, index, held); break;
  }
}

function muzzle(w: World, p: Ped, mounted: Vehicle | null, spec: WeaponSpec): { x: number; y: number; z: number; angle: number } {
  const m = rawMuzzle(w, p, mounted, spec);
  // Own bodywork is intentionally ignored, but an external wall must not be skipped by a long
  // vehicle barrel or an arm reaching through it. Hand-held foot guns are clipped below.
  const v = p.vehicle ? w.vehicles.get(p.vehicle) : undefined;
  if (!v || spec.kind === 'melee') return m;
  const ground = w.statics.groundAt(p.body.x, p.body.y);
  const at = clearMuzzle(v.body.x, v.body.y, { ...m, z: m.z + ground },
    (x, y, z, dx, dy, dz) => solidHit(w, x, y, z, dx, dy, dz, v.id));
  return { ...at, z: at.z - ground, angle: m.angle };
}

function rawMuzzle(w: World, p: Ped, mounted: Vehicle | null, spec: WeaponSpec): { x: number; y: number; z: number; angle: number } {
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
    const ground = w.statics.groundAt(p.body.x, p.body.y);
    m.z += ground - stanceDrop(stanceOf(p)) - (Number(lean.hug) * EYE.hug);
    const at = clearMuzzle(x, y, m, (x0, y0, z0, dx, dy, dz) => solidHit(w, x0, y0, z0, dx, dy, dz));
    return { x: at.x, y: at.y, z: at.z - ground, angle: p.aim };
  }
  const reach = 0.4 + spec.size * 0.6;
  // Up on a roof, from the roof (over its parapet, and walls lower than it).
  return { x: x + Math.cos(p.aim) * reach, y: y + Math.sin(p.aim) * reach, z: p.body.alt + 1.2, angle: p.aim };
}

export function rayVehicle(x0: number, y0: number, dx: number, dy: number, v: Vehicle): number | null {
  const b = v.body;
  return rayObb(x0, y0, dx, dy, { x: b.x, y: b.y, angle: b.angle, hl: v.spec.length / 2, hw: v.spec.width / 2 });
}

/** `held`: a thrown one, how long it was readied (s; -1 thrown on the pull), off its fuse. */
function launch(w: World, p: Ped, x: number, y: number, z: number, angle: number, spec: WeaponSpec, wIndex: number, held = -1): void {
  const pr = spec.projectile!;
  const id = w.id();
  if (spec.kind === 'thrown' && pr.arc) {
    // Lobbed from the hand as far as was asked (throwing.ts, shared/sim/lob.ts); a molotov flies
    // till it breaks, a grenade till its fuse runs out.
    const s = lobStart(w, p, x, y, angle, spec, held, z);
    w.projectiles.set(id, { id, kind: 'proj', weapon: wIndex, owner: p.id, ...s, launchVehicle: p.vehicle, angle, life: pr.fuse ? s.fuse + 1 : 8 });
  } else {
    const mount = p.vehicle && spec.vehicleOnly ? w.vehicles.get(p.vehicle) : undefined;
    const groundPitch = mount && flies(mount.spec) ? Math.atan2(z, spec.range * 0.6) : 0;
    const fallback = pr.arc ? -Math.atan(9.8 * spec.range * 0.8 / (2 * pr.speed ** 2))
      : automaticPitch(w, p, { x, y, z, angle }, spec.range, false, groundPitch);
    const pitch = !p.vehicle && p.aimPitch !== undefined ? p.aimPitch : fallback;
    const v = shotRay(angle, pitch, pr.speed);
    // Height is relative to terrain beneath the projectile, not the shooter's old floor.
    const launchZ = z + w.statics.groundAt(p.body.x, p.body.y) - w.statics.groundAt(x, y);
    w.projectiles.set(id, { id, kind: 'proj', weapon: wIndex, owner: p.id, launchVehicle: p.vehicle,
      x, y, z: launchZ, vx: v.dx, vy: v.dy, vz: v.dz, angle,
      life: projectileLife(spec), fuse: pr.fuse ?? 0 });
  }
  const released = w.projectiles.get(id)!;
  w.emit(FX.Throw, p.id, wIndex, released.x, released.y, released.z, angle);
}
