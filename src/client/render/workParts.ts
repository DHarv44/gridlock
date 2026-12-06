// A work vehicle's working parts (VehicleSpec.works; art/plow.py, art/sweeper.py): a plow's blade,
// spinners (a salt spreader's disc, a sweeper's gutter brooms) and its amber beacons. While it works
// (VF.work) the blade drops to the road and angles to throw the snow off to the right, the spinners
// turn, and the beacons flash; otherwise the blade rides raised and straight and all is still.
import * as THREE from 'three';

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

/** Each frame: `on` while it works, `speed` (m/s), `time` (s). True while its beacons are lit (a
 *  flash for the glow on the ground). */
export function animateWork(w: WorkParts, on: boolean, speed: number, dt: number, time: number): boolean {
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
  return lit;
}
