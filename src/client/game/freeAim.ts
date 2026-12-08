// Free aim at eye level (first person, and the chase view on foot): the gun points where the middle
// of the view does, up and down as well as around. The camera's line finds what's there; the shot,
// from the gun's muzzle as the server fires it (server combat/fire.ts), is turned to hit that point; and
// the crosshair goes where the gun's line really lands (on a low wall in front of the gun the camera
// sees over, say), by the same tests as the server's hit check (shared/sim/aimRay.ts).
import * as THREE from 'three';
import { angleDiff } from '../../shared/math';
import { PEDS, VEHICLES, WEAPONS } from '../../shared/packs';
import { untouchable } from '../../shared/kids';
import { EK, PF } from '../../shared/protocol';
import { AIM_PITCH, EYE, hitBox, pedTop, shotRay, wallHit } from '../../shared/sim/aimRay';
import { hitPedRegions } from '../../shared/sim/hitRegions';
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
  weapon: number; crouched?: boolean; steady: boolean; sight: boolean; cars: Obb[];
}

/** The way the gun points (rad: yaw, and pitch + down) and where its shot lands (in the scene). */
export interface Aim { yaw: number; pitch: number; x: number; y: number; h: number }

export class FreeAim {
  /** This frame's aim; null when not aiming freely (top-down, in a vehicle, no gun out). */
  aim: Aim | null = null;
  private from: AimFrom | null = null;
  private pos = new THREE.Vector3();
  private dir = new THREE.Vector3();

  constructor(private statics: StaticWorld, private store: EntityStore) {}

  /** One frame, with the camera just placed (before a shot's kick moves it). */
  frame(cam: THREE.Camera, from: AimFrom | null): void {
    this.from = from;
    const spec = from ? WEAPONS[from.weapon] : undefined;
    if (!from || spec?.kind !== 'hitscan') { this.aim = null; return; }
    cam.getWorldPosition(this.pos);
    cam.getWorldDirection(this.dir);
    // The camera's line, in the server's coordinates (the scene is x, up, y).
    const cx = this.pos.x - from.ox, cy = this.pos.z - from.oy, cz = this.pos.y - from.oh;
    const dx = this.dir.x, dy = this.dir.z, dz = this.dir.y;
    // From level with you (a chase camera's behind you: nobody back there is in the way).
    const chest = this.statics.groundAt(from.x, from.y) + from.alt + GUN_H - stanceDrop(from.crouched);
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
    for (const e of this.store.all.values()) {
      if (e.kind !== EK.Ped || e.id === f.pid || (e.data[6] & PF.dead) || untouchable(PEDS[e.data[2]])) continue;
      const d = Math.hypot(e.x - f.x, e.y - f.y);
      if (d >= bd || Math.abs(angleDiff(yaw, Math.atan2(e.y - f.y, e.x - f.x))) > HELPED) continue;
      bd = d;
      best = { x: e.x, y: e.y, z: this.foot(e.x, e.y, e.data[6]) + (pedTop(!!(e.data[6] & PF.down)) * 0.55 - stanceDrop(!!(e.data[6] & PF.crouch))) };
    }
    return best ? this.toward(best.x, best.y, best.z, yaw, this.aim.pitch) : null;
  }

  /** Turns the gun onto the point (x, y, z), then finds where its shot really lands. `look`,
   *  `lookPitch`: the way to point when the point's too close to the gun to aim at. */
  private toward(x: number, y: number, z: number, look: number, lookPitch: number): Aim {
    const f = this.from!;
    const spec = WEAPONS[f.weapon];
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
    const r = shotRay(yaw, pitch, spec.range);
    const t = this.first(m.x, m.y, m.z, r.dx, r.dy, r.dz, f.pid);
    return { yaw, pitch, x: m.x + r.dx * t + f.ox, y: m.y + r.dy * t + f.oy, h: m.z + r.dz * t + f.oh };
  }

  /** Where the server fires from aiming along `yaw`: your gun's muzzle, held up (combat/fire.ts
   *  `muzzle`, shared/sim/gunHold.ts), out past cover you're leaning around (combat/lean.ts). */
  private muzzle(yaw: number): { x: number; y: number; z: number } {
    const f = this.from!;
    const z = f.alt + GUN_H - stanceDrop(f.crouched);
    const lean = f.steady ? coverLean(f.x, f.y, yaw, (x0, y0, x1, y1) =>
      !!this.statics.raycast(x0, y0, x1, y1, z) || f.cars.some((o) => rayObb(x0, y0, x1 - x0, y1 - y0, o) !== null)) : NO_LEAN;
    const x = f.x - Math.sin(yaw) * lean.side, y = f.y + Math.cos(yaw) * lean.side;
    const m = muzzleAt(WEAPONS[f.weapon], f.sight, x, y, f.alt, yaw);
    m.z += this.statics.groundAt(f.x, f.y) - stanceDrop(f.crouched) - (lean.hug ? EYE.hug : 0);
    return clearMuzzle(x, y, m, (x0, y0, z0, dx, dy, dz) => this.solid(x0, y0, z0, dx, dy, dz));
  }

  /** Someone's feet: the ground under them, or the roof they're up on. */
  private foot(x: number, y: number, flags: number): number {
    return this.statics.groundAt(x, y) + (flags & PF.roof ? this.statics.floorAt(x, y) : 0);
  }

  private solid(x: number, y: number, z: number, dx: number, dy: number, dz: number): number | null {
    let t = wallHit(this.statics, x, y, z, dx, dy, dz);
    for (const e of this.store.all.values()) {
      if (e.kind !== EK.Veh) continue;
      const spec = VEHICLES[e.data[2]];
      if (!spec) continue;
      const floor = this.statics.groundAt(e.x, e.y) + e.alt;
      const h = hitBox(x, y, z, dx, dy, dz, { x: e.x, y: e.y, angle: e.angle, hl: spec.length / 2, hw: spec.width / 2 }, floor, floor + spec.height);
      if (h !== null && (t === null || h < t)) t = h;
    }
    return t;
  }

  /** How far along a line (0..1) the first thing in it is, as the server's hit check sees it:
   *  walls, roofs and the ground, people (not you), vehicles. 1 when nothing. */
  private first(x0: number, y0: number, z0: number, dx: number, dy: number, dz: number, me: number): number {
    let t = wallHit(this.statics, x0, y0, z0, dx, dy, dz) ?? 1;
    for (const e of this.store.all.values()) {
      let h: number | null = null;
      if (e.kind === EK.Ped) {
        const flags = e.data[6];
        if (e.id === me || flags & PF.dead || untouchable(PEDS[e.data[2]])) continue;
        const down = !!(flags & PF.down), foot = this.foot(e.x, e.y, flags);
        h = hitPedRegions(x0, y0, z0, dx, dy, dz, { x: e.x, y: e.y, foot, angle: e.angle, down, crouched: !!(flags & PF.crouch), neutral: !!PEDS[e.data[2]]?.rover })?.t ?? null;
      } else if (e.kind === EK.Veh) {
        const spec = VEHICLES[e.data[2]];
        if (!spec) continue;
        const floor = this.statics.groundAt(e.x, e.y) + e.alt;
        h = hitBox(x0, y0, z0, dx, dy, dz, { x: e.x, y: e.y, angle: e.angle, hl: spec.length / 2, hw: spec.width / 2 }, floor, floor + spec.height);
      }
      if (h !== null && h < t) t = h;
    }
    return t;
  }
}
