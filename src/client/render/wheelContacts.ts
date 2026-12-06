// Where a vehicle's tires meet the road, read off its own wheels as built (render/wheelSpin.ts tags
// every wheel vertex with its hub): one patch per tire, at the tire's middle and as wide as its
// tread, so a narrow sports car, a truck's twin rear wheels and a bike's single line each come out
// right. Model space: x forward, z to the side. A trailer's are its own, about the hitch.
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs';
import type { VehicleView } from './vehicleMesh';

/** A tire's patch on the road: its middle (x along, z across) and half its tread width (m). */
export interface Contact { x: number; z: number; hw: number }
export interface Contacts { cab: Contact[]; trailer: Contact[] }

/** A tire's tread is about as wide as the tire and rim as modeled. */
const TREAD = 0.95;
/** A tire's tread, half its width (m), at least and at most. */
const MIN_HW = 0.06, MAX_HW = 0.32;

const byType = new Map<number, Contacts>();

/** Its tires' patches, worked out once per vehicle type. Treads with no wheels modeled (a tank's)
 *  run the length of each side. */
export function contactsOf(type: number, spec: VehicleSpec, v: VehicleView): Contacts {
  let c = byType.get(type);
  if (c) return c;
  c = { cab: [], trailer: [] };
  v.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.geometry.getAttribute('hub')) return;
    // Its place in the cab, or in the trailer about its hitch.
    let dx = 0, dz = 0, p: THREE.Object3D | null = o, onTrailer = false;
    for (; p && p !== v.root; p = p.parent) {
      if (p === v.trailer) { onTrailer = true; break; }
      dx += p.position.x; dz += p.position.z;
    }
    (onTrailer ? c!.trailer : c!.cab).push(...tires(o.geometry, dx, dz));
  });
  if (!c.cab.length && !c.trailer.length) {
    const z = spec.width / 2 - 0.35;
    for (const x of [0.4, -0.4]) for (const s of [-1, 1]) c.cab.push({ x: x * spec.length, z: s * z, hw: 0.3 });
  }
  byType.set(type, c);
  return c;
}

/** The tires in one wheels mesh: its vertices by hub, then each hub's either side of the middle
 *  (or one tire in the middle, a bike's). */
function tires(geo: THREE.BufferGeometry, dx: number, dz: number): Contact[] {
  const pos = geo.getAttribute('position'), hub = geo.getAttribute('hub');
  const hubs = new Map<number, { x: number; l: [number, number]; r: [number, number]; mid: number; n: number }>();
  for (let i = 0; i < pos.count; i++) {
    const hx = hub.getX(i), key = Math.round(hx * 100), z = pos.getZ(i);
    let h = hubs.get(key);
    if (!h) hubs.set(key, h = { x: hx, l: [Infinity, -Infinity], r: [Infinity, -Infinity], mid: 0, n: 0 });
    const side = z < 0 ? h.l : h.r;
    side[0] = Math.min(side[0], z); side[1] = Math.max(side[1], z);
    if (Math.abs(z) < 0.08) h.mid++;
    h.n++;
  }
  const out: Contact[] = [];
  const put = (x: number, lo: number, hi: number) =>
    out.push({ x: x + dx, z: (lo + hi) / 2 + dz, hw: THREE.MathUtils.clamp((hi - lo) / 2 * TREAD, MIN_HW, MAX_HW) });
  for (const h of hubs.values()) {
    // Hardly anything near the middle: a tire each side. (An axle across would be a few.)
    if (h.mid < h.n * 0.05 && h.l[0] < 0 && h.r[1] > 0) { put(h.x, h.l[0], h.l[1]); put(h.x, h.r[0], h.r[1]); }
    else put(h.x, Math.min(h.l[0], h.r[0]), Math.max(h.l[1], h.r[1]));
  }
  return out;
}
