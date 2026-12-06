// The generated country buildings' geometry kit: the same shapes art/kit.py builds the Blender models
// from (boxes, side-view prisms, lathed rounds), made at load from a building's footprint instead of
// read from rural.glb. Each building is laid out in its own frame, as the models are (origin at the
// footprint's middle, Z up, its front toward +X, +Y along it), every face in a color and one of three
// looks:
//   body   walls, trim, porches: snow settles on whatever faces up
//   roof   roofs and overhangs: snow, and they open up over the player (playerFade.ts)
//   lit    windows lit at night: a dark pane by day, glowing with the street lamps after dark
// place() turns a building into the world; build() makes one mesh per look.
import * as THREE from 'three';
import { markBuilding } from '../buildingPicking';
import { ownInstance } from '../hideable';
import { lampHeadMaterial } from '../lampLight';
import { playerFade } from '../playerFade';
import { withSnow } from '../seasonLook';

export type Look = 'body' | 'roof' | 'lit';
type V3 = [number, number, number];
interface Buf { pos: number[]; nor: number[]; col: number[] }
const LOOKS: Look[] = ['body', 'roof', 'lit'];
const empty = (): Record<Look, Buf> => ({ body: { pos: [], nor: [], col: [] }, roof: { pos: [], nor: [], col: [] }, lit: { pos: [], nor: [], col: [] } });

const tmp = new THREE.Color();
const rgb = (hex: string): V3 => { tmp.set(hex); return [tmp.r, tmp.g, tmp.b]; };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** One building's faces, in its own frame. */
export class Shapes {
  readonly b = empty();

  /** A triangle facing `out` (its winding is put right to match). */
  tri(a: V3, b: V3, c: V3, out: V3, color: string, look: Look = 'body'): void {
    const n = norm(cross(sub(b, a), sub(c, a)));
    const flip = dot(n, out) < 0;
    const buf = this.b[look], k = rgb(color), f = flip ? [n[0] * -1, n[1] * -1, n[2] * -1] : n;
    for (const p of flip ? [a, c, b] : [a, b, c]) { buf.pos.push(...p); buf.nor.push(...f); buf.col.push(...k); }
  }

