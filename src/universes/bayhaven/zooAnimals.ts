// Bayhaven Zoo's animals (places.ts `exhibits`; world/grounds.ts lays out their pens). On the
// engine's mounts: `legs`, `flesh` (they bleed and lie down), nobody rides them, and they graze,
// ambling about their pen (server systems/graze.ts) until gunfire sends them bolting. They're drawn
// from Blender models (art/animals.py → client/models/animals.glb, coats colored in Blender); the
// box models here, in fractions of each one's size (x along, + the head end; y across; z up), stand
// in until it loads; legs tagged so the gait swings them, taking the hide's color (`body`, the
// palette index in `colors`). `stride` scales the horse-tuned strides to each animal's own.
import type { Paint, Part, VehicleSpec } from '../../shared/packs/types';

const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: Paint, tag?: Part['tag']): Part =>
  ({ x: [x0, x1], y: [y0, y1], z: [z0, z1], paint, ...(tag ? { tag } : {}) });
/** Both sides of the body: the part at y0..y1 (the right) and its mirror on the left. */
const pair = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: Paint): Part[] =>
  [b(x0, x1, y0, y1, z0, z1, paint), b(x0, x1, -y1, -y0, z0, z1, paint)];
/** Four legs up to `top`: the front pair at x0..x1, the rear at r0..r1, y0..y1 out from the middle. */
const legs4 = (x0: number, x1: number, r0: number, r1: number, y0: number, y1: number, top: number): Part[] => [
  b(x0, x1, -y1, -y0, 0, top, 'body', 'leg_fl'), b(x0, x1, y0, y1, 0, top, 'body', 'leg_fr'),
  b(r0, r1, -y1, -y0, 0, top, 'body', 'leg_rl'), b(r0, r1, y0, y1, 0, top, 'body', 'leg_rr'),
];
/** A bird's two legs (the walk swings them in turn). */
const legs2 = (x0: number, x1: number, y0: number, y1: number, top: number): Part[] =>
  [b(x0, x1, -y1, -y0, 0, top, 'body', 'leg_fl'), b(x0, x1, y0, y1, 0, top, 'body', 'leg_fr')];

/** Walk, trot, canter, gallop (m/s), pick-up and let-go (m/s²), turn rate standing and flat out. */
const G = (walk: number, trot: number, canter: number, gallop: number, accel: number, turnSlow: number, turnFast: number) =>
  ({ gaits: { walk, trot, canter, gallop, accel, slow: accel * 1.5, turnSlow, turnFast, back: walk / 2 }, maxSpeed: gallop, accel, turnRate: turnSlow });

const animal = { movement: 'legs' as const, material: 'flesh' as const, openTop: true, seats: 0, price: 0, roles: [], grazes: true,
  comesWhenCalled: false, stamina: { gallop: 15, recover: 0.5 }, brake: 10, reverse: 0.6, grip: 10 };
const nerve = (n: number) => ({ temper: { nerve: n, buck: 0, lame: 0.4 } });

const MANE = '#6b3e1e', TUSK = '#efe8d6', HORN = '#b8ad98', SPOT = '#7a4a22', WHITE = '#f2f2ee';

const lion = (): Part[] => [
  b(-0.36, 0.22, -0.42, 0.42, 0.42, 0.8, 'body'), b(0.15, 0.32, -0.4, 0.4, 0.45, 0.85, 'body'),
  b(0.22, 0.38, -0.5, 0.5, 0.55, 1.0, MANE), b(0.32, 0.47, -0.28, 0.28, 0.62, 0.92, 'body'), b(0.45, 0.5, -0.14, 0.14, 0.62, 0.74, '#e8d6b0'),
  b(-0.5, -0.36, -0.05, 0.05, 0.55, 0.62, 'body'), b(-0.53, -0.49, -0.08, 0.08, 0.5, 0.62, MANE),
  ...legs4(0.14, 0.24, -0.33, -0.23, 0.18, 0.4, 0.5),
];

const elephant = (): Part[] => [
  b(-0.42, 0.2, -0.34, 0.34, 0.38, 0.92, 'body'), b(0.18, 0.36, -0.24, 0.24, 0.55, 1.0, 'body'),
  ...pair(0.14, 0.26, 0.24, 0.5, 0.5, 0.95, '#6f6c69'),
  b(0.36, 0.44, -0.07, 0.07, 0.2, 0.72, 'body'), b(0.4, 0.48, -0.06, 0.06, 0.08, 0.24, 'body'),
  ...pair(0.36, 0.5, 0.11, 0.16, 0.42, 0.48, TUSK),
  b(-0.46, -0.42, -0.03, 0.03, 0.4, 0.75, 'body'),
  ...legs4(0.04, 0.18, -0.36, -0.22, 0.1, 0.3, 0.45),
];

