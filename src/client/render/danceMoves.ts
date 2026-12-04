// A dancer's moves (render/pedPoses.ts runs them): on the floor, giving a lap dance, and on the pole.
// Each poses the ped's limbs fully held; pedPoses blends one into the next. They keep time to one
// beat (BEAT), shared by everyone in the club (`b` is the club's clock), so a stage moves to the
// same music without moving in step: each dancer is at a different move. `u` is how far through
// the move (0..1), for moves that travel (a turn, a lap of the spot, a climb).
//
// The rig (render/pedMesh.ts): the body turns on y, leans sideways on x and bends forward on z
// (negative) or arches back (positive); a leg or arm on z swings forward (an arm up past 1.6 is
// overhead), on x out to the side; a forearm on z bends at the elbow, a shin on z (negative) at the
// knee.
import * as THREE from 'three';
import { POLE_L, POLE_R, reach, SHOULDER_L, SHOULDER_R } from './armIk';
import type { PedView } from './pedMesh';

export type Move = (v: PedView, b: number, u: number, s: number) => void;

/** One beat (rad/s): about 100 to the minute. */
const BEAT = (2 * Math.PI * 100) / 60;
const HALF = BEAT / 2, BAR = BEAT / 4, SLOW = BEAT / 8;
/** A pole dancer stands this far in front of her pole (the plans put her there, facing the room). */
export const POLE_D = 0.5;
const smooth = (x: number) => { const e = Math.max(0, Math.min(1, x)); return e * e * (3 - 2 * e); };

// ── On the floor ────────────────────────────────────────────────────────────────────────────────

/** Hips rolling side to side, a slow turn one way and back, one arm up and the other rolling. */
const roll: Move = (v, b) => {
  const beat = Math.sin(b * BAR), half = Math.sin(b * SLOW);
  v.body.rotation.y = 0.9 * Math.sin(b * SLOW / 2);
  v.body.rotation.x = 0.16 * beat;
  v.body.position.y = -0.06 * Math.abs(beat);
  v.legL.rotation.z = 0.25 * Math.max(0, beat); v.legR.rotation.z = -0.25 * Math.max(0, -beat);
  v.armL.rotation.set(-0.2, 0, 2.6 + 0.3 * half); v.foreL.rotation.z = 0.4;
  v.armR.rotation.set(0.2, 0, 1.4 + 1.1 * Math.max(0, half)); v.foreR.rotation.z = 0.8 - 0.5 * half;
};

/** A slow lap of her spot, a step on every other beat, hips swinging, one hand on her hip. */
const strut: Move = (v, b, u) => {
  const R = 0.4, a = Math.PI * 2 * smooth(u * 1.15), step = Math.sin(b * HALF);
  v.body.position.set(-R + R * Math.cos(a), -0.03 * Math.abs(step), -R * Math.sin(a));
  v.body.rotation.y = a + Math.PI / 2;
  v.body.rotation.x = 0.13 * step;
  v.legL.rotation.z = 0.42 * step; v.legR.rotation.z = -0.42 * step;
  v.armL.rotation.set(-0.65, 0, -0.25); v.foreL.rotation.z = 1.7;
  v.armR.rotation.z = -0.35 * step; v.foreR.rotation.z = 0.25 + 0.3 * Math.max(0, step);
};

/** Both arms up, the body rolling through in a wave, knees dipping, turning slowly all the way round. */
const wave: Move = (v, b, u) => {
  const w = Math.sin(b * HALF);
  v.body.rotation.y = Math.PI * 2 * smooth(u);
  v.body.rotation.z = 0.14 * w;
  v.body.position.y = -0.08 * (1 + Math.sin(b * HALF - 1));
  v.legL.rotation.z = v.legR.rotation.z = 0.18 * (1 + w);
  v.armL.rotation.set(-0.3, 0, 2.8); v.armR.rotation.set(0.3, 0, 2.8);
  v.foreL.rotation.z = v.foreR.rotation.z = 0.5 + 0.4 * Math.sin(b * HALF + 1);
};

