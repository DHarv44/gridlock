// How someone kept at a spot passes the time there (packs PostPose; server snapshot PF.dance /
// PF.pole / PF.lap / PF.sit), posed on the ped's limbs each frame by animatePed (render/pedMesh.ts).
// A dancer runs through a set of moves (render/danceMoves.ts), a few seconds each, flowing out of
// one into the next over its last BLEND seconds (never back to standing still between them); each
// dancer starts somewhere different in the set, so a stage never moves in step, though everyone
// keeps the same beat.
import * as THREE from 'three';
import { FLOOR, LAP, type Move, POLE } from './danceMoves';
import type { PedView } from './pedMesh';

/** Seconds a move lasts, and the last part of it spent flowing into the next. */
const SEG = 7, BLEND = 1.4;

/** The pose as numbers: the body's position and turn, then each limb's turn. */
const SIZE = 6 + 8 * 3;
const limbs = (v: PedView) => [v.legL, v.legR, v.shinL, v.shinR, v.armL, v.armR, v.foreL, v.foreR];
const base = new Float32Array(SIZE), from = new Float32Array(SIZE), to = new Float32Array(SIZE);

function read(v: PedView, out: Float32Array): void {
  const p = v.body.position, r = v.body.rotation;
  out[0] = p.x; out[1] = p.y; out[2] = p.z; out[3] = r.x; out[4] = r.y; out[5] = r.z;
  let i = 6;
  for (const m of limbs(v)) { out[i++] = m.rotation.x; out[i++] = m.rotation.y; out[i++] = m.rotation.z; }
}

/** Poses `a` blended `f` of the way to `b`, the body turning by `b`'s turn less `wrap` (whole turns). */
function write(v: PedView, a: Float32Array, b: Float32Array, f: number, wrap = 0): void {
  const mix = (i: number) => a[i] + (b[i] - a[i]) * f;
  const turn = a[4] + (b[4] - wrap - a[4]) * f;
  v.body.position.set(mix(0), mix(1), mix(2));
  v.body.rotation.set(mix(3), turn, mix(5));
  let i = 6;
  for (const m of limbs(v)) { m.rotation.set(mix(i), mix(i + 1), mix(i + 2)); i += 3; }
}

/** The club's beat clock (shared, so everyone dances to the same time). */
const beat = () => performance.now() / 1000;

/** Runs a set of moves: this one, flowing into the next near its end. */
function perform(v: PedView, dt: number, moves: Move[], s: number): void {
  v.danceT = (v.danceT ?? v.phase * 37) + dt;
  const n = moves.length, t = v.danceT, m = Math.floor(t / SEG) % n, u = (t % SEG) / SEG, b = beat();
  read(v, base); // standing, as animatePed left her
  moves[m](v, b, u, s);
  const into = (u * SEG - (SEG - BLEND)) / BLEND;
  if (into <= 0) return;
  read(v, from);
  write(v, base, base, 0);
  moves[(m + 1) % n](v, b, 0, s);
  read(v, to);
  // Which way round she turns into the next move: the short way, settled as the blend starts (a
  // sway either side of a half turn mustn't flip it mid-turn).
  const blend = Math.floor(t / SEG);
  if (v.danceBlend !== blend) { v.danceBlend = blend; v.danceWrap = Math.round((to[4] - from[4]) / (2 * Math.PI)) * 2 * Math.PI; }
  const e = Math.min(1, into);
  write(v, from, to, e * e * (3 - 2 * e), v.danceWrap);
}

/** Dancing on the spot. */
export function dancing(v: PedView, dt: number): void { perform(v, dt, FLOOR, 1); }

/** Giving a lap dance, facing her customer. */
export function lapDancing(v: PedView, dt: number): void { perform(v, dt, LAP, 1); }

/** Dancing on her pole (0.5 m behind her spot). */
export function poleDancing(v: PedView, dt: number, s: number): void { perform(v, dt, POLE, s); }

/** How far the body comes down to sit (m): the hips onto a seat's cushion (world/seats.ts SEAT_H),
 *  for a figure drawn larger than life. */
export const SIT_DROP = 0.7;

const crateGeo = new THREE.BoxGeometry(0.46, 0.36, 0.52);
const crateMat = new THREE.MeshLambertMaterial({ color: '#c89a5b' });

/** A cardboard box held in both arms (shown while carrying, `s` the ped's scale), made the first
 *  time it's wanted. */
export function holdBox(v: PedView, on: boolean, s: number): void {
  if (!on) { if (v.crate) v.crate.visible = false; return; }
  if (!v.crate) {
    v.crate = new THREE.Mesh(crateGeo, crateMat);
    v.crate.castShadow = true;
    v.crate.scale.setScalar(s);
    v.crate.position.set(0.4 * s, 1.02 * s, 0);
    v.body.add(v.crate);
  }
  v.crate.visible = true;
}

/** Carrying a box: both arms out in front, hands under it, elbows bent up (the legs walk on). */
export function carrying(v: PedView): void {
  v.armL.rotation.set(-0.18, 0, 1.0); v.armR.rotation.set(0.18, 0, 1.0);
  v.foreL.rotation.z = v.foreR.rotation.z = 0.75;
}

/** Peeing on a wall (PF.pee): feet apart, hips forward and shoulders back a touch, both hands down
 *  in front at the fly. */
export function peeing(v: PedView): void {
  v.body.rotation.z = -0.07;
  v.legL.rotation.set(-0.1, 0, 0.04); v.legR.rotation.set(0.1, 0, 0.04);
  v.shinL.rotation.set(0, 0, 0); v.shinR.rotation.set(0, 0, 0);
  v.armL.rotation.set(-0.28, 0, 0.42); v.armR.rotation.set(0.28, 0, 0.42);
  v.foreL.rotation.z = v.foreR.rotation.z = 0.95;
}

/** Sat down (on a chair, a couch, a stool): the hips on the seat, thighs level out in front, the
 *  shins down to the floor, hands on the knees. */
export function sitting(v: PedView): void {
  v.body.position.y = -SIT_DROP;
  v.legL.rotation.set(0.06, 0, 1.5); v.legR.rotation.set(-0.06, 0, 1.5);
  v.shinL.rotation.set(0, 0, -1.38); v.shinR.rotation.set(0, 0, -1.38);
  v.armL.rotation.z = v.armR.rotation.z = 0.75;
  v.foreL.rotation.z = v.foreR.rotation.z = 0.6;
}
