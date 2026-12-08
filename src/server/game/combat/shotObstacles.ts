// Solid-only, height-aware traces for a muzzle and directed flame. No pedestrian can clip the
// muzzle backward, and vehicle bodywork blocks a shot before it reaches a pedestrian behind it.
import { hitBox, wallHit } from '../../../shared/sim/aimRay';
import type { World } from '../world';

export function solidHit(w: World, x: number, y: number, z: number, dx: number, dy: number, dz: number, skip = 0, target = 0): number | null {
  let t = wallHit(w.statics, x, y, z, dx, dy, dz);
  w.vehHash.query(x + dx / 2, y + dy / 2, Math.hypot(dx, dy) / 2 + 8, (v) => {
    if (v.id === skip || v.id === target) return;
    const b = v.body, floor = w.statics.groundAt(b.x, b.y) + b.alt;
    const h = hitBox(x, y, z, dx, dy, dz, { x: b.x, y: b.y, angle: b.angle, hl: v.spec.length / 2, hw: v.spec.width / 2 }, floor, floor + v.spec.height);
    if (h !== null && (t === null || h < t)) t = h;
  });
  return t;
}