/** Dropping low and coming back up slow, hands sliding down the thighs and up again. */
const drop: Move = (v, b) => {
  const low = 0.5 - 0.5 * Math.cos(b * SLOW);
  v.body.position.y = -0.42 * low;
  v.body.rotation.x = 0.1 * Math.sin(b * HALF);
  v.legL.rotation.set(0.45 * low, 0, 1.25 * low); v.legR.rotation.set(-0.45 * low, 0, 1.25 * low);
  v.shinL.rotation.z = v.shinR.rotation.z = -1.7 * low;
  v.armL.rotation.set(0.15 * low, 0, 0.5 * low + 2.4 * (1 - low)); v.armR.rotation.set(-0.15 * low, 0, 0.5 * low + 2.4 * (1 - low));
  v.foreL.rotation.z = v.foreR.rotation.z = 0.6;
};

/** Down on her knees, arching back and rolling forward, hands running up over her head and down. */
const kneel: Move = (v, b) => {
  const r = Math.sin(b * BAR);
  // Knees on the floor (the thighs straight down from the hips), shins flat out behind.
  v.body.position.y = -0.62;
  v.body.rotation.z = 0.12 + 0.24 * r;
  v.body.rotation.x = 0.08 * Math.sin(b * HALF);
  v.legL.rotation.set(0.12, 0, -0.12 - 0.24 * r); v.legR.rotation.set(-0.12, 0, -0.12 - 0.24 * r);
  v.shinL.rotation.z = v.shinR.rotation.z = -1.45;
  v.armL.rotation.set(-0.3, 0, 1.9 + 0.9 * r); v.armR.rotation.set(0.3, 0, 1.9 + 0.9 * r);
  v.foreL.rotation.z = v.foreR.rotation.z = 0.9 - 0.5 * r;
};

/** Turned away from the room, bent forward with hands on the knees, the hips shaking. */
const shake: Move = (v, b) => {
  const sh = Math.sin(b * BEAT * 2);
  v.body.rotation.y = Math.PI;
  v.body.rotation.z = -0.38;
  v.body.rotation.x = 0.12 * sh;
  v.body.position.y = -0.1 + 0.03 * Math.abs(sh);
  v.legL.rotation.z = v.legR.rotation.z = 0.3;
  v.shinL.rotation.z = v.shinR.rotation.z = -0.45;
  v.armL.rotation.z = v.armR.rotation.z = 0.75;
  v.foreL.rotation.z = v.foreR.rotation.z = 0.3;
};

/** Folding slowly down over her legs, then whipping up and arching back, every four beats. */
const flip: Move = (v, b) => {
  const p = ((b * BEAT) / (2 * Math.PI) / 4) % 1;
  const down = p < 0.65 ? smooth(p / 0.65) : 1 - smooth((p - 0.65) / 0.35);
  const arch = p < 0.65 ? 0 : Math.sin(((p - 0.65) / 0.35) * Math.PI);
  v.body.rotation.z = -0.95 * down + 0.28 * arch;
  v.body.position.y = -0.1 * down;
  v.legL.rotation.x = 0.12; v.legR.rotation.x = -0.12;
  v.armL.rotation.set(-0.2, 0, 0.5 * down + 2.7 * arch); v.armR.rotation.set(0.2, 0, 0.5 * down + 2.7 * arch);
  v.foreL.rotation.z = v.foreR.rotation.z = 0.2 + 0.5 * arch;
};

export const FLOOR: Move[] = [roll, strut, wave, drop, kneel, flip, shake];

// ── A lap dance: right up close to whoever's paying ────────────────────────────────────────────

/** Leaning in over them, hands on their shoulders, hips rolling slow. */
const lean: Move = (v, b) => {
  const r = Math.sin(b * BAR);
  v.body.rotation.z = -0.32;
  v.body.rotation.x = 0.15 * r;
  v.body.position.y = -0.16 + 0.05 * Math.sin(b * HALF);
  v.legL.rotation.z = 0.2 * Math.max(0, r); v.legR.rotation.z = -0.2 * Math.max(0, -r);
  v.armL.rotation.set(-0.3, 0, 1.45); v.armR.rotation.set(0.3, 0, 1.45);
  v.foreL.rotation.z = v.foreR.rotation.z = 0.35;
};

