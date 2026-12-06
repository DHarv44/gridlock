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

/** How a lift kit lifts a car (art/lift.py builds its kits for these numbers): the tires grow
 *  `tire` times about the ground (liftWheels) and the body (everything but the wheels and the
 *  kit) rises `rise` meters. */
export const LIFT = { tire: 1.15, rise: 0.25 } as const;

/** The lift kit for a vehicle (pack id): axles, shocks, links and frame rails as one mesh in its
 *  model space as lifted, to add to its root (not to the raised body). Null if it has none, or
 *  before the garage models load. */
export const liftMesh = (vehicleId: string): THREE.Mesh | null => kitMesh(vehicleId, 'lift');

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
