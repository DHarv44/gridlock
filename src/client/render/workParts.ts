// A work vehicle's working parts (VehicleSpec.works; art/plow.py, art/sweeper.py): a plow's blade,
// spinners (a salt spreader's disc, a sweeper's gutter brooms) and its amber beacons. While it works
// (VF.work) the blade drops to the road and angles to throw the snow off to the right, the spinners
// turn, and the beacons flash; otherwise the blade rides raised and straight and all is still.
import * as THREE from 'three';
import type { ParticleLayer } from './particles';

/** How high the blade rides when it isn't plowing (m), and its angle while it is (radians: the
 *  right end swept back, so the snow rolls off to the curb). */
const RAISED = 0.3, THROW = -0.5;
/** Spinners' speed (rad/s) at a crawl and how much faster they go with the truck's speed. */
const SPIN = 9, SPIN_PER_MS = 0.6;

export const beaconMats = {
  on: new THREE.MeshBasicMaterial({ color: '#ffa01e' }),
  dim: new THREE.MeshLambertMaterial({ color: '#7a4708' }),
};

export interface WorkParts {
  blade: THREE.Mesh | null;
  bladeAt: THREE.Vector3;
  spinners: THREE.Mesh[];
  beacons: THREE.Mesh[];
  /** 0 raised and straight .. 1 down and angled (eased). */
  down: number;
}

/** Takes a model's moving part if it's one of these (its geometry about `pivot`); false if not. */
export function addWorkPart(view: { work?: WorkParts; root: THREE.Group }, tag: string, m: THREE.Mesh, pivot: THREE.Vector3): boolean {
  if (tag !== 'blade' && tag !== 'spinner' && tag !== 'beacon') return false;
  const w = view.work ??= { blade: null, bladeAt: new THREE.Vector3(), spinners: [], beacons: [], down: 0 };
  m.position.copy(pivot);
  if (tag === 'blade') {
    w.blade = m;
    w.bladeAt.copy(pivot);
    m.position.y += RAISED;
  } else if (tag === 'spinner') w.spinners.push(m);
  else {
    m.material = beaconMats.dim;
    w.beacons.push(m);
  }
  view.root.add(m);
  return true;
}

/** Each frame: `on` while it works, `speed` (m/s), `time` (s). How much amber light its beacons
 *  throw around it (for the glow on the ground): 0 off; working, a steady wash from the turning
 *  lamps and full at each flash. */
export function animateWork(w: WorkParts, on: boolean, speed: number, dt: number, time: number): number {
  w.down += ((on ? 1 : 0) - w.down) * Math.min(1, dt * 2.5);
  if (w.blade) {
    w.blade.position.y = w.bladeAt.y + RAISED * (1 - w.down);
    w.blade.rotation.y = THROW * w.down;
  }
  // The left and right brooms sweep inward, toward the middle; a lone disc turns one way.
  if (on) for (const s of w.spinners) s.rotation.y += dt * (SPIN + SPIN_PER_MS * speed) * (s.position.z > 0.01 ? 1 : -1);
  // A double flash, twice a second or so.
  const t = (time * 1.3) % 1, lit = on && (t < 0.08 || (t > 0.18 && t < 0.26));
  for (const b of w.beacons) b.material = lit ? beaconMats.on : beaconMats.dim;
  return !on || !w.beacons.length ? 0 : lit ? 1 : 0.4 + 0.2 * Math.sin(time * 8);
}

/** Snow a plow throws (puffs a second at full tilt: a working blade over 3 inches at 10 m/s). */
const SPRAY = 90;

/** Each frame for a work vehicle at (x, y, ground z) facing `a`, `half` its half width: with its blade
 *  down, moving and in snow `deep` (m) or more, a white spray thrown off the blade's right end, the
 *  faster and the deeper the more (and the berm builds there: render/roadSnowMap.ts). */
export function plowSpray(w: WorkParts, fx: ParticleLayer, x: number, y: number, z: number, a: number, half: number, speed: number, deep: number, dt: number): void {
  if (!w.blade || w.down < 0.8 || speed < 1.5 || deep < 0.02) return;
  const c = Math.cos(a), s = Math.sin(a);
  // The blade's right end (the model's +z is the truck's right: game (-sin, cos)).
  const bx = x + c * w.bladeAt.x - s * (half + 0.2), by = y + s * w.bladeAt.x + c * (half + 0.2);
  const k = Math.min(1, speed / 10) * Math.min(1, deep / 0.08);
  for (let n = SPRAY * k * dt; n > 0; n--) {
    if (n < 1 && Math.random() > n) break;
    const out = 2 + speed * 0.3 + Math.random() * 2, on = speed * (0.5 + Math.random() * 0.3);
    fx.spawn({ x: bx - s * Math.random() * 0.6, y: by + c * Math.random() * 0.6, z: z + 0.3 + Math.random() * 0.4,
      vx: c * on - s * out, vy: s * on + c * out, vz: 1.5 + Math.random() * 2.5, fall: 7, land: z + 0.05,
      size: 0.4 + Math.random() * 0.4, grow: 1.5, max: 0.7 + Math.random() * 0.5, r: 0.9, g: 0.92, b: 0.96, a: 0.85, drag: 1.5 });
  }
}
