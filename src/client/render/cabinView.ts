// The cabin you sit in (art/cabin.py): dash, seats, door cards and mirror, the steering wheel turning
// as you turn, and the instrument cluster drawing your speed and revs live (dashFace.ts). All of it
// for the vehicle you're in, seen from its seat; a car near you with people in it shows its seats,
// dash and wheel through its tinted glass (render/seated.ts, cabinGlass.ts), in every view. An empty
// one keeps its dark glass, and shows none of it.
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs';
import type { VehicleView } from './vehicleMesh';
import { DashFace } from './dashFace';
import { mirrors, type MirrorKind } from './mirrorView';
import { makeWindscreen, stepWindscreen, windscreenParts, type Windscreen } from './windscreen';
import { eyePoint } from '../game/carEye';

export type CabinTag = 'interior' | 'steer' | 'dash' | 'mirror';
export const isCabinTag = (t: unknown): t is CabinTag => t === 'interior' || t === 'steer' || t === 'dash' || t === 'mirror';

export interface Cabin {
  parts: THREE.Object3D[];
  /** The ones seen through its glass from outside, with people in it: seats, door cards, the dash
   *  and the wheel (not the gauges' live face, the mirrors' picture or the windshield's rain). */
  outside: THREE.Object3D[];
  /** Drawn from outside now. */
  seen: boolean;
  /** Rain and wipers on its windshield, once you've sat in it (null: it has none). */
  screen?: Windscreen | null;
  steer?: THREE.Mesh;
  axis?: THREE.Vector3;
  /** Its mirrors' glass (the rear-view, the doors'), to show the road behind on. */
  mirrors: Partial<Record<MirrorKind, THREE.Mesh>>;
  shown: boolean;
  /** The wheel's turn (rad, + clockwise as you see it) and the heading it was worked out from. */
  wheel: number;
  heading?: number;
}

/** One dash face for the car you're in (there's only ever one). */
const face = new DashFace();

/** A cabin part from the model, hidden until you're in the seat. */
export function addCabinPart(view: VehicleView, tag: CabinTag, geo: THREE.BufferGeometry, offset: THREE.Vector3, mat: THREE.Material, axis?: THREE.Vector3): void {
  const c = (view.cabin ??= { parts: [], outside: [], seen: false, mirrors: {}, shown: false, wheel: 0 });
  if (tag === 'dash' && !geo.getAttribute('uv')) faceUv(geo);
  // A mirror's picture is the view behind, turned round: its left edge shows the car's left. Which
  // mirror it is goes by where it is: in the middle the rear-view, else the door it's on.
  const kind = tag === 'mirror' ? mirrorKind(geo) : null;
  if (kind) faceUv(geo, true);
  const m = new THREE.Mesh(geo, tag === 'dash' ? face.material : kind ? mirrors.material(kind) : mat);
  m.visible = false;
  if (tag === 'steer') { m.position.copy(offset); c.steer = m; c.axis = axis ?? new THREE.Vector3(1, 0, 0); }
  if (kind) c.mirrors[kind] = m;
  c.parts.push(m);
  if (tag === 'interior' || tag === 'steer') c.outside.push(m);
  view.root.add(m);
}

/** Steering ratio: the wheel's turn for the road wheels' (a car's is about 15:1), and its lock. */
const RATIO = 15, LOCK = 2.6 * Math.PI, WHEEL_RATE = 10;

/** Each frame: `inside` while you're in its seat looking out, `seen` while it's seen from outside
 *  with people in its seats (its tinted glass shows them: render/cabinGlass.ts); its heading (rad),
 *  speed (m/s), flags (protocol VF), the radio station on air and the rain (0..1). */
export function showCabin(v: VehicleView, spec: VehicleSpec, inside: boolean, dt: number, heading: number, speed: number, flags: number, radio: string | null, rain = 0, seen = false): void {
  const c = v.cabin;
  if (!c) return;
  // From outside: its seats, dash and wheel through the glass, nothing that's only for the driver.
  const out = seen && !inside;
  if (c.seen !== out) {
    c.seen = out;
    if (!c.shown) for (const m of c.outside) m.visible = out;
  }
  // The windshield's drops and wipers, made the first time you sit in it (render/windscreen.ts).
  if (inside && c.screen === undefined) {
    c.screen = v.cab.glass ? makeWindscreen(v.root, v.cab.glass.geometry, eyePoint(spec).x) : null;
    if (c.screen) for (const p of windscreenParts(c.screen)) { p.visible = c.shown; c.parts.push(p); }
  }
  if (c.shown !== inside) {
    c.shown = inside;
    for (const m of c.parts) m.visible = inside;
    if (!inside && c.seen) for (const m of c.outside) m.visible = true;
  }
  if (!inside) { c.heading = undefined; return; }
  if (c.screen) stepWindscreen(c.screen, rain, speed, dt);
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
  mirrors.want(v.root, c.mirrors);
}

/** A model part's triangles parted left and right of the middle (model z): the two door mirrors'
 *  glass comes as one piece. */
export function bySide(g: THREE.BufferGeometry): THREE.BufferGeometry[] {
  const flat = g.index ? g.toNonIndexed() : g.clone(), p = flat.getAttribute('position');
  const halves: number[][] = [[], []];
  for (let t = 0; t < p.count; t += 3) {
    const z = p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2);
    for (let k = 0; k < 3; k++) halves[z < 0 ? 0 : 1].push(p.getX(t + k), p.getY(t + k), p.getZ(t + k));
  }
  return halves.filter((h) => h.length).map((h) => {
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(h, 3));
    return out;
  });
}

/** The rear-view's in the middle (model z, + to the driver's right); a door mirror's out at a side. */
function mirrorKind(g: THREE.BufferGeometry): MirrorKind {
  g.computeBoundingBox();
  const z = (g.boundingBox!.min.z + g.boundingBox!.max.z) / 2;
  return Math.abs(z) < 0.4 ? 'rear' : z < 0 ? 'left' : 'right';
}

/** A face's texture coordinates: straight on from the seat (looking along +x), its left edge to the
 *  driver's left (-z); `flip`ped, the right edge there instead. */
function faceUv(g: THREE.BufferGeometry, flip = false): void {
  g.computeBoundingBox();
  const b = g.boundingBox!, p = g.getAttribute('position'), uv = new Float32Array(p.count * 2);
  const w = b.max.z - b.min.z || 1, h = b.max.y - b.min.y || 1;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getZ(i) - b.min.z) / w;
    uv.set([flip ? 1 - u : u, (p.getY(i) - b.min.y) / h], i * 2);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
