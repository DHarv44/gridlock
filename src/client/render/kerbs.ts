// Kerbs (street audit G1): the pavement's edge stepping up 13 cm from the road, along every block
// edge with a street beside it. A ground chunk's kerbs are a mesh of its own, a child of the chunk
// (render/ground.ts), drawn with the chunk's material, so they wear its paint: the kerb stone is the
// painted kerb strip (red where there's no parking, noParkingPaint.ts), and behind it the paving
// rises to meet it. The ground itself stays flat, so the rise is short and people and cars still stand
// at 0. The kerb drops flush where people cross at a junction and across every driveway and gate,
// ramping down either side. Corners are mitred, square like the paint. From above it's the same
// paint as before, plus a thin lit or shaded face along the road.
import * as THREE from 'three';
import { ZONES } from '../../shared/packs';
import type { CityMap } from '../../shared/world/city';
import type { Block } from '../../shared/world/cityTypes';
import { insideApron, openings, type Apron } from '../../shared/world/driveway';
import { WORLD } from '../../shared/world/worldSpec';
import { type R, yardDrive } from './yardLayout';

/** The kerb's height, its face's lean back, the stone's depth (the painted kerb's, noParkingPaint
 *  KERB) and how far behind it the paving comes back down to the ground (m). */
const H = 0.13, BATTER = 0.02, STONE = 0.32, SLOPE = 0.7;
/** The depths of the profile's points in from the road's edge, and the share of H each stands at. */
const DEPTH = [0, BATTER, STONE, STONE + SLOPE], RISE = [0, 1, 1, 0];
/** Where the face takes its colour from: just inside the edge, on the painted kerb stone. */
const FACE_UV_DEPTH = 0.08;
/** A dropped kerb's ramp (m); sampling step along an edge (m); a junction's crossing, from its mouth. */
const RAMP = 0.9, STEP = 1, CROSS0 = 0.2, CROSS1 = 2.8;

/** One block edge: corner O, unit direction u along it, unit normal n into the block, its length,
 *  and the stretches of it with a kerb. `miter`: a run reaching the edge's end meets the next edge's. */
interface Edge { ox: number; oy: number; ux: number; uy: number; nx: number; ny: number; len: number; runs: [number, number][] }

const edgesOf = new WeakMap<Block, Edge[]>();
const apronsOf = new WeakMap<CityMap, Apron[]>();

function blockEdges(map: CityMap, b: Block): Edge[] {
  let out = edgesOf.get(b);
  if (out) return out;
  const r = b.rect;
  out = [
    { ox: r.x0, oy: r.y0, ux: 1, uy: 0, nx: 0, ny: 1, len: r.x1 - r.x0, runs: [] },
    { ox: r.x0, oy: r.y1, ux: 1, uy: 0, nx: 0, ny: -1, len: r.x1 - r.x0, runs: [] },
    { ox: r.x0, oy: r.y0, ux: 0, uy: 1, nx: 1, ny: 0, len: r.y1 - r.y0, runs: [] },
    { ox: r.x1, oy: r.y0, ux: 0, uy: 1, nx: -1, ny: 0, len: r.y1 - r.y0, runs: [] },
  ];
  let aprons = apronsOf.get(map);
  if (!aprons) apronsOf.set(map, aprons = openings(map));
  const near = aprons.filter((a) => a.x > r.x0 - 20 && a.x < r.x1 + 20 && a.y > r.y0 - 20 && a.y < r.y1 + 20);
  // A house's driveway crosses the pavement to the road (yardLayout.ts): the kerb drops there too.
  const drives: R[] = [];
  if (WORLD.modern) for (const li of b.lots) {
    const lot = map.city.lots[li];
    const d = lot.use === 'yard' ? yardDrive(lot) : null;
    if (d) drives.push(d);
  }
  for (const e of out) e.runs = runsOf(map, e, near, drives);
  edgesOf.set(b, out);
  return out;
}

/** Is there a kerb at `a` along the edge: a street outside, and no crossing or driveway here. */
function kerbAt(map: CityMap, e: Edge, a: number, aprons: Apron[], drives: R[]): boolean {
  const x = e.ox + e.ux * a, y = e.oy + e.uy * a;
  if (!map.onRoad(x - e.nx * 0.6, y - e.ny * 0.6)) return false;
  const px = x + e.nx * 0.05, py = y + e.ny * 0.05;
  if (aprons.some((ap) => insideApron(ap, px, py))) return false;
  if (drives.some((d) => px > d.x0 - 0.2 && px < d.x1 + 0.2 && py > d.y0 - 0.2 && py < d.y1 + 0.2)) return false;
  const node = map.nearestNode(px, py), along = e.ux !== 0;
  const mouth = along ? Math.abs(px - node.x) - node.wv / 2 : Math.abs(py - node.y) - node.wh / 2;
  const off = along ? Math.abs(Math.abs(py - node.y) - node.wh / 2) : Math.abs(Math.abs(px - node.x) - node.wv / 2);
  return !(off < 0.6 && mouth > CROSS0 && mouth < CROSS1);
}

