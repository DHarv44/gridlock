// Someone helping a knocked-over robot back onto its wheels (server systems/righting.ts; FX.Lift):
// how far through it they are, for the helper's body (render/liftPose.ts: down into a crouch, hands
// on it, a heave as it comes up, standing again), the robot (render/roverView.ts: tipping back up on
// its wheels), and your own eyes at eye level (dropping with the crouch). Timed here from when the
// event arrives; the server sets the robot on its wheels at the end.
import type * as THREE from 'three';

/** Shares of the way through: crouched and got hold of it by GRAB, it's upright by UP, then up again. */
const GRAB = 0.22, UP = 0.82;
/** After the end, the robot's held upright this long (s) for the server's word that it is. */
const GRACE = 0.6;
/** At eye level, crouched: this much lower (m) and looking this much farther down (rad). */
const EYE_DROP = 0.8, EYE_DIP = 0.3;

const ease = (k: number) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };

interface Lift { helper: number; robot: number; t0: number; dur: number }

class Righting {
  private byHelper = new Map<number, Lift>();
  private byRobot = new Map<number, Lift>();

  /** FX.Lift: `helper` heaving `robot` up over `dur` seconds (0: called off). */
  start(helper: number, robot: number, dur: number): void {
    this.drop(this.byHelper.get(helper));
    this.drop(this.byRobot.get(robot));
    if (dur <= 0) return;
    const l = { helper, robot, t0: performance.now() / 1000, dur };
    this.byHelper.set(helper, l);
    this.byRobot.set(robot, l);
  }

  /** How far through it (0..1) `pid` is, helping one up; null when they aren't. */
  body(pid: number): number | null {
    const l = this.byHelper.get(pid);
    if (!l) return null;
    const u = this.at(l);
    return u < 1 ? u : null;
  }

  /** The robot `pid` is helping up, while they are. */
  robotOf(pid: number): number | null {
    const l = this.byHelper.get(pid);
    return l && this.at(l) < 1 ? l.robot : null;
  }

  /** How far back up (0 on its side, 1 on its wheels) robot `id` is being helped; null when it isn't. */
  rise(id: number): number | null {
    const l = this.byRobot.get(id);
    if (!l) return null;
    const t = performance.now() / 1000 - l.t0;
    if (t > l.dur + GRACE) { this.drop(l); return null; }
    return ease((t / l.dur - GRAB) / (UP - GRAB));
  }

  /** The helper's pose: how far down into the crouch, how far their hands have gone to it, how far
   *  it's come up with them (each 0..1); null when they aren't helping one up. */
  pose(pid: number): { crouch: number; reach: number; heave: number } | null {
    const u = this.body(pid);
    if (u === null) return null;
    const out = u < UP ? 1 : 1 - ease((u - UP) / (1 - UP));
    return { crouch: this.crouch(pid), reach: Math.min(ease(u / GRAB), out), heave: ease((u - GRAB) / (UP - GRAB)) * out };
  }

  /** How far down into the crouch `pid` is (0..1). */
  crouch(pid: number): number {
    const u = this.body(pid);
    if (u === null) return 0;
    // Down and hold on; easing up a little as it comes up with them; then standing.
    if (u < GRAB) return ease(u / GRAB);
    if (u < UP) return 1 - 0.4 * ease((u - GRAB) / (UP - GRAB));
    return 0.6 * (1 - ease((u - UP) / (1 - UP)));
  }

  /** Your eyes at eye level, crouched with you while you help one up. */
  eye(camera: THREE.Camera, pid: number): void {
    const c = this.crouch(pid);
    if (!c) return;
    camera.position.y -= EYE_DROP * c;
    camera.rotateX(-EYE_DIP * c);
  }

  private at(l: Lift): number { return (performance.now() / 1000 - l.t0) / l.dur; }

  private drop(l: Lift | undefined): void {
    if (!l) return;
    if (this.byHelper.get(l.helper) === l) this.byHelper.delete(l.helper);
    if (this.byRobot.get(l.robot) === l) this.byRobot.delete(l.robot);
  }
}

export const righting = new Righting();
