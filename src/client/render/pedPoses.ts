// How someone kept at a spot passes the time there (packs PostPose; server snapshot PF.dance /
// PF.pole / PF.sit), posed on the ped's limbs each frame by animatePed (render/pedMesh.ts).
// A dancer runs through a set of moves, a few seconds each, easing out of one into the next; each
// dancer starts somewhere different in the set, so a stage never moves in step.
import * as THREE from 'three';
import { POLE_L, POLE_R, reach, SHOULDER_L, SHOULDER_R } from './armIk';
import type { PedView } from './pedMesh';

/** Seconds a move lasts; the share of it spent easing in and out. */
const SEG = 7, EASE = 0.14;
/** A pole dancer stands this far in front of her pole (the plans put her there, facing the room). */
const POLE_D = 0.5;

type Move = (v: PedView, t: number, u: number, k: number, s: number) => void;

/** Time into the dance, which move, how far through it and how strongly it's held (0 at its ends). */
function clock(v: PedView, dt: number, n: number): { t: number; m: number; u: number; k: number } {
  v.danceT = (v.danceT ?? v.phase * 37) + dt;
  const t = v.danceT, m = Math.floor(t / SEG) % n, u = (t % SEG) / SEG;
  const e = Math.min(1, u / EASE, (1 - u) / EASE);
  return { t, m, u, k: e * e * (3 - 2 * e) };
}

// ── On the floor ────────────────────────────────────────────────────────────────────────────────

/** Hips rolling side to side, a slow turn one way and back, one arm up and the other rolling. */
const roll: Move = (v, t, _u, k) => {
  const beat = Math.sin(t * 3.2), half = Math.sin(t * 1.6);
  v.body.rotation.y = 0.9 * k * Math.sin(t * 0.8);
  v.body.rotation.x = 0.16 * k * beat;
  v.body.position.y = -0.06 * k * Math.abs(beat);
  v.legL.rotation.z = 0.25 * k * Math.max(0, beat); v.legR.rotation.z = -0.25 * k * Math.max(0, -beat);
  v.armL.rotation.set(-0.2 * k, 0, 2.6 * k + 0.3 * half * k); v.foreL.rotation.z = 0.4 * k;
  v.armR.rotation.set(0.2 * k, 0, (1.4 + 1.1 * Math.max(0, half)) * k); v.foreR.rotation.z = (0.8 - 0.5 * half) * k;
};

/** Both arms up, the body rolling through in a wave, knees dipping, turning slowly all the way round. */
const wave: Move = (v, t, u, k) => {
  const w = Math.sin(t * 4.2);
  v.body.rotation.y = Math.PI * 2 * u * k;
  v.body.rotation.z = 0.14 * k * w;
  v.body.position.y = -0.08 * k * (1 + Math.sin(t * 4.2 - 1));
  v.legL.rotation.z = v.legR.rotation.z = 0.18 * k * (1 + w);
  v.armL.rotation.set(-0.3 * k, 0, 2.8 * k); v.armR.rotation.set(0.3 * k, 0, 2.8 * k);
  v.foreL.rotation.z = v.foreR.rotation.z = (0.5 + 0.4 * Math.sin(t * 4.2 + 1)) * k;
};

/** Dropping low and coming back up slow, hands sliding down the thighs and up again. */
const drop: Move = (v, t, _u, k) => {
  const low = k * (0.5 - 0.5 * Math.cos(t * 1.4));
  v.body.position.y = -0.42 * low;
  v.body.rotation.x = 0.1 * k * Math.sin(t * 5);
  v.legL.rotation.set(0.45 * low, 0, 1.25 * low); v.legR.rotation.set(-0.45 * low, 0, 1.25 * low);
  v.armL.rotation.set(0.15 * low, 0, 0.5 * low + 2.4 * k * (1 - low)); v.armR.rotation.set(-0.15 * low, 0, 0.5 * low + 2.4 * k * (1 - low));
  v.foreL.rotation.z = v.foreR.rotation.z = 0.6 * k;
};

/** Turned away from the room, bent forward with hands on the knees, the hips shaking. */
const shake: Move = (v, t, _u, k) => {
  const sh = Math.sin(t * 11);
  v.body.rotation.y = Math.PI * k;
  v.body.rotation.z = -0.38 * k;
  v.body.rotation.x = 0.12 * k * sh;
  v.body.position.y = -0.1 * k + 0.03 * k * Math.abs(sh);
  v.legL.rotation.z = v.legR.rotation.z = 0.3 * k;
  v.armL.rotation.z = v.armR.rotation.z = 0.75 * k;
  v.foreL.rotation.z = v.foreR.rotation.z = 0.3 * k;
};

const FLOOR: Move[] = [roll, wave, drop, shake];

/** Dancing on the spot. */
export function dancing(v: PedView, dt: number): void {
  const c = clock(v, dt, FLOOR.length);
  FLOOR[c.m](v, c.t, c.u, c.k, 1);
}

// ── A lap dance (PF.lap): right up close to whoever's paying ───────────────────────────────────────

/** Leaning in over them, hands on their shoulders, hips rolling slow. */
const lean: Move = (v, t, _u, k) => {
  const roll = Math.sin(t * 2.4);
  v.body.rotation.z = -0.32 * k;
  v.body.rotation.x = 0.15 * k * roll;
  v.body.position.y = -0.16 * k + 0.05 * k * Math.sin(t * 4.8);
  v.legL.rotation.z = 0.2 * k * Math.max(0, roll); v.legR.rotation.z = -0.2 * k * Math.max(0, -roll);
  v.armL.rotation.set(-0.3 * k, 0, 1.45 * k); v.armR.rotation.set(0.3 * k, 0, 1.45 * k);
  v.foreL.rotation.z = v.foreR.rotation.z = 0.35 * k;
};