/** Turned round, low over their lap, hands on her knees, grinding slow. */
const grind: Move = (v, b) => {
  const g = Math.sin(b * BAR);
  v.body.rotation.y = Math.PI;
  v.body.rotation.z = -0.26;
  v.body.rotation.x = 0.2 * g;
  v.body.position.y = -0.3 * (0.7 + 0.3 * Math.sin(b * HALF));
  v.legL.rotation.set(0.3, 0, 0.55); v.legR.rotation.set(-0.3, 0, 0.55);
  v.shinL.rotation.z = v.shinR.rotation.z = -0.8;
  v.armL.rotation.z = v.armR.rotation.z = 0.8;
  v.foreL.rotation.z = v.foreR.rotation.z = 0.3;
};

/** Hands in her hair, elbows high, hips drawing slow circles, turning a little one way and back. */
const hair: Move = (v, b) => {
  v.body.rotation.y = 0.35 * Math.sin(b * SLOW);
  v.body.rotation.x = 0.18 * Math.sin(b * BAR);
  v.body.rotation.z = 0.1 * Math.cos(b * BAR);
  v.body.position.y = -0.08 + 0.05 * Math.sin(b * HALF);
  v.legL.rotation.z = 0.15 * Math.max(0, Math.sin(b * BAR)); v.legR.rotation.z = 0.15 * Math.max(0, -Math.sin(b * BAR));
  v.armL.rotation.set(-0.55, 0, 2.85); v.armR.rotation.set(0.55, 0, 2.85);
  v.foreL.rotation.z = v.foreR.rotation.z = 2.1;
};

/** Turned away, bent right over with her hands on her knees, swaying side to side. */
const bend: Move = (v, b) => {
  v.body.rotation.y = Math.PI;
  v.body.rotation.z = -0.72;
  v.body.rotation.x = 0.2 * Math.sin(b * BAR);
  v.body.position.y = -0.06;
  v.legL.rotation.x = 0.18; v.legR.rotation.x = -0.18;
  v.armL.rotation.z = v.armR.rotation.z = 0.55;
  v.foreL.rotation.z = v.foreR.rotation.z = 0.15;
};

export const LAP: Move[] = [lean, hair, grind, roll, bend, drop];

// ── On the pole ─────────────────────────────────────────────────────────────────────────────────

const local = new THREE.Vector3();

/** Stands the body `r` out from the pole at bearing `a` (0: where her spot is, in front of it) and
 *  turned `face` from looking away from it (π/2: her left side to it, π: facing it). */
function around(v: PedView, a: number, r: number, face: number, y: number): void {
  v.body.position.set(-POLE_D + r * Math.cos(a), y, -r * Math.sin(a));
  v.body.rotation.y = a + face;
}

/** A hand on the pole at `height` (meters off the floor). */
function grip(v: PedView, left: boolean, height: number, s: number): void {
  const b = v.body, ry = b.rotation.y, c = Math.cos(ry), sn = Math.sin(ry);
  const x = -POLE_D - b.position.x, z = -b.position.z;
  local.set((x * c - z * sn) / (s * b.scale.x), (height - b.position.y) / s, (x * sn + z * c) / (s * b.scale.z));
  if (left) reach(v.armL, v.foreL, SHOULDER_L, local, POLE_L);
  else reach(v.armR, v.foreR, SHOULDER_R, local, POLE_R);
}

/** Round the pole twice on one hand, feet off the floor, one knee up and the free arm out. */
const spin: Move = (v, _b, u, s) => {
  around(v, Math.PI * 4 * smooth(u), POLE_D - 0.12, Math.PI / 2, 0.22 * Math.sin(Math.PI * u));
  v.legL.rotation.z = 1.1; v.legR.rotation.set(-0.2, 0, -0.35);
  v.shinL.rotation.z = -1.4; v.shinR.rotation.z = -0.5;
  grip(v, true, 1.95, s);
  v.armR.rotation.set(-1.3, 0, 0.4);
};

