// The eye-level camera's jolts (the chase view and first person: render/seatView.ts): a gun's kick
// up and a little aside that settles in about a sixth of a second, a blast's shake by how near it
// went off, and a flinch away from a hit you take. Laid over the view after it's placed each frame,
// as a small turn of the camera (and a little shake of its position); the top-down camera has its
// own (render/camera.ts). One for the game: anything that blows up can call `eyeKick.blast`.
import * as THREE from 'three';
import { shakeScale } from '../game/accessSettings';

/** How quickly a kick settles (1/s): about 0.15 s back to rest. */
const SETTLE = 22;
/** A kick of strength 1 tips the view up this far (rad), and up to this share of it aside. */
const KICK_UP = 0.05, KICK_SIDE = 0.35;
/** A blast: trauma by its size (m of radius to full) and nearness (m to none); it fades at this rate (1/s). */
const BLAST_R = 8, BLAST_FAR = 70, FADE = 1.3;
/** Full shake: this much turn (rad) and this much movement (m). */
const SHAKE_TURN = 0.035, SHAKE_MOVE = 0.12;
/** A flinch from a hit: this much turn away (rad) per unit, settling at this rate (1/s). */
const FLINCH = 0.06, FLINCH_SETTLE = 12;

const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');

export class EyeKick {
  private pitch = 0;
  private yaw = 0;
  private roll = 0;
  private trauma = 0;
  private t = 0;
  /** Where you are (x, y over the map), for a blast's distance; set each frame by the game. */
  at = { x: 0, y: 0 };

  /** Your own shot: `k` its weight (0..1, a rocket most). */
  kick(k: number): void {
    const up = KICK_UP * Math.min(1.5, k) * shakeScale();
    this.pitch += up;
    this.yaw += (Math.random() - 0.5) * 2 * up * KICK_SIDE;
  }

  /** Something blew up at (x, y), `r` its blast radius (m): shaken by how big and how near. */
  blast(x: number, y: number, r: number): void {
    const d = Math.hypot(x - this.at.x, y - this.at.y);
    this.shake(Math.min(1, r / BLAST_R) * Math.max(0, 1 - d / BLAST_FAR) ** 1.5);
  }

  /** A jolt of `t` trauma (0..1; the shake is its square, so small jolts stay small). */
  shake(t: number): void {
    this.trauma = Math.min(1, this.trauma + t * shakeScale());
  }

  /** A hit taken from `side` (-1 left .. 1 right of where you look; 0 ahead or behind), `k` its weight. */
  flinch(side: number, k: number): void {
    const s = Math.min(1, k) * shakeScale();
    this.yaw += side * FLINCH * s; // turned away from it (+ about the camera's up turns left)
    this.roll += side * FLINCH * 0.6 * s;
    this.pitch -= FLINCH * 0.3 * s;
  }

  /** After the view's placed: turns and shakes the camera, `k` how far down at eye level it is (0..1). */
  apply(cam: THREE.Camera, dt: number, k: number): void {
    const settle = Math.exp(-dt * SETTLE), soft = Math.exp(-dt * FLINCH_SETTLE);
    this.pitch *= settle; this.yaw *= settle; this.roll *= soft;
    this.trauma = Math.max(0, this.trauma - dt * FADE);
    this.t += dt;
    if (k <= 0) return;
    const s = this.trauma * this.trauma, t = this.t;
    const n = (a: number, b: number, c: number) => Math.sin(t * a + c) * 0.6 + Math.sin(t * b + c * 2) * 0.4;
    const pitch = this.pitch + s * SHAKE_TURN * n(37, 61, 0.3), yaw = this.yaw + s * SHAKE_TURN * n(43, 71, 1.1);
    const roll = this.roll + s * SHAKE_TURN * 0.7 * n(29, 53, 2.2);
    if (Math.abs(pitch) + Math.abs(yaw) + Math.abs(roll) + s < 1e-5) return;
    e.set(pitch * k, yaw * k, roll * k);
    cam.quaternion.multiply(q.setFromEuler(e));
    cam.position.x += s * SHAKE_MOVE * n(31, 47, 0.9) * k;
    cam.position.y += s * SHAKE_MOVE * n(41, 67, 1.7) * k;
  }
}

/** The game's one eye-level kick. */
export const eyeKick = new EyeKick();
