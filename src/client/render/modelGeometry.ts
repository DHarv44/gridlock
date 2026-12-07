import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Model } from './models';

/** A model's parts merged into one geometry, each part's own color in its vertices. */
export function coloredModel(m: Model): THREE.BufferGeometry | null {
  const geos = m.parts.map((p) => {
    const g = p.geometry.clone();
    const n = g.attributes.position.count, cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.color.toArray(cols, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  });
  return geos.length ? mergeGeometries(geos) : null;
}
