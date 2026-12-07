// Window tint, pane by pane (the user: "windshields cannot be completely tinted ... We should have
// realistic window tinting on all vehicles"). Every vehicle's glass gets its own fixed tint, the same
// parked or driven, empty or full: the windshield clear but for a light factory tint and a darker sun
// strip across its top; the front side windows light; the rear side and back windows light too, or
// dark privacy glass where the vehicle has it (VehicleSpec.glass: SUVs, vans, limos). Which pane is
// which goes by the glass itself, in the model's frame (x ahead, y up, z across): facing ahead and in
// front of the driver's eyes is the windshield; facing the side and ahead of the door pillar behind
// the driver, a front window; the rest is the back. The tint is the vertex alpha of one merged mesh
// (render/cabinGlass.ts draws it), the sun strip a band cut into the windshield's top in the same
// mesh, so it costs no draw calls.
import * as THREE from 'three';

/** Each pane's opacity: how dark its tint is from outside (cabinGlass.ts scales it down inside). */
export const PANE = { windshield: 0.18, strip: 0.6, front: 0.34, rear: 0.42, privacy: 0.9 } as const;
/** The tint's color. */
const TINT = new THREE.Color('#0b0f12');
/** The sun strip: the top part of the windshield (fraction of its height, at most `STRIP_MAX` m). */
const STRIP = 0.17, STRIP_MAX = 0.2;
/** How far behind the driver's eyes the door pillar is (m): front side windows are ahead of it. */
const PILLAR = 0.45;

interface Vertex { p: THREE.Vector3; n: THREE.Vector3 }

/** Keep the exported vertex normals, including at new vertices along the pillar and sun strip. */
export function tintPanes(glass: THREE.BufferGeometry, eyeX: number, privacy: boolean): THREE.BufferGeometry {
  const g = glass.index ? glass.toNonIndexed() : glass;
  const p = g.getAttribute('position'), normals = g.getAttribute('normal');
  const pos: number[] = [], nor: number[] = [], alpha: number[] = [];
  const windshield: Vertex[][] = [];
  let top = -Infinity, bottom = Infinity;
  const put = (poly: Vertex[], tint: number) => {
    for (let k = 1; k + 1 < poly.length; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) {
      pos.push(v.p.x, v.p.y, v.p.z);
      nor.push(v.n.x, v.n.y, v.n.z);
      alpha.push(tint);
    }
  };
  const back = privacy ? PANE.privacy : PANE.rear;
  for (let i = 0; i + 2 < p.count; i += 3) {
    const corners = [i, i + 1, i + 2].map(j => new THREE.Vector3().fromBufferAttribute(p, j));
    const [a, b, c] = corners;
    const face = THREE.Triangle.getNormal(a, b, c, new THREE.Vector3());
    const tri = corners.map((point, j) => ({ p: point, n: normals ? new THREE.Vector3().fromBufferAttribute(normals, i + j) : face }));
    if (Math.abs(face.x) > 0.4 && (a.x + b.x + c.x) / 3 > eyeX + 0.1) {
      windshield.push(tri);
      top = Math.max(top, a.y, b.y, c.y);
      bottom = Math.min(bottom, a.y, b.y, c.y);
    } else if (Math.abs(face.z) > 0.5) {
      const pillar = eyeX - PILLAR;
      put(clip(tri, v => v.x - pillar), PANE.front);
      put(clip(tri, v => pillar - v.x), back);
    } else put(tri, back);
  }
  // A single glass surface at the sun strip, including where it crosses a triangle.
  const stripY = top - Math.min(STRIP_MAX, (top - bottom) * STRIP);
  for (const tri of windshield) {
    put(clip(tri, v => stripY - v.y), PANE.windshield);
    put(clip(tri, v => v.y - stripY), PANE.strip);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const col = new Float32Array(alpha.length * 4);
  alpha.forEach((t, i) => col.set([TINT.r, TINT.g, TINT.b, t], i * 4));
  out.setAttribute('color', new THREE.BufferAttribute(col, 4));
  out.userData.panes = pos.length / 3;
  return out;
}

/** A polygon's part where `f` is at least 0, `f` linear (Sutherland-Hodgman against one plane). */
function clip(poly: Vertex[], f: (v: THREE.Vector3) => number): Vertex[] {
  const out: Vertex[] = [];
  for (let i = 0; i < poly.length; i++) {
    const s = poly[i], e = poly[(i + 1) % poly.length], fs = f(s.p), fe = f(e.p);
    if (fs >= 0) out.push(s);
    if (fs * fe < 0) {
      const t = fs / (fs - fe);
      out.push({ p: s.p.clone().lerp(e.p, t), n: s.n.clone().lerp(e.n, t).normalize() });
    }
  }
  return out;
}
