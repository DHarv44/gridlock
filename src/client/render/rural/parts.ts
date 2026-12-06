// Pieces the generated country buildings share (render/rural/): windows with their trim, doors,
// steps, pitched and gambrel roofs, the colors the Blender models use (art/rural_materials.py). In
// the building's frame: front +X, +Y along, Z up. A face is named by its outward side: '+x' the
// front wall at X = plane, '-x' the back, '+y' / '-y' the ends; `u` is along the face (Y on an X
// face, X on a Y face).
import type { Look, Shapes } from './shapes';

export type Face = '+x' | '-x' | '+y' | '-y';

export const C = {
  trim: '#ecebe6', pane: '#46525c', lit: '#4a5560', dark: '#2a2b2c', stone: '#8c877d', brick: '#8f4a38',
  block: '#8f8d87', porch: '#80858a', wood: '#8f7a5e', galv: '#c0c4c4', tin: '#5f6163', concrete: '#a9a7a0',
};

/** A box on a face: `o0..o1` out from the wall's plane, `u0..u1` along it, `z0..z1` up. */
export function slab(s: Shapes, face: Face, plane: number, u0: number, u1: number, o0: number, o1: number, z0: number, z1: number, color: string, look: Look = 'body'): void {
  const sg = face[0] === '+' ? 1 : -1;
  const [a, b] = [plane + sg * o0, plane + sg * o1].sort((p, q) => p - q);
  if (face[1] === 'x') s.box(a, b, u0, u1, z0, z1, color, look);
  else s.box(u0, u1, a, b, z0, z1, color, look);
}

/** A sash window centered at `u`, `w` wide, z0..z1: white casing, the pane (lit: glows at night),
 *  the meeting rail and middle bar; shutters either side in `shutter`'s color, if given. */
export function window(s: Shapes, face: Face, plane: number, u: number, z0: number, z1: number, w: number, lit: boolean, shutter?: string): void {
  slab(s, face, plane, u - w / 2 - 0.09, u + w / 2 + 0.09, 0, 0.05, z0 - 0.12, z1 + 0.09, C.trim);
  slab(s, face, plane, u - w / 2, u + w / 2, 0, 0.07, z0, z1, lit ? C.lit : C.pane, lit ? 'lit' : 'body');
  const zm = (z0 + z1) / 2;
  slab(s, face, plane, u - w / 2, u + w / 2, 0, 0.09, zm - 0.035, zm + 0.035, C.trim);
  slab(s, face, plane, u - 0.025, u + 0.025, 0, 0.09, z0, z1, C.trim);
  slab(s, face, plane, u - w / 2 - 0.12, u + w / 2 + 0.12, 0, 0.12, z0 - 0.16, z0 - 0.08, C.trim);
  if (shutter) for (const d of [-1, 1]) {
    const c = u + d * (w / 2 + 0.33);
    slab(s, face, plane, c - 0.22, c + 0.22, 0, 0.06, z0, z1, shutter);
  }
}

/** A door 0.95 m wide from `z` up, in `color`, cased in white, a lamp over it. */
export function door(s: Shapes, face: Face, plane: number, u: number, z: number, color: string, w = 0.95): void {
  slab(s, face, plane, u - w / 2 - 0.1, u + w / 2 + 0.1, 0, 0.05, z, z + 2.2, C.trim);
  slab(s, face, plane, u - w / 2, u + w / 2, 0, 0.07, z, z + 2.1, color);
  slab(s, face, plane, u + w / 2 + 0.25, u + w / 2 + 0.43, 0, 0.18, z + 1.9, z + 2.15, '#e8d9b0', 'lit');
}

/** Steps up `rise` to a floor, out from a face at `plane`, `n` treads, `w` wide at `u`. */
export function steps(s: Shapes, face: Face, plane: number, u: number, rise: number, n: number, w: number, color: string): void {
  for (let k = 0; k < n; k++) slab(s, face, plane, u - w / 2, u + w / 2, 0, 0.32 * (n - k), 0, rise * (k + 1) / (n + 1), color);
}

