// Parks, plazas and the zoo's walks furnished (world/parkLayout.ts places everything, so the server
// seats you on the bench drawn here): benches, post-top lamps that light up at night, trash cans,
// planters, and a fountain in the middle of a park's plaza, its basin scaled to the plan and the
// tiered centerpiece standing in the water. Models from Blender (art/park.py); until they load, or if
// they fail, a plain box bench stands in so a bench is still where you can sit.
import * as THREE from 'three';
import type { City } from '../../shared/world/cityTypes';
import { BENCH_D, BENCH_L, parkPieces } from '../../shared/world/parkLayout';
import { Batch, lambert, UNIT } from './instancing';
import { parkModel } from './models';
import { buildParkBenches } from './parkBenches';
import { PropBatches } from './propBatches';

/** A park lamp's lantern (art/park.py park_lamp): where its glow and light go. */
const LANTERN_Y = 3.62;
/** The fountain basin is built 4 m in radius. */
const BASIN_R = 4;

/** The bandstand is built 4 m in radius (art/square_pieces.py). */
const BANDSTAND_R = 4;

const MODEL = { bench: 'bench', lamp: 'park_lamp', bin: 'park_bin', planter: 'planter', memorial: 'square_memorial', statue: 'square_statue',
  bandstand: 'bandstand', clock: 'square_clock' } as const;

/** Draws them; `lamps` are the park lamps' heads, for the night glow (render/lampLight.ts). The
 *  squares' monuments go into `monuments` on their own, so December's tree can stand in their place
 *  (render/holidayView.ts). */
export function buildParks(scene: THREE.Scene, city: City, monuments: THREE.Object3D = scene): { x: number; y: number; h: number }[] {
  const props = new PropBatches(parkModel), heart = new PropBatches(parkModel);
  const boxes = new Batch(UNIT.box(), lambert());
  const lamps: { x: number; y: number; h: number }[] = [];
  const pieces = parkPieces(city);
  const benches = buildParkBenches(scene, pieces, parkModel);
  for (const p of pieces) {
    if (benches && p.kind === 'bench') continue;
    if (p.kind === 'fountain') {
      const r = p.r ?? BASIN_R, s = r / BASIN_R;
      props.add('fountain_basin', p.x, p.y, 0, s, 1, s);
      const t = Math.min(1.25, Math.max(0.45, r / BASIN_R));
      props.add('fountain_tier', p.x, p.y, 0, t, t, t);
      continue;
    }
    const scale = p.kind === 'planter' ? (p.r ?? 1.1) / 1.1 : p.kind === 'bandstand' ? (p.r ?? BANDSTAND_R) / BANDSTAND_R : 1;
    if (p.kind === 'memorial' || p.kind === 'statue') { heart.add(MODEL[p.kind], p.x, p.y, p.angle); continue; }
    if (props.add(MODEL[p.kind], p.x, p.y, p.angle, scale, 1, scale)) {
      if (p.kind === 'lamp') lamps.push({ x: p.x, y: p.y, h: LANTERN_Y });
      continue;
    }
    // Stand-in: a seat at the right height with a back.
    if (p.kind === 'bench') {
      const bx = -Math.cos(p.angle) * (BENCH_D / 2 - 0.05), by = -Math.sin(p.angle) * (BENCH_D / 2 - 0.05);
      const along = Math.abs(Math.cos(p.angle)) < 0.7;
      boxes.add(p.x, 0, p.y, along ? BENCH_L : 0.45, 0.45, along ? 0.45 : BENCH_L, '#6b4a30');
      boxes.add(p.x + bx, 0.45, p.y + by, along ? BENCH_L : 0.06, 0.42, along ? 0.06 : BENCH_L, '#6b4a30');
    }
  }
  props.build(scene);
  heart.build(monuments);
  boxes.build(scene);
  return lamps;
}
