// The raised pavement (street audit G1; shared/world/pavement.ts says where and how high): along
// every block edge with a street beside it, a kerb stepping up 13 cm from the road, the whole
// pavement flat at that height, and a short slope back down into the lot behind. A ground chunk's
// pavement is a mesh of its own, a child of the chunk (render/ground.ts), drawn with the chunk's
// material, so it wears the chunk's paint: the kerb stone is the painted kerb strip (red where there's
// no parking, noParkingPaint.ts), the top the paving slabs. People, cars and street furniture stand on
// it (the client's groundAt adds pavementLift). The kerb drops flush where people cross at a junction
// and across every driveway and gate, ramping down either side. Corners are mitred, square like the
// paint. From above it's the same paint as before, plus a thin lit or shaded face along the road.
import * as THREE from 'three';
import type { CityMap } from '../../shared/world/city';
import { acrossShare, alongShare, DEPTH, KERB_H, type PavementEdge, pavementEdges, RAMP, raisedPavements } from '../../shared/world/pavement';

/** Where the face takes its colour from: just inside the edge, on the painted kerb stone. */
const FACE_UV_DEPTH = 0.08;

/** This ground chunk's pavement, as a child of its mesh (centred on the chunk), or null if it has none. */
export function kerbMesh(map: CityMap, x0: number, y0: number, size: number, mat: THREE.Material): THREE.Mesh | null {
  if (!raisedPavements(map)) return null;
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [];
  const cx = x0 + size / 2, cy = y0 + size / 2;
  const normal = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (const b of map.city.blocks) {
    const r = b.rect;
    if (r.x1 < x0 - 1 || r.x0 > x0 + size + 1 || r.y1 < y0 - 1 || r.y0 > y0 + size + 1) continue;
    for (const e of pavementEdges(map, b)) {
      // The part of an edge's pavement over this chunk (it paints with this chunk's texture): its
      // length cut at the chunk's sides, its depth where the chunk's edge crosses the pavement.
      const along = e.ux !== 0, lo = along ? x0 - e.ox : y0 - e.oy;
      const line = along ? e.oy : e.ox, n = along ? e.ny : e.nx, c0 = along ? y0 : x0;
      const dA = n > 0 ? c0 - line : line - (c0 + size);
      const dlo = Math.max(0, dA), dhi = Math.min(DEPTH[DEPTH.length - 1], dA + size);
      if (dhi - dlo < 0.005) continue;
      const ds = [dlo, ...DEPTH.filter((d) => d > dlo && d < dhi), dhi], rs = ds.map(acrossShare);
      for (const [from, to] of e.runs) {
        const a0 = Math.max(from, lo), a1 = Math.min(to, lo + size);
        if (a1 - a0 < 0.01) continue;
        addRun(e, from, to, a0, a1, ds, rs);
      }
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;

  /** The run [from, to] of edge e, the part of it [a0, a1] in this chunk, at depths `ds` (the share
   *  of the kerb's height at each, `rs`). */
  function addRun(e: PavementEdge, from: number, to: number, a0: number, a1: number, ds: number[], rs: number[]): void {
    const miter0 = from === 0 && e.miter[0], miter1 = to === e.len && e.miter[1];
    const height = (a: number) => KERB_H * alongShare(e, from, to, a);
    const ramps = [miter0 ? -1 : from + RAMP, miter1 ? -1 : to - RAMP];
    const cuts = [a0, a1, ...ramps].filter((a) => a >= a0 && a <= a1).sort((p, q) => p - q);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const s0 = cuts[k], s1 = cuts[k + 1];
      if (s1 - s0 < 0.005) continue;
      const h0 = height(s0), h1 = height(s1);
      for (let p = 0; p + 1 < ds.length; p++) {
        // A run's mitred corner end is cut on the diagonal, to meet the other edge's.
        const at = (s: number, d: number) => (s === 0 && miter0 ? d : s === e.len && miter1 ? e.len - d : s);
        const face = ds[p] < DEPTH[1];
        const corner = (s: number, h: number, q: number): [number, number, number, number, number] => {
          const d = ds[q], a = at(s, d);
          const x = e.ox + e.ux * a + e.nx * d, y = e.oy + e.uy * a + e.ny * d;
          const ud = face ? FACE_UV_DEPTH : d;
          const ux = e.ox + e.ux * a + e.nx * ud, uy = e.oy + e.uy * a + e.ny * ud;
          return [x, h * rs[q], y, (ux - x0) / size, 1 - (uy - y0) / size];
        };
        // The profile's own normal: out of the face, up off the top, up and back off the slope.
        const h = Math.max(h0, h1), dd = ds[p + 1] - ds[p], dy = h * (rs[p + 1] - rs[p]);
        normal.set(-dy * e.nx, dd, -dy * e.ny).normalize();
        const v = [corner(s0, h0, p), corner(s1, h1, p), corner(s1, h1, p + 1), corner(s0, h0, p + 1)];
        tri(v[0], v[1], v[2]);
        tri(v[0], v[2], v[3]);
      }
    }
  }

  /** One flat-shaded triangle, wound to face along `normal` (skipped where a ramp's foot has no face). */
  function tri(...v: [number, number, number, number, number][]): void {
    const [a, b, c] = v;
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    e1.cross(e2);
    if (e1.lengthSq() < 1e-10) return;
    for (const p of e1.dot(normal) >= 0 ? v : [a, c, b]) {
      pos.push(p[0] - cx, p[1], p[2] - cy);
      nrm.push(normal.x, normal.y, normal.z);
      uv.push(p[3], p[4]);
    }
  }
}
