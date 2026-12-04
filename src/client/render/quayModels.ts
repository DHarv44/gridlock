// The quay's fittings as Blender models (art/docks.py; street audit T2): the seafront railing (a
// concrete upstand, steel posts and two tube rails, in bays fitted to each run; the collision is still
// the run's box, world/waterfront.ts), and on each dock timber mooring piles at its corners and two
// cast-iron bollards along its outer edge. water.ts draws its plain boxes when the models aren't there.
import * as THREE from 'three';
import type { Rect } from '../../shared/math';
import { Batch, lambert } from './instancing';
import { docksModel, type Model } from './models';

/** A railing bay's length in the model (m), and the upstand's width. */
const BAY = 2, KERB_W = 0.28;

/** One Batch per part of a model, each drawn in the part's own colour. */
function kit(m: Model) {
  const parts = m.parts.map((p) => ({ color: `#${p.color.getHexString(THREE.SRGBColorSpace)}`, batch: new Batch(p.geometry, lambert()) }));
  return {
    add: (x: number, y: number, z: number, sx: number, sy: number, sz: number, rot: number) => {
      for (const p of parts) p.batch.add(x, y, z, sx, sy, sz, p.color, rot);
    },
    build: (scene: THREE.Scene) => { for (const p of parts) p.batch.build(scene); },
  };
}

/** The seafront railing along `runs`; false if the models aren't loaded. */
export function quayRails(scene: THREE.Scene, runs: Rect[]): boolean {
  const bayM = docksModel('rail_bay'), postM = docksModel('rail_post');
  if (!bayM || !postM) return false;
  const bay = kit(bayM), post = kit(postM);
  for (const r of runs) {
    const alongX = r.x1 - r.x0 >= r.y1 - r.y0;
    const len = alongX ? r.x1 - r.x0 : r.y1 - r.y0, thick = alongX ? r.y1 - r.y0 : r.x1 - r.x0;
    const n = Math.max(1, Math.round(len / BAY)), step = len / n;
    const at = (s: number): [number, number] => alongX ? [r.x0 + s, (r.y0 + r.y1) / 2] : [(r.x0 + r.x1) / 2, r.y0 + s];
    const rot = alongX ? 0 : Math.PI / 2;
    for (let k = 0; k < n; k++) {
      const [x, z] = at((k + 0.5) * step);
      bay.add(x, 0, z, step / BAY, 1, thick / KERB_W, rot);
    }
    const [x, z] = at(len);
    post.add(x, 0, z, 1, 1, 1, rot);
  }
  bay.build(scene);
  post.build(scene);
  return true;
}

/** Each dock's piles and bollards; false if the models aren't loaded. `isWater` finds its outer edge. */
export function dockFittings(scene: THREE.Scene, docks: Rect[], isWater: (x: number, y: number) => boolean): boolean {
  const pileM = docksModel('pile'), bollardM = docksModel('bollard');
  if (!pileM || !bollardM) return false;
  const pile = kit(pileM), bollard = kit(bollardM);
  for (const d of docks) {
    for (const x of [d.x0 + 0.18, d.x1 - 0.18]) for (const y of [d.y0 + 0.18, d.y1 - 0.18]) pile.add(x, 0.12, y, 1, 1, 1, 0);
    // The outer edge: the side with water beyond it.
    const cx = (d.x0 + d.x1) / 2, cy = (d.y0 + d.y1) / 2, w = d.x1 - d.x0, h = d.y1 - d.y0;
    const sides: [number, number, number, number][] = [[cx, d.y0 - 1, 0, -1], [cx, d.y1 + 1, 0, 1], [d.x0 - 1, cy, -1, 0], [d.x1 + 1, cy, 1, 0]];
    const out = sides.find(([x, y]) => isWater(x, y)) ?? sides[1];
    const [, , nx, ny] = out;
    for (const t of [0.25, 0.75]) {
      const x = nx ? (nx > 0 ? d.x1 - 0.4 : d.x0 + 0.4) : d.x0 + w * t;
      const y = ny ? (ny > 0 ? d.y1 - 0.4 : d.y0 + 0.4) : d.y0 + h * t;
      bollard.add(x, 0.11, y, 1, 1, 1, 0);
    }
  }
  pile.build(scene);
  bollard.build(scene);
  return true;
}