const giraffe = (): Part[] => [
  b(-0.38, 0.1, -0.4, 0.4, 0.38, 0.6, 'body'),
  b(0.06, 0.2, -0.16, 0.16, 0.5, 0.75, 'body'), b(0.12, 0.26, -0.14, 0.14, 0.7, 0.92, 'body'),
  b(0.18, 0.42, -0.14, 0.14, 0.88, 0.98, 'body'), ...pair(0.2, 0.24, 0.04, 0.1, 0.98, 1.0, '#5a3a1e'),
  // Patches over the back and down the flanks (seen from above, too).
  b(-0.32, -0.22, -0.41, -0.1, 0.45, 0.61, SPOT), b(-0.3, -0.2, 0.12, 0.41, 0.47, 0.61, SPOT), b(-0.14, -0.04, -0.2, 0.15, 0.5, 0.61, SPOT),
  b(-0.08, 0.02, 0.22, 0.41, 0.42, 0.61, SPOT), b(-0.02, 0.08, -0.41, -0.18, 0.44, 0.61, SPOT), b(-0.38, -0.33, -0.05, 0.2, 0.5, 0.61, SPOT),
  b(0.07, 0.21, -0.17, 0.17, 0.6, 0.66, SPOT), b(0.13, 0.27, -0.15, 0.15, 0.78, 0.83, SPOT),
  b(-0.44, -0.38, -0.03, 0.03, 0.38, 0.58, 'body'),
  ...legs4(0, 0.07, -0.34, -0.27, 0.15, 0.35, 0.4),
];

const zebra = (): Part[] => [
  b(-0.3, 0.24, -0.5, 0.5, 0.46, 0.78, 'body'), b(0.18, 0.36, -0.3, 0.3, 0.62, 0.96, 'body'), b(0.33, 0.5, -0.24, 0.24, 0.76, 0.96, 'body'),
  b(0.44, 0.5, -0.16, 0.16, 0.76, 0.86, 'black'), b(0.2, 0.3, -0.1, 0.1, 0.92, 1.0, 'black'), b(-0.44, -0.29, -0.06, 0.06, 0.5, 0.72, 'black'),
  ...[-0.24, -0.12, 0, 0.12].map((x) => b(x, x + 0.045, -0.51, 0.51, 0.46, 0.79, 'black')),
  b(0.24, 0.28, -0.31, 0.31, 0.64, 0.97, 'black'), b(0.38, 0.41, -0.25, 0.25, 0.77, 0.97, 'black'),
  ...legs4(0.13, 0.21, -0.25, -0.17, 0.22, 0.44, 0.48),
];

const rhino = (): Part[] => [
  b(-0.42, 0.22, -0.46, 0.46, 0.3, 0.88, 'body'), b(0, 0.2, -0.4, 0.4, 0.6, 0.95, 'body'),
  b(0.2, 0.42, -0.24, 0.24, 0.32, 0.7, 'body'), b(0.38, 0.46, -0.06, 0.06, 0.6, 0.92, HORN), b(0.3, 0.35, -0.05, 0.05, 0.65, 0.8, HORN),
  ...pair(0.22, 0.26, 0.16, 0.22, 0.68, 0.8, 'body'), b(-0.46, -0.42, -0.03, 0.03, 0.45, 0.7, 'body'),
  ...legs4(0.08, 0.2, -0.36, -0.24, 0.14, 0.4, 0.36),
];

const bear = (): Part[] => [
  b(-0.4, 0.2, -0.45, 0.45, 0.35, 0.88, 'body'), b(0.05, 0.22, -0.38, 0.38, 0.6, 1.0, 'body'),
  b(0.2, 0.42, -0.26, 0.26, 0.5, 0.82, 'body'), b(0.4, 0.5, -0.12, 0.12, 0.5, 0.66, '#8a6a4a'), b(0.48, 0.51, -0.05, 0.05, 0.58, 0.66, 'black'),
  ...pair(0.24, 0.3, 0.16, 0.26, 0.8, 0.9, 'body'),
  ...legs4(0.1, 0.24, -0.38, -0.24, 0.15, 0.4, 0.42),
];

const penguin = (): Part[] => [
  b(-0.4, 0.3, -0.4, 0.4, 0.12, 0.85, 'body'), b(0.25, 0.36, -0.3, 0.3, 0.14, 0.78, WHITE),
  b(-0.25, 0.3, -0.3, 0.3, 0.78, 1.0, 'body'), b(0.3, 0.5, -0.06, 0.06, 0.86, 0.92, '#e8a33a'), ...pair(0.1, 0.28, 0.3, 0.31, 0.84, 0.94, '#f2c94c'),
  ...pair(-0.2, 0.15, 0.4, 0.5, 0.35, 0.75, 'body'),
  ...legs2(0, 0.3, 0.06, 0.3, 0.12),
];

