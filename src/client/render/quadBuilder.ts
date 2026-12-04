// One merged mesh built from loose quads and triangles: each with a colour (a vertex colour) or a
// patch of a texture atlas (uv), its face turned toward a given side. Many small static pieces in
// one geometry draw in a single call.
import * as THREE from 'three';

export type V3 = [number, number, number];
/** A patch of the atlas: u0..u1 left to right, v0..v1 bottom to top. */
export interface UvRect { u0: number; v0: number; u1: number; v1: number }

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class QuadBuilder {
  private pos: number[] = [];
  private nrm: number[] = [];
  private col: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];
  /** Colour.set() takes the hex as sRGB and stores it in the linear working space vertex colours use. */
  private c = new THREE.Color();

  /** A rectangle from corner `p` spanning `r` (left to right as seen from its face) and `u`
   *  (bottom to top): the face is the side r × u points to. Coloured, or showing an atlas patch. */
  quad(p: V3, r: V3, u: V3, paint: string | UvRect): void {
    const n = unit(cross(r, u));
    const base = this.pos.length / 3;
    const corners: V3[] = [p, add(p, r), add(add(p, r), u), add(p, u)];
    const uvs = typeof paint === 'string' ? null : [[paint.u0, paint.v0], [paint.u1, paint.v0], [paint.u1, paint.v1], [paint.u0, paint.v1]];
    if (typeof paint === 'string') this.c.set(paint);
    corners.forEach((q, i) => {
      this.pos.push(...q);
      this.nrm.push(...n);
      if (uvs) this.uv.push(...uvs[i]);
      else this.col.push(this.c.r, this.c.g, this.c.b);
    });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** A coloured triangle, its face toward `facing`. */
  tri(a: V3, b: V3, c: V3, facing: V3, color: string): void {
    let n = unit(cross(sub(b, a), sub(c, a)));
    if (dot(n, facing) < 0) { [b, c] = [c, b]; n = scale(n, -1); }
    const base = this.pos.length / 3;
    this.c.set(color);
    for (const q of [a, b, c]) { this.pos.push(...q); this.nrm.push(...n); this.col.push(this.c.r, this.c.g, this.c.b); }
    this.idx.push(base, base + 1, base + 2);
  }

  /** A box (any parallelepiped) from corner `p` along edges `a`, `b`, `c`, every face outward. */
  box(p: V3, a: V3, b: V3, c: V3, color: string): void {
    const centre = add(add(add(p, a, 0.5), b, 0.5), c, 0.5);
    const face = (q: V3, r: V3, u: V3) => {
      const mid = add(add(q, r, 0.5), u, 0.5);
      if (dot(cross(r, u), sub(mid, centre)) < 0) this.quad(add(q, r), scale(r, -1), u, color);
      else this.quad(q, r, u, color);
    };
    face(p, a, b); face(add(p, c), a, b);
    face(p, a, c); face(add(p, b), a, c);
    face(p, b, c); face(add(p, a), b, c);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    if (this.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}
