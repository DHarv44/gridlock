// A zoo pen's floor as its book has it (render/zooPens.ts): its ground's colour with a little texture
// and the pool where it has one, painted onto a sheet laid just over the city's ground paint (which
// has the pen as the city laid it out: render/groundsPaint.ts), so a new floor or a pool dug shows
// at once without repainting the ground.
import * as THREE from 'three';
import type { Rect } from '../../shared/math';
import { POOL, POOL_EDGE, speckle } from './groundsPaint';

/** Pixels a metre, and the most a side. */
const RES = 4, MAX = 256;
/** How high over the ground paint it lies. */
const LIFT = 0.03;

export function penFloor(r: Rect, color: string, pool: Rect | undefined, seed: number): THREE.Mesh {
  const w = r.x1 - r.x0, h = r.y1 - r.y0;
  const c = document.createElement('canvas');
  c.width = Math.min(MAX, Math.ceil(w * RES)); c.height = Math.min(MAX, Math.ceil(h * RES));
  const g = c.getContext('2d')!;
  // Drawn in world metres: the canvas's top row is the pen's y0 edge.
  g.setTransform(c.width / w, 0, 0, c.height / h, -r.x0 * (c.width / w), -r.y0 * (c.height / h));
  g.fillStyle = color; g.fillRect(r.x0, r.y0, w, h);
  speckle(g, r, seed);
  if (pool) {
    g.fillStyle = POOL_EDGE; g.fillRect(pool.x0 - 0.4, pool.y0 - 0.4, pool.x1 - pool.x0 + 0.8, pool.y1 - pool.y0 + 0.8);
    g.fillStyle = POOL; g.fillRect(pool.x0, pool.y0, pool.x1 - pool.x0, pool.y1 - pool.y0);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const geo = new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = new THREE.Mesh(geo, mat);
  m.position.set((r.x0 + r.x1) / 2, LIFT, (r.y0 + r.y1) / 2);
  m.receiveShadow = true;
  m.userData.floor = true; // its own sheet and canvas: disposed with it (render/zooPens.ts)
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  return m;
}
