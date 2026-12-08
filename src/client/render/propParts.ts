// What the street props (render/breakables.ts) are drawn with: a modeled prop's pieces merged, and
// the stop sign's face.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lampHeadMaterial } from './lampLight';
import { streetModel } from './models';
import { buildStopSign } from './roadSigns';

/** A street model (art/street.py) as few draws as it can be: its fixed pieces in one geometry, their
 *  colors in its vertices, and each lamp lens apart (lampLight.ts lights it at night). Instanced per
 *  map tile, a lamp's four materials were four draws in every tile. */
export interface PropPiece { geometry: THREE.BufferGeometry; material: THREE.Material }

const vertexColored = new THREE.MeshLambertMaterial({ vertexColors: true });
const merged = new Map<string, PropPiece[] | undefined>();

export function propPieces(id: string): PropPiece[] | undefined {
  if (merged.has(id)) return merged.get(id);
  const model = streetModel(id);
  let out: PropPiece[] | undefined;
  if (model) {
    const fixed = model.parts.filter((pt) => pt.role !== 'lamp');
    const indexed = fixed.every((pt) => pt.geometry.index);
    const geos = fixed.map((pt) => {
      const src = indexed ? pt.geometry : pt.geometry.index ? pt.geometry.toNonIndexed() : pt.geometry;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', src.getAttribute('position'));
      g.setAttribute('normal', src.getAttribute('normal'));
      if (indexed) g.setIndex(src.index);
      const n = g.getAttribute('position').count, cols = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) cols.set([pt.color.r, pt.color.g, pt.color.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return g;
    });
    out = [
      ...(geos.length ? [{ geometry: mergeGeometries(geos)!, material: vertexColored }] : []),
      ...model.parts.filter((pt) => pt.role === 'lamp').map((pt) => ({ geometry: pt.geometry, material: lampHeadMaterial })),
    ];
  }
  merged.set(id, out);
  return out;
}

/** The octagonal STOP face, red on the front (`face`, its picture in `material`) and a solid
 *  aluminum `back` with rear post mounting brackets (`metal`). */
export function stopSign() {
  return buildStopSign();
}
