// Free aim at eye level (first person, and the chase view on foot): the gun points where the middle
// of the view does, up and down as well as around. The camera's line finds what's there; the shot,
// from the gun's muzzle as the server fires it (server combat/fire.ts), is turned to hit that point; and
// the crosshair goes where the gun's line really lands (on a low wall in front of the gun the camera
// sees over, say), by the same tests as the server's hit check (shared/sim/aimRay.ts).
import * as THREE from 'three';
import { projectileLife, stepStraight } from '../../shared/sim/projectileFlight';
import { flightWorld } from '../../shared/sim/flightTrace';
import { stepLob } from '../../shared/sim/lob';
import { angleDiff } from '../../shared/math';
import { WEAPONS } from '../../shared/packs';
import { AIM_PITCH, EYE, hitBox, shotRay, wallHit } from '../../shared/sim/aimRay';
import { REGION, type HitRegion } from '../../shared/sim/hitRegions';
import type { CombatPose } from '../../shared/sim/combatPose';
import { planarPitch, targetPoint, traceShot, type ShotTarget } from '../../shared/sim/combatTrace';
import { viewShotTargets } from './shotTargets';
import { stanceDrop } from '../../shared/sim/combatStance';
import { clearMuzzle } from '../../shared/sim/muzzleClear';
import { coverLean, NO_LEAN } from '../../shared/sim/coverLean';
import { muzzleAt } from '../../shared/sim/gunHold';
import { type Obb, rayObb } from '../../shared/sim/dynamic';
import type { StaticWorld } from '../../shared/world/collision';
import type { EntityStore } from '../net/entities';

/** How far past you the camera's line looks for what's under the crosshair (m). */
const LOOK = 300;
/** Closer than this to the gun (m, along the ground), a point can't be aimed at from it: the gun
 *  goes the way you look. */
const NEAR = 1;
/** How high cover's looked for, over your floor (m: server combat/lean.ts), and the chase camera's
 *  line is taken from level with you. */
const GUN_H = 1.2;
/** The aim help's pick is whoever's this close (rad) to the way it turned you. */
const HELPED = 0.03;

/** You, aiming: where you stand (the server's coordinates), your floor's height and your ped; how
 *  far the scene has you moved from there (upstairs, over a building) and raised over the true
 *  ground (StaticWorld.groundAt: an upper floor's height). Heights here are true heights, the hills
 *  included, as in shared/sim/aimRay.ts. */
export interface AimFrom {
  x: number; y: number; alt: number; pid: number;
  ox: number; oy: number; oh: number;
  /** The gun in your hands (weapon index); aiming steady (Aim held), leaning out past cover; down
   *  its sights (Aim held: how a handgun's held up, shared/sim/gunHold.ts). */
  weapon: number; crouched?: boolean; pose?: CombatPose; steady: boolean; sight: boolean; cars: Obb[];
}

/** The way the gun points (rad: yaw, and pitch + down) and where its shot lands (in the scene). */
export interface Aim { yaw: number; pitch: number; x: number; y: number; h: number }

export class FreeAim {
  /** This frame's aim; null when not aiming freely (top-down, in a vehicle, no gun out). */
  aim: Aim | null = null;
  /** Top-down preview only: never sent as an eye-level aim or used to suppress server recoil. */
  top: Aim | null = null;
  private targets: ShotTarget[] = [];
  private from: AimFrom | null = null;
  private pos = new THREE.Vector3();
  private dir = new THREE.Vector3();

  constructor(private statics: StaticWorld, private store: EntityStore) {}

  /** One frame, with the camera just placed (before a shot's kick moves it). */
  frame(cam: THREE.Camera, from: AimFrom | null): void {
    this.from = from; this.top = null;
    this.targets = from ? viewShotTargets(this.store, this.statics, from.pid) : [];
    const spec = from ? WEAPONS[from.weapon] : undefined;
    if (!from || spec?.kind !== 'hitscan' && spec?.kind !== 'projectile' && spec?.kind !== 'flame') { this.aim = null; return; }
    cam.getWorldPosition(this.pos);
    cam.getWorldDirection(this.dir);
    // The camera's line, in the server's coordinates (the scene is x, up, y).
    const cx = this.pos.x - from.ox, cy = this.pos.z - from.oy, cz = this.pos.y - from.oh;
    const dx = this.dir.x, dy = this.dir.z, dz = this.dir.y;
    // From level with you (a chase camera's behind you: nobody back there is in the way).
    const chest = this.statics.groundAt(from.x, from.y) + from.alt + GUN_H - stanceDrop(from.pose?.crouch ?? from.crouched);
    const s = Math.max(0, (from.x - cx) * dx + (from.y - cy) * dy + (chest - cz) * dz);
    const x0 = cx + dx * s, y0 = cy + dy * s, z0 = cz + dz * s;
    const t = this.first(x0, y0, z0, dx * LOOK, dy * LOOK, dz * LOOK, from.pid);
    const look = Math.atan2(dy, dx), lookPitch = Math.asin(Math.max(-1, Math.min(1, -dz)));
    this.aim = this.toward(x0 + dx * LOOK * t, y0 + dy * LOOK * t, z0 + dz * LOOK * t, look, lookPitch);
  }

  /** The aim onto someone the pad's aim help picked, `yaw` from you (game/aimAssist.ts): at their
   *  middle. Null when nobody's that way. */
  assisted(yaw: number): Aim | null {
    const f = this.from;
    if (!f || !this.aim) return null;
    let best: { x: number; y: number; z: number } | null = null, bd = Infinity;
    for (const target of this.targets) {
      if (target.kind !== 'ped') continue;
      const point = targetPoint(target), d = Math.hypot(point.x - f.x, point.y - f.y);
      if (d >= bd || Math.abs(angleDiff(yaw, Math.atan2(point.y - f.y, point.x - f.x))) > HELPED) continue;
      bd = d; best = point;
    }
    return best ? this.toward(best.x, best.y, best.z, yaw, this.aim.pitch) : null;
  }

