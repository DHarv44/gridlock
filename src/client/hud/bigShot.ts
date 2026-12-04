// A big dart (a bullseye, a triple or a double: games/darts.ts shownAgain) on the table screen's
// board (dartsScene.ts): no cut away. As it leaves the hand the camera drives in after it, arriving
// as it thuds home, off to one side so the dart stands out of the board; a kick as it goes in, a
// hold on it shivering with what it scored called over it, and back out to the oche. All inside the
// pause the game leaves for it (REPLAY_S).
import * as THREE from 'three';
import { REPLAY_S } from '../../shared/games/darts';

/** The beats (s from the throw): driving in, holding, back out by REPLAY_S. */
const IN = [0.05, 0.66], OUT = [REPLAY_S - 0.75, REPLAY_S - 0.1];
/** The board seen close up (m top to bottom), and from which way (right, a little high). */
const SEE = 0.13, SIDE = new THREE.Vector3(0.42, 0.16, 1).normalize();

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const outCubic = (u: number) => 1 - (1 - u) ** 3;
const inOut = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

export interface Shot { at: number; to: THREE.Vector3; label: string }

/** How far in the camera is at `t` s from the throw (0: at the oche). */
export const pushedAt = (t: number) => outCubic(clamp((t - IN[0]) / (IN[1] - IN[0]))) * (1 - inOut(clamp((t - OUT[0]) / (OUT[1] - OUT[0]))));
/** The push is over. */
export const shotOver = (t: number) => t >= OUT[1];

/** The camera now: at the oche `eye` back, framed on the canvas by its view offset (`off`), or on its
 *  way in to the dart (`impact`: when it lands, s from the throw); how far in it is. */
export function shotCamera(cam: THREE.PerspectiveCamera, eye: number, off: [number, number], size: [number, number], shot: Shot | null, now: number, impact: number): number {
  const t = shot ? now - shot.at : 0, k = shot ? pushedAt(t) : 0;
  cam.setViewOffset(size[0], size[1], off[0] * (1 - k), off[1] * (1 - k), size[0], size[1]);
  cam.updateProjectionMatrix();
  cam.position.set(0, 0, eye);
  cam.rotation.set(0, 0, 0);
  if (!shot || k <= 0) return 0;
  const d = SEE / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
  // Its barrel: the dart stands out of the board, tail up a little.
  const focus = shot.to.clone().add(new THREE.Vector3(0, 0.03, 0.05));
  cam.position.lerp(focus.clone().addScaledVector(SIDE, d), k);
  // The thud: a little kick as it goes in.
  const s = t - impact;
  if (s > 0) cam.position.y += d * 0.01 * Math.exp(-s * 9) * Math.sin(s * 52) * k;
  cam.lookAt(new THREE.Vector3().lerp(focus, k));
  return k;
}

const NAMES: Record<string, string> = { T: 'Triple', D: 'Double' };
/** What a big dart's called: Bullseye!, Triple 20, Double 16. */
export const callOf = (label: string) => (label === 'Bull' ? 'Bullseye!' : `${NAMES[label[0]] ?? ''} ${label.slice(1)}`.trim());

/** The call over the board: once it's in, until the camera starts back (its opacity, and a pop). */
export function callNow(t: number, impact: number): { a: number; pop: number } | null {
  const s = t - impact;
  if (s < 0 || t > OUT[0] + 0.3) return null;
  return { a: Math.min(1, s / 0.12) * (1 - clamp((t - OUT[0]) / 0.3)), pop: 1 + 0.25 * Math.exp(-s * 9) };
}
