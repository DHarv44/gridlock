// What things on a room's walls are drawn with (render/wallDecor.ts places them, wallItems.ts draws
// each): the room's inside wall faces, and a builder that lays boxes and discs flat against a face (so
// far along it, so far off it, so high) or anywhere in the room, lit or glowing, into two merged meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rect } from '../../shared/math';
import type { Rng } from '../../shared/rng';

/** A face of the room's walls: the plane x = c (`ax` 'x') or y = c, from `lo` to `hi` along it,
 *  facing into the room along +`ax` (n 1) or -`ax` (n -1). */
export interface Face { ax: 'x' | 'y'; c: number; lo: number; hi: number; n: 1 | -1 }

/** Every face of the room's walls that looks into the room (both sides of a partition), at least
 *  `min` long: the shell's inside faces, the back room's, the kitchen's. */
export function facesOf(room: Rect, walls: { rect: Rect }[], min = 0.8): Face[] {
  const out: Face[] = [];
  const within = (ax: 'x' | 'y', c: number) => (ax === 'x' ? c > room.x0 - 0.01 && c < room.x1 + 0.01 : c > room.y0 - 0.01 && c < room.y1 + 0.01);
  for (const { rect: r } of walls) {
    const alongX = r.x1 - r.x0 >= r.y1 - r.y0;
    const lo = alongX ? Math.max(r.x0, room.x0) : Math.max(r.y0, room.y0), hi = alongX ? Math.min(r.x1, room.x1) : Math.min(r.y1, room.y1);
    if (hi - lo < min) continue;
    const ax = alongX ? 'y' : 'x';
    for (const [c, n] of [[alongX ? r.y0 : r.x0, -1], [alongX ? r.y1 : r.x1, 1]] as const) {
      if (within(ax, c) && within(ax, c + n * 0.3)) out.push({ ax, c, lo, hi, n });
    }
  }
  return out;
}

/** The floor rect a span of a face covers, from `off0` to `off1` out from it. */
export function footOf(f: Face, s0: number, s1: number, off0: number, off1: number): Rect {
  const a = f.c + f.n * off0, b = f.c + f.n * off1;
  return f.ax === 'x' ? { x0: Math.min(a, b), x1: Math.max(a, b), y0: s0, y1: s1 } : { x0: s0, x1: s1, y0: Math.min(a, b), y1: Math.max(a, b) };
}

/** A point on the floor `off` out from a face at `s` along it. */
export const pointOf = (f: Face, s: number, off: number): { x: number; y: number } =>
  f.ax === 'x' ? { x: f.c + f.n * off, y: s } : { x: s, y: f.c + f.n * off };

/** Text: a few strips of `color` in rows down a panel. */
export function lines(b: WallBuilder, f: Face, s0: number, s1: number, y0: number, y1: number, off: number, color: string, rng: Rng, glow = false): void {
  const rows = Math.max(1, Math.floor((y1 - y0) / 0.07));
  for (let k = 0; k < rows; k++) {
    const y = y1 - 0.04 - k * 0.07, len = (s1 - s0) * rng.range(0.45, 0.95);
    b.slab(f, s0, s0 + len, y - 0.022, y, off, off + 0.004, color, glow);
  }
}

export class WallBuilder {
  private lit: THREE.BufferGeometry[] = [];
  private glow: THREE.BufferGeometry[] = [];

  /** A box over a floor rect from `y0` up to `y1`. */
  box(r: Rect, y0: number, y1: number, color: string, glow = false): void {
    if (r.x1 - r.x0 < 0.001 || r.y1 - r.y0 < 0.001 || y1 - y0 < 0.001) return;
    this.push(new THREE.BoxGeometry(r.x1 - r.x0, y1 - y0, r.y1 - r.y0).translate((r.x0 + r.x1) / 2, (y0 + y1) / 2, (r.y0 + r.y1) / 2), color, glow);
  }

  /** A flat piece on a face: `s0`..`s1` along it, `y0`..`y1` up it, `off0`..`off1` out from it. */
  slab(f: Face, s0: number, s1: number, y0: number, y1: number, off0: number, off1: number, color: string, glow = false): void {
    this.box(footOf(f, s0, s1, off0, off1), y0, y1, color, glow);
  }

  /** A disc on a face, centered at `s` along it and `y` up, radius `r`, `off0`..`off1` out from it. */
  disc(f: Face, s: number, y: number, r: number, off0: number, off1: number, color: string, glow = false): void {
    const g = new THREE.CylinderGeometry(r, r, off1 - off0, 20);
    if (f.ax === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2);
    const p = pointOf(f, s, (off0 + off1) / 2);
    this.push(g.translate(p.x, y, p.y), color, glow);
  }

  /** The two meshes (lit, then glowing), or null with nothing in them. */
  build(): THREE.Group | null {
    if (!this.lit.length && !this.glow.length) return null;
    const g = new THREE.Group();
    const add = (parts: THREE.BufferGeometry[], m: THREE.Material) => {
      if (!parts.length) return;
      g.add(new THREE.Mesh(mergeGeometries(parts)!, m));
      for (const p of parts) p.dispose();
    };
    add(this.lit, new THREE.MeshLambertMaterial({ vertexColors: true }));
    add(this.glow, new THREE.MeshBasicMaterial({ vertexColors: true }));
    return g;
  }

  private push(g: THREE.BufferGeometry, color: string, glow: boolean): void {
    const c = new THREE.Color(color), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (glow ? this.glow : this.lit).push(g);
  }
}
