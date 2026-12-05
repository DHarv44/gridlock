// What a big blast adds to the fireball (render/effects.ts explosion), so it reads at eye level as
// well as from above: a white first flash, a taller fireball, a ring of dust running out along the
// ground, chunks of debris thrown up that fall back and lie there, and a column of smoke that hangs
// three or four seconds.
import type { ParticleLayer } from './particles';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function blastExtras(add: ParticleLayer, alpha: ParticleLayer, x: number, y: number, g: number, radius: number): void {
  // The first frame: white hot, the size of the blast.
  add.spawn({ x, y, z: g + 1.2, size: radius * 2.6, max: 0.07, r: 1, g: 1, b: 1, a: 1 });
  // The fireball climbing: big soft balls going up and out, orange to deep red.
  for (let k = 0; k < 10; k++) {
    const a = rnd(0, Math.PI * 2), s = rnd(0.5, 2.5);
    add.spawn({ x: x + Math.cos(a) * rnd(0, 1), y: y + Math.sin(a) * rnd(0, 1), z: g + rnd(0.8, 2.2), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(2, 5),
      size: rnd(2.5, 4) * (radius / 7 + 0.4), grow: 5, max: rnd(0.45, 0.8), r: 1, g: rnd(0.35, 0.6), b: 0.12, a: 0.95, drag: 2 });
  }
  // A ring of dust racing out along the ground.
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2 + rnd(-0.1, 0.1), s = rnd(9, 13);
    alpha.spawn({ x, y, z: g + 0.35, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 0.3, size: rnd(1.2, 2), grow: 3, max: rnd(0.9, 1.3),
      r: 0.52, g: 0.47, b: 0.4, a: 0.55, drag: 3.2 });
  }
  // Debris: dark chunks thrown up, falling back to lie a while.
  for (let k = 0; k < 14; k++) {
    const a = rnd(0, Math.PI * 2), s = rnd(3, 9);
    alpha.spawn({ x, y, z: g + 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(4, 9), fall: 9.8, land: g + 0.05, keep: true,
      size: rnd(0.12, 0.28), max: rnd(3, 5), r: 0.1, g: 0.09, b: 0.08, a: 1, drag: 0.4, spin: rnd(-8, 8) });
  }
  // The smoke column: rising slowly, spreading, hanging on.
  for (let k = 0; k < 16; k++) {
    alpha.spawn({ x: x + rnd(-0.8, 0.8), y: y + rnd(-0.8, 0.8), z: g + rnd(1, 3), vx: rnd(-0.4, 0.4), vy: rnd(-0.4, 0.4), vz: rnd(1.5, 3.2),
      size: rnd(2, 3.2), grow: 1.4, max: rnd(3, 4.2), r: 0.16, g: 0.15, b: 0.14, a: 0.6, drag: 0.5 });
  }
}
