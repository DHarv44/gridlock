// A commercial kitchen's working tops (render/fixtureTops.ts calls in): the cooking line as the
// pieces it's made of (a flat-top griddle, a range of burners, the fryers) under a steel hood, and a
// prep table with boards, bowls and a stack of plates. Looks only.
import type { Rng } from '../../shared/rng';
import type { Frame, Add } from './fixtureFrame';

const STEEL = '#b8bdc2', DARK = '#1c1c1e', GRATE = '#3d3d40', OIL = '#8a6a2a';

/** The cooking line: units about 0.9 m wide side by side, the hood over the lot. */
export function stoveTop(f: Frame, top: number, rng: Rng, add: Add): void {
  const n = Math.max(1, Math.round(f.L / 0.9)), w = f.L / n;
  for (let k = 0; k < n; k++) {
    const u0 = k * w + 0.04, u1 = (k + 1) * w - 0.04, kind = k % 3;
    add(f.at(u0, u1, 0.04, f.D - 0.04), top, 0.01, STEEL);
    if (kind === 0) add(f.at(u0 + 0.05, u1 - 0.05, 0.1, f.D - 0.12), top + 0.01, 0.01, '#4a4a4c'); // griddle
    else if (kind === 1) {
      for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.7], [0.75, 0.7]]) {
        const u = u0 + (u1 - u0) * a, v = f.D * b;
        add(f.at(u - 0.11, u + 0.11, v - 0.11, v + 0.11), top + 0.01, 0.015, GRATE);
        if (rng.chance(0.35)) add(f.at(u - 0.12, u + 0.12, v - 0.12, v + 0.12), top + 0.025, 0.12, '#9aa0a6'); // a pot
      }
    } else {
      for (const a of [0.28, 0.72]) { const u = u0 + (u1 - u0) * a; add(f.at(u - 0.16, u + 0.16, 0.12, f.D - 0.16), top + 0.005, 0.01, OIL); }
    }
  }
  // The hood's back against the wall above head height (kept narrow: from above you see the line).
  add(f.at(0, f.L, f.D - 0.28, f.D), 1.9, 0.5, '#9ea4aa');
}

/** A prep table: a cutting board or two, a bowl, a stack of plates, a tub of something. */
export function prepTop(f: Frame, top: number, rng: Rng, add: Add): void {
  add(f.at(0, f.L, 0, f.D), top, 0.01, STEEL);
  for (let u = 0.2; u + 0.5 < f.L - 0.1; u += rng.range(0.7, 1.1)) {
    const what = rng.int(0, 3), v = f.D / 2;
    if (what === 0) add(f.at(u, u + 0.45, v - 0.15, v + 0.15), top + 0.01, 0.02, '#c9a874'); // board
    else if (what === 1) add(f.at(u, u + 0.3, v - 0.15, v + 0.15), top + 0.01, 0.1, '#e9e6de'); // bowl
    else if (what === 2) add(f.at(u, u + 0.26, v - 0.13, v + 0.13), top + 0.01, 0.12, '#f4f3ee'); // plates
    else add(f.at(u, u + 0.3, v - 0.12, v + 0.12), top + 0.01, 0.15, rng.pick(['#d8402f', '#3f9a4a', '#f2c14e'])); // tub
  }
  if (f.D > 0.5) add(f.at(0.05, f.L - 0.05, 0.02, 0.06), top + 0.01, 0.005, DARK);
}
