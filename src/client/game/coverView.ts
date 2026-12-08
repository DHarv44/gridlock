// Light cover, seen (shared/sim/coverLean.ts): aiming at eye level up against a wall or a car, the
// camera comes down a little, and leans out past the edge the way your shots will (the server's
// combat/lean.ts asks the same question of the same walls and cars).
import { stanceDrop } from '../../shared/sim/combatStance';
import { coverLean } from '../../shared/sim/coverLean';
import { type Obb, rayObb } from '../../shared/sim/dynamic';
import type { StaticWorld } from '../../shared/world/collision';

/** How quickly the camera settles into a hug or a lean (1/s). */
const EASE = 9;

export class CoverView {
  /** Eased: how far the view's leaning out (m, + right), and how far into a hug (0..1). */
  side = 0;
  hug = 0;

  /** One frame: `aiming` at eye level on foot from (x, y) at height `z` along `aim`. */
  step(dt: number, aiming: boolean, x: number, y: number, z: number, aim: number, statics: StaticWorld, cars: Obb[], crouched = false): void {
    let side = 0, hug = 0;
    if (aiming) {
      const lean = coverLean(x, y, aim, (x0, y0, x1, y1) =>
        !!statics.raycast(x0, y0, x1, y1, z + 1.2 - stanceDrop(crouched)) || cars.some((o) => rayObb(x0, y0, x1 - x0, y1 - y0, o) !== null));
      side = lean.side; hug = lean.hug ? 1 : 0;
    }
    const k = Math.min(1, dt * EASE);
    this.side += (side - this.side) * k;
    this.hug += (hug - this.hug) * k;
  }
}
