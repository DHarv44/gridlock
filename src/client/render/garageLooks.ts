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

/** The armor kit for a vehicle (pack id): grilles, plates and bull bar as one mesh in its model
 *  space, to add to its root and show or hide as the part is fitted. Null if it has none (or the
 *  garage models haven't loaded yet: ask again later). */
export function armorMesh(vehicleId: string): THREE.Mesh | null {
  let geo = kits.get(vehicleId);
  if (geo === undefined) {
    const m = garageModel(`${vehicleId}_armor`);
    if (!m) return null;
    geo = colored(m);
    kits.set(vehicleId, geo);
  }
  if (!geo) return null;
  const mesh = new THREE.Mesh(geo, steel);
  mesh.castShadow = true;
  mesh.name = 'armor';
  return mesh;
}
