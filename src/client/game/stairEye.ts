// Your eyes on stairs (world/stairs.ts): they follow the height of the tread under you, eased, so a
// climb lifts the view steadily as your legs would carry it rather than a riser's jump at a time,
// and a step off the bottom settles you down onto the landing. An elevator ride or anything else that
// moves you a floor at once goes straight there.
const EASE = 0.085, SNAP = 1.2;

export class StairEye {
  private h = NaN;

  /** The height your feet are at this frame (floor, roof or tread); where your eyes stand on. */
  step(dt: number, target: number): number {
    if (!Number.isFinite(this.h) || Math.abs(target - this.h) > SNAP) this.h = target;
    else this.h += (target - this.h) * (1 - Math.exp(-dt / EASE));
    return this.h;
  }
}