/** Back to the pole, both hands up behind on it, sliding down to a crouch with the knees open and up again. */
const slide: Move = (v, b, _u, s) => {
  const low = 0.5 - 0.5 * Math.cos(b * SLOW);
  around(v, 0, POLE_D - 0.22, 0, -0.45 * low);
  v.body.rotation.x = 0.08 * Math.sin(b * HALF);
  v.legL.rotation.set(0.55 * low, 0, 1.2 * low); v.legR.rotation.set(-0.55 * low, 0, 1.2 * low);
  v.shinL.rotation.z = v.shinR.rotation.z = -1.6 * low;
  grip(v, true, 1.75 - 0.4 * low, s); grip(v, false, 1.95 - 0.4 * low, s);
};

/** Both hands on the pole, knees tucked up together, swinging once round it off the floor. */
const fireman: Move = (v, _b, u, s) => {
  const e = smooth(u);
  around(v, Math.PI * 2 * e, POLE_D - 0.1, Math.PI / 2, 0.32 * Math.sin(Math.PI * u));
  v.legL.rotation.set(0.05, 0, 1.25); v.legR.rotation.set(-0.05, 0, 1.15);
  v.shinL.rotation.z = -1.9; v.shinR.rotation.z = -1.8;
  grip(v, true, 2.05, s); grip(v, false, 1.55, s);
};

/** The inside leg hooked round the pole, leaning right out from it on one hand, going slowly round. */
const hook: Move = (v, b, u, s) => {
  around(v, Math.PI * smooth(u), POLE_D - 0.15, Math.PI / 2, 0);
  v.body.rotation.x = 0.45 + 0.05 * Math.sin(b * BAR);
  v.legL.rotation.set(-0.5, 0, 1.2);
  v.shinL.rotation.z = -1.5; // hooked round the pole at the knee
  grip(v, true, 1.85, s);
  v.armR.rotation.set(-1.8, 0, 1.2); v.foreR.rotation.z = 0.2;
};

/** Facing the pole, hands high on it, rolling her body against it in slow waves. */
const press: Move = (v, b, _u, s) => {
  const w = Math.sin(b * BAR);
  around(v, 0, POLE_D - 0.28, Math.PI, -0.1 * (1 + Math.sin(b * BAR - 1.2)));
  v.body.rotation.z = 0.22 * w;
  v.body.rotation.x = 0.06 * Math.sin(b * HALF);
  v.legL.rotation.z = v.legR.rotation.z = 0.15 * (1 - w);
  grip(v, true, 2.05, s); grip(v, false, 1.9, s);
};

/** Up the pole: both hands high, legs wrapped round it, turning once at the top. */
const climb: Move = (v, _b, u, s) => {
  const up = smooth(u / 0.35);
  around(v, Math.PI * 2 * smooth((u - 0.3) / 0.7), POLE_D - 0.3, Math.PI, 0.9 * up);
  v.legL.rotation.set(0.5 * up, 0, 0.9 * up); v.legR.rotation.set(-0.5 * up, 0, 0.6 * up);
  v.shinL.rotation.z = -1.3 * up; v.shinR.rotation.z = -0.9 * up;
  grip(v, true, 2.55 + 0.25 * up, s); grip(v, false, 2.2 + 0.25 * up, s);
};

/** Sat high on the pole, gripping it with her legs, one hand above her and the other arm out, turning slowly. */
const perch: Move = (v, b, u, s) => {
  around(v, Math.PI * 0.75 * smooth(u), POLE_D - 0.3, Math.PI / 2, 1.15);
  v.body.rotation.z = 0.12 + 0.06 * Math.sin(b * BAR);
  v.legL.rotation.set(0.1, 0, 1.35); v.legR.rotation.set(-0.1, 0, 0.35);
  v.shinL.rotation.z = -1.2; v.shinR.rotation.z = -0.6;
  grip(v, true, 2.9, s);
  v.armR.rotation.set(1.05, 0, 1.5 + 0.25 * Math.sin(b * SLOW)); v.foreR.rotation.z = 0.2;
};

/** In this order: the climb leads up to the perch, and the perch slides down into the spin. */
export const POLE: Move[] = [spin, slide, fireman, hook, press, climb, perch];
