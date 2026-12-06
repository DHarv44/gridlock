// The tuning garage's parts as they show on a car (art/garage_parts.py, art/armor.py; set `garage`).
// An armor kit is built on its own car in Blender, in that car's model space (x forward, y up, z to
// the right, meters), so it goes straight onto the car's root: window grilles, door plates and a
// bull bar as one mesh, one draw. Geometry is made once per vehicle and shared by every car of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { garageModel, type Model } from './models';
import { withSnow } from './seasonLook';

/** Bare steel: a little sheen, no paint; takes snow like a car body. */
const steel = withSnow(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.55 }), 0.15);

/** A model's parts merged into one geometry, each part's own color in its vertices. */
function colored(m: Model): THREE.BufferGeometry | null {
  const geos = m.parts.map((p) => {
    const g = p.geometry.clone();
    const n = g.attributes.position.count, cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([p.color.r, p.color.g, p.color.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  });
  return geos.length ? mergeGeometries(geos) : null;
}

const kits = new Map<string, THREE.BufferGeometry | null>();

/** A garage model (`<vehicle id>_<part>`) as one steel mesh named after the part, or null. */
function kitMesh(vehicleId: string, part: string): THREE.Mesh | null {
  const id = `${vehicleId}_${part}`;
  let geo = kits.get(id);
  if (geo === undefined) {
    const m = garageModel(id);
    if (!m) return null;
    geo = colored(m);
    kits.set(id, geo);
  }
  if (!geo) return null;
  const mesh = new THREE.Mesh(geo, steel);
  mesh.castShadow = true;
  mesh.name = part;
  return mesh;
}

/** The armor kit for a vehicle (pack id): grilles, plates and bull bar as one mesh in its model
 *  space, to add to its root and show or hide as the part is fitted. Null if it has none (or the
 *  garage models haven't loaded yet: ask again later). */
export const armorMesh = (vehicleId: string): THREE.Mesh | null => kitMesh(vehicleId, 'armor');

/** The nitrous bottle: one bottle strapped to a small plate, lying across the car (along z), the
 *  plate's middle at its origin, 0.68 m across and 0.22 m tall. Set it where it shows (a bed, a
 *  trunk, behind an open car's seats). Null before the garage models load. */
export function nitrousMesh(): THREE.Mesh | null {
  const m = garageModel('nos_bottle');
  let geo = kits.get('nos_bottle');
  if (geo === undefined && m) kits.set('nos_bottle', geo = colored(m));
  if (!geo) return null;
  const mesh = new THREE.Mesh(geo, bottle);
  mesh.castShadow = true;
  mesh.name = 'nitrous';
  return mesh;
}
/** The bottle is polished: shinier than the kits' bare steel. */
const bottle = withSnow(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.3 }), 0.1);

/** How a lift kit lifts a car (art/lift.py builds its kits for these numbers): the tires grow
 *  `tire` times about the ground (liftWheels) and the body (everything but the wheels and the
 *  kit) rises `rise` meters: the pack's lift kit stance (ride 0.28, wheels 1.2). */
export const LIFT = { tire: 1.2, rise: 0.28 } as const;

/** The lift kit for a vehicle (pack id): axles, shocks, links and frame rails as one mesh in its
 *  model space as lifted, to add to its root (not to the raised body). Null if it has none, or
 *  before the garage models load. */
export const liftMesh = (vehicleId: string): THREE.Mesh | null => kitMesh(vehicleId, 'lift');

/** A vehicle's wheels (its `hub`-tagged spinning geometry) with tire chains or studs on every tire,
 *  turning with them, still one draw: the garage's unit-wheel model (axle along z, radius 1, width
 *  1) sized to each tire. Null before the garage models load. */
export function treadWheels(geo: THREE.BufferGeometry, part: 'chains' | 'studs'): THREE.BufferGeometry | null {
  let made = treads.get(geo);
  if (!made) treads.set(geo, made = new Map());
  if (!made.has(part)) made.set(part, fitTread(geo, part));
  return made.get(part) ?? null;
}
/** Made once per wheels geometry and part (cars of one model share their wheels' geometry). */
const treads = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry | null>>();

function fitTread(geo: THREE.BufferGeometry, part: string): THREE.BufferGeometry | null {
  const m = garageModel(part);
  const unit = m && colored(m);
  if (!unit) return null;
  const pos = geo.attributes.position, hub = geo.attributes.hub;
  // Each tire: a hub's vertices, split across the car where a gap wider than a tire opens (both
  // ends of an axle share a hub; a bike's one wheel spans the middle; a tire has vertices only at
  // its edges).
  const zs = new Map<string, { hx: number; hy: number; z: number[] }>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${hub.getX(i)},${hub.getY(i)}`;
    let e = zs.get(k);
    if (!e) zs.set(k, e = { hx: hub.getX(i), hy: hub.getY(i), z: [] });
    e.z.push(pos.getZ(i));
  }
  const parts: THREE.BufferGeometry[] = [];
  const add = (hx: number, hy: number, z0: number, z1: number) => {
    const g = unit.clone().applyMatrix4(new THREE.Matrix4().makeScale(hy, hy, z1 - z0).setPosition(hx, hy, (z0 + z1) / 2));
    const h = new Float32Array(g.attributes.position.count * 2);
    for (let i = 0; i < h.length; i += 2) { h[i] = hx; h[i + 1] = hy; }
    g.setAttribute('hub', new THREE.BufferAttribute(h, 2));
    parts.push(g);
  };
  for (const { hx, hy, z } of zs.values()) {
    z.sort((a, b) => a - b);
    let from = z[0];
    for (let i = 1; i <= z.length; i++) {
      if (i < z.length && z[i] - z[i - 1] < 0.4) continue;
      if (z[i - 1] - from > 0.05) add(hx, hy, from, z[i - 1]);
      from = z[i];
    }
  }
  const base = geo.index ? geo.toNonIndexed() : geo.clone();
  const all = [base, ...parts.map((p) => (p.index ? p.toNonIndexed() : p))];
  for (const g of all) for (const n of Object.keys(g.attributes)) if (!base.attributes[n]) g.deleteAttribute(n);
  return mergeGeometries(all);
}

/** A copy of a vehicle's wheels (its `hub`-tagged spinning geometry, render/wheelSpin.ts) with
 *  taller tires: each wheel grown `tire` times about where it meets the ground, in height and
 *  length (not width), its hub raised to match. */
export function liftWheels(geo: THREE.BufferGeometry, tire: number = LIFT.tire): THREE.BufferGeometry {
  const out = geo.clone();
  const pos = out.attributes.position, hub = out.attributes.hub;
  const h = new Float32Array(hub.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const hx = hub.getX(i), hy = hub.getY(i);
    pos.setXY(i, hx + (pos.getX(i) - hx) * tire, pos.getY(i) * tire);
    h[i * 2] = hx;
    h[i * 2 + 1] = hy * tire;
  }
  out.setAttribute('hub', new THREE.BufferAttribute(h, 2));
  out.computeBoundingSphere();
  return out;
}
