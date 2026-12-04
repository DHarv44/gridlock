// A workshop's workbench top (render/fixtureTops.ts calls in): an engineer's vice bolted to the front
// edge at one end, then along the bench a red tool chest, a parts tray, a drill or a coil of cable,
// and spanners, a hammer and a saw hung on the pegboard behind (render/furniture.ts draws the board).
// Looks only.
import type { Rng } from '../../shared/rng';
import type { Add, Frame } from './fixtureFrame';

const STEEL = '#8d949b', DARK = '#2b2d30', RED = '#b3302a', BLUE = '#2f5fa8';

export function workbenchTop(f: Frame, top: number, rng: Rng, add: Add): void {
  // The vice: its body on the front edge, the jaws standing up, the handle out over the edge.
  const vu = f.L > 2 ? 0.35 : f.L / 2;
  add(f.at(vu - 0.1, vu + 0.1, 0.02, 0.22), top, 0.08, '#3d5a7a');
  add(f.at(vu - 0.09, vu + 0.09, 0.0, 0.05), top + 0.08, 0.07, STEEL);
  add(f.at(vu - 0.01, vu + 0.01, -0.12, 0.02), top + 0.1, 0.02, STEEL);
  for (let u = vu + 0.45; u + 0.4 < f.L - 0.1; u += rng.range(0.6, 0.95)) {
    const what = rng.int(0, 4), v = f.D * 0.55;
    if (what === 0) { // the tool chest, its drawers' lines toward the front
      add(f.at(u, u + 0.5, v - 0.15, v + 0.15), top, 0.26, RED);
      add(f.at(u + 0.03, u + 0.47, v - 0.155, v - 0.15), top + 0.09, 0.01, DARK);
    } else if (what === 1) add(f.at(u, u + 0.34, v - 0.12, v + 0.12), top, 0.06, BLUE); // parts tray
    else if (what === 2) { // a drill on its side
      add(f.at(u, u + 0.22, v - 0.04, v + 0.04), top, 0.07, '#e0a526');
      add(f.at(u + 0.06, u + 0.1, v - 0.03, v + 0.03), top, 0.16, DARK);
    } else if (what === 3) add(f.at(u, u + 0.28, v - 0.14, v + 0.14), top, 0.05, '#d86a1e'); // a coil of cable
    else add(f.at(u, u + 0.4, v - 0.03, v + 0.03), top, 0.02, STEEL); // a steel rule and offcuts
  }
  // On the pegboard: tools hung at head height, a little out from the board.
  for (let u = 0.3; u + 0.3 < f.L; u += rng.range(0.35, 0.6)) {
    const tall = rng.range(0.18, 0.4);
    add(f.at(u, u + rng.range(0.04, 0.12), f.D - 0.06, f.D - 0.02), top + 0.35 + rng.range(0, 0.25), tall, rng.pick([STEEL, DARK, RED, '#7a5a3a']));
  }
}
