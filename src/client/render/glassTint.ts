// Window tint, pane by pane (the user: "windshields cannot be completely tinted ... We should have
// realistic window tinting on all vehicles"). Every vehicle's glass gets its own fixed tint, the same
// parked or driven, empty or full: the windshield clear but for a light factory tint and a darker sun
// strip across its top; the front side windows light; the rear side and back windows light too, or
// dark privacy glass where the vehicle has it (VehicleSpec.glass: SUVs, vans, limos). Which pane is
// which goes by the glass itself, in the model's frame (x ahead, y up, z across): facing ahead and in
// front of the driver's eyes is the windshield; facing the side and ahead of the door pillar behind
// the driver, a front window; the rest is the back. The tint is the vertex alpha of one merged mesh
// (render/cabinGlass.ts draws it), the sun strip a band clipped off the windshield's top in the same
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

/** The glass with each pane's tint as its vertex alpha, and the sun strip added; `userData.panes` is
 *  the count of the glass's own vertices (the strip comes after them). Non-indexed. */
export function tintPanes(glass: THREE.BufferGeometry, eyeX: number, privacy: boolean): THREE.BufferGeometry {
  const g = glass.index ? glass.toNonIndexed() : glass;
  const p = g.getAttribute('position'), nrm = g.getAttribute('normal');
  const pos: number[] = [], nor: number[] = [], alpha: number[] = [], screen: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  let top = -Infinity, bottom = Infinity;
  for (let i = 0; i + 2 < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const x = (a.x + b.x + c.x) / 3, back = privacy ? PANE.privacy : PANE.rear;
    const ahead = Math.abs(n.x) > 0.4 && x > eyeX + 0.1, side = Math.abs(n.z) > 0.5;
    const flat = nrm ? new THREE.Vector3().fromBufferAttribute(nrm, i) : n.clone();
    const put = (poly: THREE.Vector3[], tint: number) => {
      for (let k = 1; k + 1 < poly.length; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) {
        pos.push(v.x, v.y, v.z); nor.push(flat.x, flat.y, flat.z); alpha.push(tint);
      }
    };
    // A side window's glass often runs both doors in one piece: it's cut at the pillar behind the
    // driver, the front door's light and the back's as the vehicle's rear glass.
    const xp = eyeX - PILLAR, tri = [a.clone(), b.clone(), c.clone()];
    if (ahead) put(tri, PANE.windshield);
    else if (side) { put(clip(tri, (v) => v.x - xp), PANE.front); put(clip(tri, (v) => xp - v.x), back); }
    else put(tri, back);
    if (ahead) {
      screen.push(i);
      for (const v of [a, b, c]) { top = Math.max(top, v.y); bottom = Math.min(bottom, v.y); }
    }
  }
  const panes = pos.length / 3;
  // The sun strip: the windshield's triangles cut off below the band, a hair out in front of it.
  if (screen.length) {
    const y0 = top - Math.min(STRIP_MAX, (top - bottom) * STRIP);
    for (const i of screen) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
      if (n.x < 0) n.negate();
      const poly = clip([a.clone(), b.clone(), c.clone()], (v) => v.y - y0);
      for (let k = 1; k + 1 < poly.length; k++) {
        for (const v of [poly[0], poly[k], poly[k + 1]]) {
          pos.push(v.x + n.x * 0.004, v.y + n.y * 0.004, v.z + n.z * 0.004);
          nor.push(n.x, n.y, n.z);
          alpha.push(PANE.strip);
        }
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const col = new Float32Array(alpha.length * 4);
  alpha.forEach((t, i) => col.set([TINT.r, TINT.g, TINT.b, t], i * 4));
  out.setAttribute('color', new THREE.BufferAttribute(col, 4));
  out.userData.panes = panes;
  return out;
}

/** A polygon's part where `f` is at least 0, `f` linear (Sutherland-Hodgman against one plane). */
function clip(poly: THREE.Vector3[], f: (v: THREE.Vector3) => number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < poly.length; i++) {
    const s = poly[i], e = poly[(i + 1) % poly.length], fs = f(s), fe = f(e);
    if (fs >= 0) out.push(s);
    if ((fs >= 0) !== (fe >= 0)) out.push(s.clone().lerp(e, fs / (fs - fe)));
  }
  return out;
}
