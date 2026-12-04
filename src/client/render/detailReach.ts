// How far off the city's small detail still draws, down in the streets. Each map tile carries some
// forty instanced meshes of it (instancing.ts Batch: bollards, chimneys, vents, signs, bushes...),
// and the camera sees 900 m down a street: every tile in that wedge was a draw call in the main pass
// and the sun's, for pieces a pixel or two across under the haze (docs/PERF-BASELINE.md, finding 2).
// A tile's small pieces stop drawing past reach.small; its big ones (roofs, parapets, fences, tanks)
// always draw, so the skyline and the street walls don't change. From above (the top-down view) the
// camera sees only the blocks under it, and everything draws.
import * as THREE from 'three';
import { atEyeLevel } from './eyeLevel';

/** A piece this long on every side or less is small detail (m): a roller door's hood and guides
 *  (4.6 m by 4.4) are, a house's roof is not. */
export const SMALL = 4.6;
/** So is a pole or a pipe up to POLE long and no more than THIN across (a downspout down the
 *  tallest warehouse's wall, a sign post): a line a pixel wide far off. A fence or a roof is not. */
const THIN = 0.5, POLE = 16;

/** Small detail, by an instance's size along each axis (m)? */
export function isSmall(x: number, y: number, z: number): boolean {
  const [, b, c] = [x, y, z].sort((p, q) => p - q);
  return c <= SMALL || (b <= THIN && c <= POLE);
}
/** How far off small detail still draws at eye level (m, across the ground to the tile's nearest
 *  edge). The street haze is thick by then (render/scene.ts), and a 1 m bollard is ~3 px tall.
 *  Tunable from the console for an A/B (`(await import('/render/detailReach.ts')).reach.small = 1e9`). */
export const reach = { small: 260 };
/** How far the camera moves before it's worked out again (m). */
const RECHECK = 8;

interface Entry { mesh: THREE.Object3D; x: number; z: number; r: number }
const entries: Entry[] = [];
const seen = { x: Infinity, z: Infinity, eyes: false, reach: 0 };

/** A mesh of small detail, drawn only within reach of the camera at eye level. Its bounding sphere
 *  must be computed. */
export function smallDetail(mesh: THREE.InstancedMesh): void {
  const s = mesh.boundingSphere!;
  entries.push({ mesh, x: s.center.x, z: s.center.z, r: s.radius });
  seen.x = Infinity;
}

/** Each frame, once the camera's placed: shows the small detail within reach of `eye`. */
export function cullDetail(eye: THREE.Vector3): void {
  const eyes = atEyeLevel();
  if (eyes === seen.eyes && reach.small === seen.reach && (eye.x - seen.x) ** 2 + (eye.z - seen.z) ** 2 < RECHECK * RECHECK) return;
  seen.x = eye.x; seen.z = eye.z; seen.eyes = eyes; seen.reach = reach.small;
  let n = 0;
  for (const e of entries) {
    // Taken out of the world (a ground chunk's brush rebuilt): forget it.
    if (!e.mesh.parent) continue;
    e.mesh.visible = !eyes || Math.hypot(e.x - eye.x, e.z - eye.z) - e.r < reach.small;
    entries[n++] = e;
  }
  entries.length = n;
}
