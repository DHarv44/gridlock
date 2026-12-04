// Lights reflected in a wet road (street audit W2): at eye level, once the rain has soaked the
// ground (groundDetail.ts groundWet), every street lamp ahead, and the headlights coming at you or
// the tail lights going away, lays a long streak of its colour down the road toward you, as real
// lights do in wet tarmac: from the light's foot back along the line to you, no further than where
// its mirror image would lie. From above there's nothing to see: a reflection needs a low angle.
import * as THREE from 'three';
import { groundAt } from '../../shared/world/terrain';
import { atEyeLevel, eyeCamera } from './eyeLevel';
import { groundWet } from './groundDetail';
import type { ParticleLayer } from './particles';

/** Lights further than this (m) leave no streak; the streak's longest (m). */
const FAR = 90, LONGEST = 30;

export class WetStreaks {
  private on = false;
  private ex = 0;
  private ey = 0;
  private eh = 1.7;
  private fx = 0;
  private fy = 0;
  private dir = new THREE.Vector3();

  constructor(private glow: ParticleLayer) {}

  /** Each frame before the lights are offered. */
  begin(): void {
    const cam = eyeCamera();
    this.on = !!cam && atEyeLevel() && groundWet.value > 0.08;
    if (!this.on || !cam) return;
    this.ex = cam.position.x; this.ey = cam.position.z; this.eh = Math.max(0.5, cam.position.y);
    cam.getWorldDirection(this.dir);
    const l = Math.hypot(this.dir.x, this.dir.z) || 1;
    this.fx = this.dir.x / l; this.fy = this.dir.z / l;
  }

  /** A car with its lights on at (x, y), heading `a`, `len` long: its headlights if it's coming your
   *  way, else its tail lights (brighter braking); `k` how strong its lamps are now. */
  car(x: number, y: number, a: number, len: number, k: number, brake: boolean): void {
    if (!this.on) return;
    const c = Math.cos(a), s = Math.sin(a), toward = c * (this.ex - x) + s * (this.ey - y) > 0;
    const e = toward ? len / 2 : -len / 2;
    if (toward) this.light(x + c * e, y + s * e, 0.7, 1, 0.94, 0.82, 0.8 * k);
    else this.light(x + c * e, y + s * e, 0.8, 1, 0.08, 0.04, (brake ? 0.8 : 0.4) * k);
  }

  /** A light at (x, y), `h` m up, its colour and how bright (0..1). */
  light(x: number, y: number, h: number, r: number, g: number, b: number, a: number): void {
    if (!this.on) return;
    const dx = x - this.ex, dy = y - this.ey, d = Math.hypot(dx, dy);
    if (d < 1.5 || d > FAR || dx * this.fx + dy * this.fy < 0.2 * d) return;
    const wet = groundWet.value;
    // From the foot of the light back toward you, as far as where its mirror image would meet the
    // ground (eye and light heights in proportion): rough tarmac smears it all down that line.
    const mirror = d * this.eh / (this.eh + h);
    const len = Math.min(LONGEST, d - mirror, 2 + d * 0.65) * (0.6 + 0.4 * wet), w = 0.3 + 0.008 * d;
    const ux = dx / d, uy = dy / d, at = d - len * 0.5, px = this.ex + ux * at, py = this.ey + uy * at;
    // On the ground there: the road a kerb below the pavement (world/pavement.ts).
    this.glow.put(px, py, groundAt(px, py) + 0.08, w, len / w, Math.atan2(dy, dx), r, g, b, a * wet * Math.min(1, (FAR - d) / 20));
  }
}
