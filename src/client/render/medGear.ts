// What a medic has with them (PedArchetype.medKit), as everyone sees it: the bag carried at their side,
// then set down beside whoever they're getting up, with a defibrillator's case by it and its paddles
// in their hands (rubbed together, then laid on: render/revivePose.ts). And the gurney a paramedic
// wheels to the ambulance (server ai/gurney.ts, PF.wheel), the patient lying on top (PF.stretcher).
// All blocky boxes, sized with the figure (PED_S), made the first time a ped wants them.
import * as THREE from 'three';
import type { PedArchetype } from '../../shared/packs/types';
import { GURNEY_AHEAD, PF } from '../../shared/protocol';
import { FORE } from './armIk';
import { PED_S, type PedView } from './pedMesh';
import { carrying } from './pedPoses';

const S = PED_S;
/** How high (m) someone on the gurney lies: its mattress. */
export const ON_GURNEY = 0.58 * S;

const mats = new Map<string, THREE.MeshLambertMaterial>();
const matOf = (color: string) => {
  let m = mats.get(color);
  if (!m) { m = new THREE.MeshLambertMaterial({ color }); mats.set(color, m); }
  return m;
};
const geos = new Map<string, THREE.BoxGeometry>();
/** A box `x` long (forward), `y` high, `z` wide (life size, m), centered at (`px`, `py`, `pz`). */
function block(color: string, x: number, y: number, z: number, px = 0, py = 0, pz = 0): THREE.Mesh {
  const key = `${x}/${y}/${z}`;
  let g = geos.get(key);
  if (!g) { g = new THREE.BoxGeometry(x * S, y * S, z * S); geos.set(key, g); }
  const m = new THREE.Mesh(g, matOf(color));
  m.position.set(px * S, py * S, pz * S);
  m.castShadow = true;
  return m;
}
const group = (...parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); return g; };

/** A medic's bag: a holdall with a band around it and a handle on top (its origin: the handle). */
function makeBag(body: string, band: string): THREE.Group {
  return group(block(body, 0.42, 0.24, 0.22, 0, -0.16), block(band, 0.43, 0.05, 0.23, 0, -0.16), block(band, 0.18, 0.03, 0.04, 0, -0.02));
}
/** The defibrillator's case, open on the ground: yellow, a dark screen on its lid. */
const makeDefib = () => group(block('#e2b52c', 0.3, 0.12, 0.24, 0, 0.06), block('#22262a', 0.12, 0.01, 0.1, 0.04, 0.125));
/** One paddle, held by its handle: a pad face down below the hand. */
const makePaddle = () => group(block('#2a2d31', 0.06, 0.07, 0.06, 0, -0.04), block('#c9ced4', 0.12, 0.025, 0.1, 0, -0.085));

/** The gurney: a mattress on a frame, legs to four wheels, a rail at the end it's pushed by. Its
 *  origin is the ground under the near end; it runs ahead (+x). */
function makeGurney(): THREE.Group {
  const len = 1.95, steel = '#b8bec4', dark = '#26292c';
  const g = group(block('#dfe6ea', len, 0.08, 0.56, len / 2, 0.52), block(steel, len, 0.04, 0.6, len / 2, 0.46), block(steel, 0.04, 0.16, 0.6, 0.02, 0.6));
  for (const [x, z] of [[0.15, 0.24], [0.15, -0.24], [len - 0.15, 0.24], [len - 0.15, -0.24]]) {
    g.add(block(steel, 0.04, 0.4, 0.04, x, 0.26, z), block(dark, 0.1, 0.1, 0.04, x, 0.05, z));
  }
  return g;
}

interface Gear { bag?: THREE.Group; defib?: THREE.Group; paddles?: [THREE.Group, THREE.Group]; gurney?: THREE.Group }
const gear = new WeakMap<PedView, Gear>();

/** Where the near end of the gurney is (m ahead of the one pushing it, at arm's length): the
 *  patient's feet are GURNEY_AHEAD out (server ai/gurney.ts), their head toward the far end. */
const GURNEY_FROM = GURNEY_AHEAD - 0.2 * S;

/** After the ped's posed for the frame (pedMesh.ts animatePed): their kit, where it is now. `kneeling`:
 *  getting someone up (render/revivePose.ts). */
export function medGear(v: PedView, spec: PedArchetype | undefined, flags: number, kneeling: boolean): void {
  const kit = spec?.medKit, wheel = !!(flags & PF.wheel) && !(flags & PF.dead);
  let g = gear.get(v);
  if (!kit && !wheel && !g) return;
  if (!g) { g = {}; gear.set(v, g); }
  const up = !(flags & (PF.dead | PF.down));
  // The gurney, pushed by its rail, hands on it.
  if (wheel && !g.gurney) { g.gurney = makeGurney(); g.gurney.position.x = GURNEY_FROM; v.root.add(g.gurney); }
  if (g.gurney) g.gurney.visible = wheel;
  if (wheel) carrying(v);
  if (!kit) return;
  if (!g.bag) {
    g.bag = makeBag(kit.bag[0], kit.bag[1]);
    if (kit.defib) {
      g.defib = makeDefib();
      v.root.add(g.defib);
      g.defib.position.set(0.6 * S, 0, -0.42 * S);
      g.paddles = [makePaddle(), makePaddle()];
      v.foreL.add(g.paddles[0]); v.foreR.add(g.paddles[1]);
      for (const p of g.paddles) p.position.set(0, -FORE * S, 0);
    }
  }
  const set = up && kneeling;
  // Set down at their right while they work, the bag's handle up; otherwise carried in the right hand.
  const parent = set ? v.root : v.foreR;
  if (g.bag.parent !== parent) {
    parent.add(g.bag);
    if (set) g.bag.position.set(0.15 * S, 0.29 * S, 0.62 * S); else g.bag.position.set(0, -FORE * S - 0.02 * S, 0);
  }
  g.bag.visible = up && !wheel;
  if (g.defib) g.defib.visible = set;
  if (g.paddles) for (const p of g.paddles) p.visible = set;
}