function runsOf(map: CityMap, e: Edge, aprons: Apron[], drives: R[]): [number, number][] {
  const n = Math.max(1, Math.round(e.len / STEP));
  const at = (i: number) => (e.len * i) / n;
  const on = Array.from({ length: n + 1 }, (_, i) => kerbAt(map, e, at(i), aprons, drives));
  // Where it changes between two samples, to within a few centimetres.
  const edge = (lo: number, hi: number, loOn: boolean): number => {
    for (let k = 0; k < 5; k++) {
      const mid = (lo + hi) / 2;
      if (kerbAt(map, e, mid, aprons, drives) === loOn) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const runs: [number, number][] = [];
  let from = -1;
  for (let i = 0; i <= n; i++) {
    if (on[i] && from < 0) from = i === 0 ? 0 : edge(at(i - 1), at(i), false);
    if (!on[i] && from >= 0) { runs.push([from, edge(at(i - 1), at(i), true)]); from = -1; }
  }
  if (from >= 0) runs.push([from, e.len]);
  return runs.filter(([a, b]) => b - a > 0.3);
}

/** This ground chunk's kerbs, as a child of its mesh (centred on the chunk), or null if it has none. */
export function kerbMesh(map: CityMap, x0: number, y0: number, size: number, mat: THREE.Material): THREE.Mesh | null {
  if (!WORLD.modern || map.city.authored) return null;
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [];
  const cx = x0 + size / 2, cy = y0 + size / 2;
  const normal = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (const b of map.city.blocks) {
    const r = b.rect;
    if (r.x1 < x0 - 1 || r.x0 > x0 + size + 1 || r.y1 < y0 - 1 || r.y0 > y0 + size + 1) continue;
    if (ZONES[b.zone].layout === 'wild') continue;
    for (const e of blockEdges(map, b)) {
      // An edge belongs to the chunk its line runs through; its length is cut at the chunk's sides.
      const line = e.ux !== 0 ? e.oy : e.ox, lo = e.ux !== 0 ? x0 - e.ox : y0 - e.oy;
      if (line < (e.ux !== 0 ? y0 : x0) || line >= (e.ux !== 0 ? y0 : x0) + size) continue;
      for (const [from, to] of e.runs) {
        const a0 = Math.max(from, lo), a1 = Math.min(to, lo + size);
        if (a1 - a0 < 0.01) continue;
        addRun(e, from, to, a0, a1);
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

  /** The run [from, to] of edge e, the part of it [a0, a1] in this chunk. */
  function addRun(e: Edge, from: number, to: number, a0: number, a1: number): void {
    const miter0 = from === 0, miter1 = to === e.len;
    const height = (a: number) => H * Math.min(1, miter0 ? 1 : (a - from) / RAMP, miter1 ? 1 : (to - a) / RAMP);
    const ramps = [miter0 ? -1 : from + RAMP, miter1 ? -1 : to - RAMP];
    const cuts = [a0, a1, ...ramps].filter((a) => a >= a0 && a <= a1).sort((p, q) => p - q);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const s0 = cuts[k], s1 = cuts[k + 1];
      if (s1 - s0 < 0.005) continue;
      const h0 = height(s0), h1 = height(s1);
      for (let p = 0; p + 1 < DEPTH.length; p++) {
        // A run's corner end is cut on the diagonal, to meet the other edge's.
        const at = (s: number, d: number) => (s === 0 && miter0 ? d : s === e.len && miter1 ? e.len - d : s);
        const corner = (s: number, h: number, q: number): [number, number, number, number, number] => {
          const d = DEPTH[q], a = at(s, d);
          const x = e.ox + e.ux * a + e.nx * d, y = e.oy + e.uy * a + e.ny * d;
          const ud = p === 0 ? FACE_UV_DEPTH : d;
          const ux = e.ox + e.ux * a + e.nx * ud, uy = e.oy + e.uy * a + e.ny * ud;
          return [x, h * RISE[q], y, (ux - x0) / size, 1 - (uy - y0) / size];
        };
        // The profile's own normal: out of the face, up off the top, up and back off the slope.
        const h = Math.max(h0, h1), dd = DEPTH[p + 1] - DEPTH[p], dy = h * (RISE[p + 1] - RISE[p]);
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
