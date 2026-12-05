// What a big blast adds to the fireball (render/effects.ts explosion), so it reads at eye level as
// well as from above: a white first flash, a climbing fireball, a ring of dust running out along the
// ground, chunks of debris thrown up that fall back and lie there, and a column of smoke that hangs
// three or four seconds. Drawn on layers turned to face the camera (`fire` glowing, `smoke` not), so
// they're round from the street, not flat on the ground and seen edge on.
import type { ParticleLayer } from './particles';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function blastExtras(fire: ParticleLayer, smoke: ParticleLayer, x: number, y: number, g: number, radius: number): void {
  const k = radius / 7 + 0.4;
  // The first frame: white hot, the size of the blast.
  fire.spawn({ x, y, z: g + 1.4, size: radius * 1.8, max: 0.08, r: 1, g: 1, b: 1, a: 1 });
  // The fireball climbing: big soft balls going up and out, orange to deep red.
  for (let n = 0; n < 16; n++) {
    const a = rnd(0, Math.PI * 2), s = rnd(0.5, 3);
    fire.spawn({ x: x + Math.cos(a) * rnd(0, 1), y: y + Math.sin(a) * rnd(0, 1), z: g + rnd(0.6, 2), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(2, 5),
      size: rnd(2, 3.4) * k, grow: 3, max: rnd(0.45, 0.85), r: 1, g: rnd(0.35, 0.65), b: 0.12, a: 0.9, drag: 2 });
  }
  // A ring of dust racing out along the ground.
  for (let n = 0; n < 28; n++) {
    const a = (n / 28) * Math.PI * 2 + rnd(-0.1, 0.1), s = rnd(9, 13);
    smoke.spawn({ x, y, z: g + 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 0.3, size: rnd(1, 1.6), grow: 2.5, max: rnd(0.9, 1.3),
      r: 0.55, g: 0.5, b: 0.43, a: 0.6, drag: 3.2 });
  }
  // Debris: dark chunks thrown up, falling back to lie a while.
  for (let n = 0; n < 14; n++) {
    const a = rnd(0, Math.PI * 2), s = rnd(3, 9);
    smoke.spawn({ x, y, z: g + 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(4, 9), fall: 9.8, land: g + 0.08, keep: true,
      size: rnd(0.14, 0.3), max: rnd(3, 5), r: 0.1, g: 0.09, b: 0.08, a: 1, drag: 0.4 });
  }
  // The smoke column: rising slowly, spreading, hanging on.
  for (let n = 0; n < 18; n++) {
    smoke.spawn({ x: x + rnd(-0.8, 0.8), y: y + rnd(-0.8, 0.8), z: g + rnd(1, 3.5), vx: rnd(-0.4, 0.4), vy: rnd(-0.4, 0.4), vz: rnd(1.5, 3.2),
      size: rnd(2, 3.2) * k, grow: 1.2, max: rnd(3, 4.2), r: 0.17, g: 0.16, b: 0.15, a: 0.55, drag: 0.5 });
  }
}