  /** A flat quad a-b-c-d (in order around its edge) facing `out`. */
  quad(a: V3, b: V3, c: V3, d: V3, out: V3, color: string, look: Look = 'body'): void {
    this.tri(a, b, c, out, color, look);
    this.tri(a, c, d, out, color, look);
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, look: Look = 'body', bottom = false): void {
    const p = (x: number, y: number, z: number): V3 => [x, y, z];
    this.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), [0, 0, 1], color, look);
    if (bottom) this.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), [0, 0, -1], color, look);
    this.quad(p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1), [1, 0, 0], color, look);
    this.quad(p(x0, y0, z0), p(x0, y1, z0), p(x0, y1, z1), p(x0, y0, z1), [-1, 0, 0], color, look);
    this.quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), [0, 1, 0], color, look);
    this.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), [0, -1, 0], color, look);
  }

  /** A side-view polygon [(x, z)] extruded along Y from y0 to y1 (gables, roofs, porches, stairs).
   *  `along` 'x' extrudes along X instead, the polygon then in (y, z). Concave is fine. */
  prism(poly: [number, number][], y0: number, y1: number, color: string, look: Look = 'body', along: 'y' | 'x' = 'y'): void {
    const P = (u: number, z: number, w: number): V3 => (along === 'y' ? [u, w, z] : [w, u, z]);
    const side: V3 = along === 'y' ? [0, 1, 0] : [1, 0, 0];
    let area = 0;
    for (let i = 0; i < poly.length; i++) { const [a, b] = [poly[i], poly[(i + 1) % poly.length]]; area += a[0] * b[1] - b[0] * a[1]; }
    const ccw = area > 0;
    const pts = poly.map(([u, z]) => new THREE.Vector2(u, z));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const [a, b, c] = [poly[i], poly[j], poly[k]];
      this.tri(P(a[0], a[1], y1), P(b[0], b[1], y1), P(c[0], c[1], y1), side, color, look);
      this.tri(P(a[0], a[1], y0), P(b[0], b[1], y0), P(c[0], c[1], y0), [-side[0], -side[1], -side[2]], color, look);
    }
    for (let i = 0; i < poly.length; i++) {
      const [a, b] = [poly[i], poly[(i + 1) % poly.length]];
      const du = b[0] - a[0], dz = b[1] - a[1];
      // Outward in the profile's plane: right of the edge if it runs counterclockwise.
      const ou = ccw ? dz : -dz, oz = ccw ? -du : du;
      this.quad(P(a[0], a[1], y0), P(b[0], b[1], y0), P(b[0], b[1], y1), P(a[0], a[1], y1), P(ou, oz, 0), color, look);
    }
  }

  /** A surface of revolution around the vertical through (cx, cy): `prof` [(z, r)] bottom to top.
   *  `caps` closes the ends that have a radius. */
  lathe(prof: [number, number][], cx: number, cy: number, n: number, color: string, look: Look = 'body', caps = true): void {
    const ring = (z: number, r: number) => Array.from({ length: n }, (_, k): V3 => {
      const t = (2 * Math.PI * k) / n;
      return [cx + r * Math.cos(t), cy + r * Math.sin(t), z];
    });
    const rings = prof.map(([z, r]) => ring(z, r));
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % n], c = rings[i + 1][(k + 1) % n], d = rings[i + 1][k];
      const t = (2 * Math.PI * (k + 0.5)) / n, dr = prof[i][1] - prof[i + 1][1], dz = prof[i + 1][0] - prof[i][0];
      const out: V3 = [Math.cos(t) * dz, Math.sin(t) * dz, dr];
      if (prof[i + 1][1] < 1e-4) this.tri(a, b, d, out, color, look);
      else if (prof[i][1] < 1e-4) this.tri(a, c, d, out, color, look);
      else this.quad(a, b, c, d, out, color, look);
    }
    if (!caps) return;
    for (const [i, up] of [[0, -1], [prof.length - 1, 1]] as const) {
      if (prof[i][1] < 1e-4) continue;
      const r = rings[i], c: V3 = [cx, cy, prof[i][0]];
      for (let k = 0; k < n; k++) this.tri(c, r[k], r[(k + 1) % n], [0, 0, up], color, look);
    }
  }

  /** Into `into` (world buffers), standing at (x, y) on the ground at height z, its +X along world
   *  angle `angle` (its +Y then lands along (sin a, -cos a), as the models do). three.js is Y up. */
  place(into: Record<Look, Buf>, x: number, y: number, z: number, angle: number): void {
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const look of LOOKS) {
      const src = this.b[look], dst = into[look];
      for (let i = 0; i < src.pos.length; i += 3) {
        const [px, py, pz] = [src.pos[i], src.pos[i + 1], src.pos[i + 2]];
        const [nx, ny, nz] = [src.nor[i], src.nor[i + 1], src.nor[i + 2]];
        dst.pos.push(x + px * c + py * s, z + pz, y + px * s - py * c);
        dst.nor.push(nx * c + ny * s, nz, nx * s - ny * c);
      }
      dst.col.push(...src.col);
    }
  }
}

/** World buffers for a group of buildings (a farm's), made into meshes: each a single instance, so
 *  a building that's `owner` (its index; -1 none) hides with the walk-in cutaway like the city's
 *  shells (hideable.ts); picked as lot `lot`'s (buildingPicking.ts). */
export class ShapeBatch {
  readonly b = empty();
  build(scene: THREE.Object3D, mats: Record<Look, THREE.Material>, owner = -1, lot?: number): THREE.Mesh[] {
    const out: THREE.Mesh[] = [], one = new THREE.Matrix4();
    for (const look of LOOKS) {
      const src = this.b[look];
      if (!src.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(src.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(src.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(src.col, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.InstancedMesh(g, mats[look], 1);
      mesh.setMatrixAt(0, one);
      if (owner >= 0) ownInstance(owner, mesh, 0, one);
      if (lot !== undefined) markBuilding(mesh, lot);
      mesh.computeBoundingSphere();
      mesh.castShadow = look !== 'lit';
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      out.push(mesh);
    }
    return out;
  }
}

/** The three looks' materials, shared by every generated building. */
export function shapeMaterials(): Record<Look, THREE.Material> {
  const body = withSnow(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const roof = withSnow(playerFade.wrap(new THREE.MeshLambertMaterial({ vertexColors: true })));
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: lampHeadMaterial.emissive.clone() });
  // Lit with the street lamps: the lamp heads' level, read each frame.
  Object.defineProperty(lit, 'emissiveIntensity', { get: () => lampHeadMaterial.emissiveIntensity, set: () => {} });
  return { body, roof, lit };
}