/** A dromedary: a tan coat over paler legs (the hide color), one hump, the neck bowed forward. */
const TAN = '#8a6236', MUZZLE = '#5e4228';
const camel = (): Part[] => [
  b(-0.34, 0.18, -0.4, 0.4, 0.5, 0.78, TAN), b(-0.2, 0.04, -0.3, 0.3, 0.78, 0.95, TAN), b(-0.14, -0.02, -0.2, 0.2, 0.95, 1.0, TAN),
  b(0.16, 0.3, -0.14, 0.14, 0.55, 0.74, TAN), b(0.28, 0.38, -0.12, 0.12, 0.66, 0.9, TAN),
  b(0.34, 0.5, -0.13, 0.13, 0.84, 0.97, TAN), b(0.46, 0.5, -0.1, 0.1, 0.84, 0.9, MUZZLE), ...pair(0.35, 0.39, 0.1, 0.16, 0.95, 1.0, TAN),
  b(-0.4, -0.34, -0.03, 0.03, 0.5, 0.72, MUZZLE),
  ...legs4(0.08, 0.15, -0.3, -0.23, 0.18, 0.36, 0.52),
];

/** A black panther: long, low and lean, all black, a long tail held low with its tip curled up. */
const PANTHER_EYE = '#c9b23a';
const panther = (): Part[] => [
  b(-0.3, 0.18, -0.42, 0.42, 0.36, 0.68, 'body'), b(0.12, 0.28, -0.36, 0.36, 0.4, 0.74, 'body'),
  b(0.26, 0.4, -0.3, 0.3, 0.5, 0.8, 'body'), b(0.38, 0.45, -0.18, 0.18, 0.52, 0.68, 'body'), ...pair(0.33, 0.37, 0.12, 0.2, 0.68, 0.74, PANTHER_EYE),
  b(-0.5, -0.3, -0.05, 0.05, 0.3, 0.38, 'body'), b(-0.5, -0.46, -0.05, 0.05, 0.38, 0.5, 'body'),
  ...legs4(0.12, 0.22, -0.28, -0.18, 0.18, 0.38, 0.45),
];

export const ZOO_ANIMALS: VehicleSpec[] = [
  { ...animal, id: 'lion', name: 'Lion', length: 2.4, width: 0.8, height: 1.15, mass: 190, hp: 150, ...nerve(0.7), ...G(1.2, 3, 7, 16, 6, 2.8, 1.4), colors: [10], stride: 0.85, model: lion() },
  { ...animal, id: 'elephant', name: 'Elephant', length: 4.6, width: 2.6, height: 3.2, mass: 5000, hp: 900, ...nerve(0.5), ...G(1.4, 2.5, 4, 6.5, 1.5, 1.0, 0.6), colors: [3], stride: 1.2, model: elephant() },
  { ...animal, id: 'giraffe', name: 'Giraffe', length: 4.0, width: 1.0, height: 5.2, mass: 1100, hp: 400, ...nerve(0.3), ...G(1.3, 3, 6, 13, 3, 1.4, 0.8), colors: [10], stride: 1.6, model: giraffe() },
  { ...animal, id: 'zebra', name: 'Zebra', length: 2.4, width: 0.75, height: 1.45, mass: 350, hp: 160, ...nerve(0.25), ...G(1.6, 3.8, 6.5, 15, 5, 3.0, 1.5), colors: [0], stride: 0.95, model: zebra() },
  { ...animal, id: 'rhino', name: 'Rhinoceros', length: 3.6, width: 1.3, height: 1.75, mass: 2300, hp: 800, ...nerve(0.6), ...G(1.2, 3, 6, 12, 3.5, 1.6, 0.8), colors: [3], stride: 1.0, model: rhino() },
  { ...animal, id: 'bear', name: 'Grizzly Bear', length: 2.2, width: 0.95, height: 1.2, mass: 300, hp: 220, ...nerve(0.7), ...G(1.1, 2.5, 5, 13, 4, 2.4, 1.2), colors: [13], stride: 0.8, model: bear() },
  { ...animal, id: 'penguin', name: 'Penguin', length: 0.5, width: 0.45, height: 0.75, mass: 30, hp: 25, ...nerve(0.4), ...G(0.4, 0.8, 1.2, 1.8, 1.5, 2.5, 2.0), colors: [1], stride: 0.3, model: penguin() },
  // Not on show: the one that got out. Now and then it jumps one of the city's bums (systems/stalker.ts).
  { ...animal, id: 'panther', name: 'Black Panther', length: 2.2, width: 0.5, height: 0.8, mass: 60, hp: 90, grazes: false,
    ...G(1.1, 3, 8, 17, 9, 3.4, 1.8), colors: [1], stride: 0.7, model: panther(), stalks: { prey: ['bum', 'bum_woman'], every: 1800 } },
  { ...animal, id: 'camel', name: 'Camel', length: 3.0, width: 0.9, height: 2.1, mass: 500, hp: 260, ...nerve(0.4), ...G(1.4, 3.5, 7, 12, 3, 1.8, 1.0), colors: [14], stride: 1.3, model: camel() },
];