/** Turned round, low over their lap, hands on her knees, grinding slow. */
const grind: Move = (v, t, _u, k) => {
  const g = Math.sin(t * 2.2);
  v.body.rotation.y = Math.PI * k;
  v.body.rotation.z = -0.26 * k;
  v.body.rotation.x = 0.2 * k * g;
  v.body.position.y = -0.3 * k * (0.7 + 0.3 * Math.sin(t * 4.4));
  v.legL.rotation.set(0.3 * k, 0, 0.55 * k); v.legR.rotation.set(-0.3 * k, 0, 0.55 * k);
  v.armL.rotation.z = v.armR.rotation.z = 0.8 * k;
  v.foreL.rotation.z = v.foreR.rotation.z = 0.3 * k;
};

const LAP: Move[] = [lean, grind, roll, drop];

/** Giving a lap dance, facing her customer. */
export function lapDancing(v: PedView, dt: number): void {
  const c = clock(v, dt, LAP.length);
  LAP[c.m](v, c.t, c.u, c.k, 1);
}

// ── On the pole ─────────────────────────────────────────────────────────────────────────────────

const local = new THREE.Vector3();

/** Stands the body `r` out from the pole at bearing `a` (0: where her spot is, in front of it) and
 *  turned `face` from looking away from it (π/2: her left side to it, π: facing it). */
function around(v: PedView, a: number, r: number, face: number, y: number): void {
  v.body.position.set(-POLE_D + r * Math.cos(a), y, -r * Math.sin(a));
  v.body.rotation.y = a + face;
}

/** A hand on the pole at `height` (metres off the floor). */
function grip(v: PedView, left: boolean, height: number, s: number): void {
  const b = v.body, ry = b.rotation.y, c = Math.cos(ry), sn = Math.sin(ry);
  const x = -POLE_D - b.position.x, z = -b.position.z;
  local.set((x * c - z * sn) / (s * b.scale.x), (height - b.position.y) / s, (x * sn + z * c) / (s * b.scale.z));
  if (left) reach(v.armL, v.foreL, SHOULDER_L, local, POLE_L);
  else reach(v.armR, v.foreR, SHOULDER_R, local, POLE_R);
}

/** Round the pole twice on one hand, feet off the floor, one knee up and the free arm out. */
const spin: Move = (v, _t, u, k, s) => {
  const e = u * u * (3 - 2 * u);
  around(v, Math.PI * 4 * e, POLE_D - 0.12 * k, Math.PI / 2, 0.22 * k);
  v.legL.rotation.z = 1.1 * k; v.legR.rotation.z = -0.35 * k; v.legR.rotation.x = -0.2 * k;
  grip(v, true, 1.95, s);
  v.armR.rotation.set(-1.3 * k, 0, 0.4 * k);
};

/** Back to the pole, both hands up behind on it, sliding down to a crouch with the knees open and up again. */
const slide: Move = (v, t, _u, k, s) => {
  const low = k * (0.5 - 0.5 * Math.cos(t * 1.1));
  around(v, 0, POLE_D - 0.22 * k, 0, -0.45 * low);
  v.body.rotation.x = 0.08 * k * Math.sin(t * 3.3);
  v.legL.rotation.set(0.55 * low, 0, 1.2 * low); v.legR.rotation.set(-0.55 * low, 0, 1.2 * low);
  grip(v, true, 1.75 - 0.4 * low, s); grip(v, false, 1.95 - 0.4 * low, s);
};

/** The inside leg hooked round the pole, leaning right out from it on one hand, going slowly round. */
const hook: Move = (v, t, u, k, s) => {
  around(v, Math.PI * u, POLE_D - 0.15 * k, Math.PI / 2, 0);
  v.body.rotation.x = 0.45 * k + 0.05 * k * Math.sin(t * 2);
  v.legL.rotation.set(-0.5 * k, 0, 1.2 * k);
  grip(v, true, 1.85, s);
  v.armR.rotation.set(-1.8 * k, 0, 1.2 * k); v.foreR.rotation.z = 0.2 * k;
};

/** Up the pole: both hands high, legs wrapped round it, turning once at the top and sliding down. */
const climb: Move = (v, _t, u, k, s) => {
  const up = k * Math.min(1, u / 0.35);
  around(v, Math.PI * 2 * Math.max(0, (u - 0.3) / 0.7), (POLE_D - 0.3) * k + 0.3 * (1 - k), Math.PI, 0.9 * up);
  v.legL.rotation.set(0.5 * up, 0, 0.9 * up); v.legR.rotation.set(-0.5 * up, 0, 0.6 * up);
  grip(v, true, 2.55 + 0.25 * up, s); grip(v, false, 2.2 + 0.25 * up, s);
};

const POLE: Move[] = [spin, slide, hook, climb];

/** Dancing on her pole (0.5 m behind her spot). */
export function poleDancing(v: PedView, dt: number, s: number): void {
  const c = clock(v, dt, POLE.length);
  POLE[c.m](v, c.t, c.u, c.k, s);
}

/** Sat down (on a seat or stool): lowered, thighs out in front, hands on the knees. */
export function sitting(v: PedView): void {
  v.body.position.y = -0.42;
  v.legL.rotation.z = v.legR.rotation.z = 1.45;
  v.armL.rotation.z = v.armR.rotation.z = 0.55;
  v.foreL.rotation.z = v.foreR.rotation.z = 0.5;
}