  /** Aiming from above selects height along the existing yaw; the ordinary ray still hits cover. */
  planar(from: AimFrom, yaw: number, region: HitRegion = REGION.body, assist = true): void {
    this.from = from; this.top = null;
    const spec = WEAPONS[from.weapon];
    if (spec?.kind !== 'hitscan' && spec?.kind !== 'projectile') return;
    this.targets = viewShotTargets(this.store, this.statics, from.pid);
    const m = this.muzzle(yaw), pitch = assist || region !== REGION.body ? planarPitch(m.x, m.y, m.z, yaw, spec.range, this.targets, region) : 0;
    const elevation = spec.projectile?.arc ? -Math.atan(9.8 * spec.range * 0.8 / (2 * spec.projectile.speed ** 2)) : pitch;
    this.top = this.landing(m, yaw, elevation);
  }

  /** Turns the gun onto the point (x, y, z), then finds where its shot really lands. `look`,
   *  `lookPitch`: the way to point when the point's too close to the gun to aim at. */
  private toward(x: number, y: number, z: number, look: number, lookPitch: number): Aim {
    let yaw = look, pitch = lookPitch, m = this.muzzle(yaw);
    // The muzzle's out ahead of you, the way you aim: twice round settles it.
    for (let k = 0; k < 2; k++) {
      const hx = x - m.x, hy = y - m.y, run = Math.hypot(hx, hy);
      if (run < NEAR || hx * Math.cos(look) + hy * Math.sin(look) <= 0) { yaw = look; pitch = lookPitch; }
      else { yaw = Math.atan2(hy, hx); pitch = Math.atan2(m.z - z, run); }
      m = this.muzzle(yaw);
    }
    pitch = Math.max(-AIM_PITCH, Math.min(AIM_PITCH, pitch));
    // Sent to the server to a thousandth (game.ts), so aimed with that.
    yaw = Math.round(yaw * 1000) / 1000; pitch = Math.round(pitch * 1000) / 1000;
    m = this.muzzle(yaw);
    return this.landing(m, yaw, pitch);
  }

  /** Where the server fires from aiming along `yaw`: your gun's muzzle, held up (combat/fire.ts
   *  `muzzle`, shared/sim/gunHold.ts), out past cover you're leaning around (combat/lean.ts). */
  private muzzle(yaw: number): { x: number; y: number; z: number } {
    const f = this.from!;
    const z = f.alt + GUN_H - stanceDrop(f.pose?.crouch ?? f.crouched);
    const lean = f.pose ?? (f.steady ? coverLean(f.x, f.y, yaw, (x0, y0, x1, y1) =>
      !!this.statics.raycast(x0, y0, x1, y1, z) || f.cars.some((o) => rayObb(x0, y0, x1 - x0, y1 - y0, o) !== null)) : NO_LEAN);
    const x = f.x - Math.sin(yaw) * lean.side, y = f.y + Math.cos(yaw) * lean.side;
    const m = muzzleAt(WEAPONS[f.weapon], f.sight, x, y, f.alt, yaw);
    m.z += this.statics.groundAt(f.x, f.y) - stanceDrop(f.pose?.crouch ?? f.crouched) - (Number(lean.hug) * EYE.hug);
    return clearMuzzle(x, y, m, (x0, y0, z0, dx, dy, dz) => this.solid(x0, y0, z0, dx, dy, dz));
  }

  private landing(m: { x: number; y: number; z: number }, yaw: number, pitch: number): Aim {
    const f = this.from!, spec = WEAPONS[f.weapon];
    const r = shotRay(yaw, pitch, spec.range);
    if (spec.kind !== 'projectile') {
      const t = this.first(m.x, m.y, m.z, r.dx, r.dy, r.dz, f.pid);
      return { yaw, pitch, x: m.x + r.dx * t + f.ox, y: m.y + r.dy * t + f.oy, h: m.z + r.dz * t + f.oh };
    }
    const pr = spec.projectile!, v = shotRay(yaw, pitch, pr.speed);
    const b = { x: m.x, y: m.y, z: m.z - this.statics.groundAt(m.x, m.y), vx: v.dx, vy: v.dy, vz: v.dz };
    const world = flightWorld(this.statics, () => this.targets);
    const duration = Math.min(pr.fuse || Infinity, projectileLife(spec));
    if (!pr.arc) stepStraight(b, duration, this.statics, this.targets);
    else for (let t = 0; t < duration - 1e-9;) {
      const dt = Math.min(1 / 30, duration - t); t += dt;
      if (stepLob(b, dt, world) && pr.fire) break;
    }
    return { yaw, pitch, x: b.x + f.ox, y: b.y + f.oy, h: b.z + this.statics.groundAt(b.x, b.y) + f.oh };
  }

  private solid(x: number, y: number, z: number, dx: number, dy: number, dz: number): number | null {
    let t = wallHit(this.statics, x, y, z, dx, dy, dz);
    for (const e of this.targets) {
      if (e.kind !== 'vehicle') continue;
      const h = hitBox(x, y, z, dx, dy, dz, e.box, e.bottom, e.top);
      if (h !== null && (t === null || h < t)) t = h;
    }
    return t;
  }

  private first(x: number, y: number, z: number, dx: number, dy: number, dz: number, _me: number): number {
    return traceShot({ x, y, z, dx, dy, dz }, wallHit(this.statics, x, y, z, dx, dy, dz), this.targets).t;
  }
}