/** A pitched roof with its ridge along Y over X x0..x1 (eaves at `eave`, ridge at `ridge`), from
 *  y0 to y1: two slabs overhanging by `ov`, white fascia and rakes, a ridge cap; the gable ends'
 *  triangles in `wall` (their color) if given. */
export function gableRoof(s: Shapes, x0: number, x1: number, y0: number, y1: number, eave: number, ridge: number, color: string, wall?: string, ov = 0.4, eo = 0.3): void {
  const cx = (x0 + x1) / 2, slope = (ridge - eave) / (x1 - cx), t = 0.14;
  if (wall) for (const [ga, gb] of [[y0, y0 + 0.02], [y1 - 0.02, y1]]) s.prism([[x0, eave], [x1, eave], [cx, ridge]], ga, gb, wall);
  for (const xe of [x0 - ov, x1 + ov]) {
    const ze = eave - ov * slope, sg = xe > cx ? 1 : -1;
    s.prism([[xe, ze], [cx, ridge], [cx, ridge + t], [xe, ze + t]], y0 - eo, y1 + eo, color, 'roof');
    s.prism([[xe, ze - 0.16], [xe + sg * 0.04, ze - 0.16], [xe + sg * 0.04, ze + t], [xe, ze]], y0 - eo, y1 + eo, C.trim, 'roof');
    // The rake boards down the gable ends.
    for (const [ra, rb] of [[y0 - eo, y0 - eo + 0.06], [y1 + eo - 0.06, y1 + eo]]) {
      s.prism([[xe, ze - 0.16], [cx, ridge - 0.16], [cx, ridge + t + 0.01], [xe, ze + t + 0.01]], ra, rb, C.trim, 'roof');
    }
  }
  s.prism([[cx - 0.2, ridge + t - 0.04], [cx, ridge + t + 0.06], [cx + 0.2, ridge + t - 0.04]], y0 - eo, y1 + eo, shadeHex(color, 0.7), 'roof');
}

/** A gambrel roof (the barn's) over X -hw..hw along Y y0..y1: profile [(x, z)] from the eave out to
 *  the ridge on one side, mirrored; the gable ends filled in `wall`. */
export function gambrelRoof(s: Shapes, prof: [number, number][], y0: number, y1: number, color: string, wall: string, trim: string, ov = 0.45): void {
  const full: [number, number][] = [...prof.map(([x, z]): [number, number] => [x, z]), ...prof.slice(0, -1).reverse().map(([x, z]): [number, number] => [-x, z])];
  for (const [ga, gb] of [[y0, y0 + 0.03], [y1 - 0.03, y1]]) s.prism(full, ga, gb, wall);
  const t = 0.12, eo = 0.35;
  for (const sg of [1, -1]) for (let i = 0; i + 1 < prof.length; i++) {
    let [xa, za] = prof[i];
    const [xb, zb] = prof[i + 1];
    // The lowest slope runs on past the eave by the overhang.
    if (i === 0) { const k = ov / Math.hypot(xa - xb, za - zb); xa += (xa - xb) * k; za += (za - zb) * k; }
    s.prism([[sg * xa, za], [sg * xb, zb], [sg * xb, zb + t], [sg * xa, za + t]], y0 - eo, y1 + eo, color, 'roof');
    for (const [ra, rb] of [[y0 - eo, y0 - eo + 0.06], [y1 + eo - 0.06, y1 + eo]]) {
      s.prism([[sg * xa, za - 0.15], [sg * xb, zb - 0.15], [sg * xb, zb + t + 0.01], [sg * xa, za + t + 0.01]], ra, rb, trim, 'roof');
    }
  }
}

/** A color scaled toward black (k < 1) or white (k > 1). */
export function shadeHex(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), ch = (v: number) => Math.max(0, Math.min(255, Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1))));
  return `#${((ch(n >> 16) << 16) | (ch((n >> 8) & 255) << 8) | ch(n & 255)).toString(16).padStart(6, '0')}`;
}

