// The cabin you sit in (art/cabin.py): dash, seats, door cards and mirror, the steering wheel turning
// as you turn, and the instrument cluster drawing your speed and revs live (dashFace.ts). Drawn only
// for the vehicle you're driving, seen from its seat; every other car, and yours from outside or
// above, shows none of it (dark glass covers the cabin anyway).
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs';
import type { VehicleView } from './vehicleMesh';
import { DashFace } from './dashFace';

export type CabinTag = 'interior' | 'steer' | 'dash';
export const isCabinTag = (t: unknown): t is CabinTag => t === 'interior' || t === 'steer' || t === 'dash';

export interface Cabin {
  parts: THREE.Mesh[];
  steer?: THREE.Mesh;
  axis?: THREE.Vector3;
  shown: boolean;
  /** The wheel's turn (rad, + clockwise as you see it) and the heading it was worked out from. */
  wheel: number;
  heading?: number;
}

/** One dash face for the car you're in (there's only ever one). */
const face = new DashFace();

/** A cabin part from the model, hidden until you're in the seat. */
export function addCabinPart(view: VehicleView, tag: CabinTag, geo: THREE.BufferGeometry, offset: THREE.Vector3, mat: THREE.Material, axis?: THREE.Vector3): void {
  const c = (view.cabin ??= { parts: [], shown: false, wheel: 0 });
  if (tag === 'dash' && !geo.getAttribute('uv')) faceUv(geo);
  const m = new THREE.Mesh(geo, tag === 'dash' ? face.material : mat);
  m.visible = false;
  if (tag === 'steer') { m.position.copy(offset); c.steer = m; c.axis = axis ?? new THREE.Vector3(1, 0, 0); }
  c.parts.push(m);
  view.root.add(m);
}

/** Steering ratio: the wheel's turn for the road wheels' (a car's is about 15:1), and its lock. */
const RATIO = 15, LOCK = 2.6 * Math.PI, WHEEL_RATE = 10;

/** Each frame: `inside` while it's yours and you're in its seat; its heading (rad), speed (m/s),
 *  flags (protocol VF) and the radio station on air. */
export function showCabin(v: VehicleView, spec: VehicleSpec, inside: boolean, dt: number, heading: number, speed: number, flags: number, radio: string | null): void {
  const c = v.cabin;
  if (!c) return;
  if (c.shown !== inside) { c.shown = inside; for (const m of c.parts) m.visible = inside; }
  if (!inside) { c.heading = undefined; return; }
  // The wheel follows how hard you're turning: the turn rate makes a road-wheel angle over the
  // wheelbase (bicycle model), times the steering ratio.
  if (c.heading !== undefined && dt > 0) {
    const rate = Math.atan2(Math.sin(heading - c.heading), Math.cos(heading - c.heading)) / dt;
    const road = Math.max(-0.6, Math.min(0.6, (rate * spec.length * 0.6) / Math.max(1.5, speed)));
    const want = speed < 0.3 ? c.wheel : Math.max(-LOCK, Math.min(LOCK, road * RATIO));
    c.wheel += (want - c.wheel) * Math.min(1, dt * WHEEL_RATE);
  }
  c.heading = heading;
  if (c.steer && c.axis) c.steer.quaternion.setFromAxisAngle(c.axis, c.wheel);
  face.draw({ speed, spec, flags, radio }, dt);
}

/** The cluster face's texture coordinates: straight on from the seat (looking along +x), its left
 *  edge to the driver's left (-z). */
function faceUv(g: THREE.BufferGeometry): void {
  g.computeBoundingBox();
  const b = g.boundingBox!, p = g.getAttribute('position'), uv = new Float32Array(p.count * 2);
  const w = b.max.z - b.min.z || 1, h = b.max.y - b.min.y || 1;
  for (let i = 0; i < p.count; i++) uv.set([(p.getZ(i) - b.min.z) / w, (p.getY(i) - b.min.y) / h], i * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