/** Windows evenly along a face from u0 to u1, about `every` apart, skipping any within `skip`. */
export function spread(u0: number, u1: number, every: number, skip: [number, number][] = []): number[] {
  const n = Math.max(1, Math.round((u1 - u0) / every));
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    const u = u0 + (k + 0.5) * (u1 - u0) / n;
    if (!skip.some(([a, b]) => u > a && u < b)) out.push(u);
  }
  return out;
}

/** A pitched roof with its ridge along X (a gable end to the front: the sale barn's) over Y y0..y1,
 *  from x0 to x1: gableRoof turned a quarter. */
export function gableRoofX(s: Shapes, y0: number, y1: number, x0: number, x1: number, eave: number, ridge: number, color: string, wall?: string, ov = 0.4, eo = 0.3, trim = C.trim): void {
  const cy = (y0 + y1) / 2, slope = (ridge - eave) / (y1 - cy), t = 0.14;
  if (wall) for (const [ga, gb] of [[x0, x0 + 0.02], [x1 - 0.02, x1]]) s.prism([[y0, eave], [y1, eave], [cy, ridge]], ga, gb, wall, 'body', 'x');
  for (const ye of [y0 - ov, y1 + ov]) {
    const ze = eave - ov * slope, sg = ye > cy ? 1 : -1;
    s.prism([[ye, ze], [cy, ridge], [cy, ridge + t], [ye, ze + t]], x0 - eo, x1 + eo, color, 'roof', 'x');
    s.prism([[ye, ze - 0.16], [ye + sg * 0.04, ze - 0.16], [ye + sg * 0.04, ze + t], [ye, ze]], x0 - eo, x1 + eo, trim, 'roof', 'x');
    for (const [ra, rb] of [[x0 - eo, x0 - eo + 0.06], [x1 + eo - 0.06, x1 + eo]]) {
      s.prism([[ye, ze - 0.16], [cy, ridge - 0.16], [cy, ridge + t + 0.01], [ye, ze + t + 0.01]], ra, rb, trim, 'roof', 'x');
    }
  }
  s.prism([[cy - 0.2, ridge + t - 0.04], [cy, ridge + t + 0.06], [cy + 0.2, ridge + t - 0.04]], x0 - eo, x1 + eo, shadeHex(color, 0.7), 'roof', 'x');
}

/** A flat roof over a block x0..x1, y0..y1 at `z`: the membrane, a parapet `p` high with its coping. */
export function flatRoof(s: Shapes, x0: number, x1: number, y0: number, y1: number, z: number, p: number, roof: string, wall: string, coping: string): void {
  s.box(x0 + 0.2, x1 - 0.2, y0 + 0.2, y1 - 0.2, z, z + 0.06, roof, 'roof');
  for (const [a, b, c, d] of [[x0, x1, y0, y0 + 0.2], [x0, x1, y1 - 0.2, y1], [x0, x0 + 0.2, y0, y1], [x1 - 0.2, x1, y0, y1]]) {
    s.box(a, b, c, d, z, z + p, wall, 'roof');
    s.box(a - 0.03, b + 0.03, c - 0.03, d + 0.03, z + p, z + p + 0.08, coping, 'roof');
  }
}

/** A strip of windows along a face (lit or dark panes in a frame), `w` wide each at `us`. */
export function panes(s: Shapes, face: Face, plane: number, us: number[], z0: number, z1: number, w: number, frame: string, lit = true): void {
  for (const u of us) {
    slab(s, face, plane, u - w / 2 - 0.06, u + w / 2 + 0.06, 0, 0.04, z0 - 0.06, z1 + 0.06, frame);
    slab(s, face, plane, u - w / 2, u + w / 2, 0, 0.06, z0, z1, lit ? C.lit : C.pane, lit ? 'lit' : 'body');
  }
}
