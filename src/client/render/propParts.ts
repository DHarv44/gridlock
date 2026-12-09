// What the street props (render/breakables.ts) are drawn with: a modeled prop's pieces merged, and
// the stop sign's face.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dumpsterDecalTexture } from './kioskArt';
import { lampHeadMaterial } from './lampLight';
import { streetModel } from './models';
import { buildStopSign } from './roadSigns';
import { mailboxFrontTexture, mailboxSideTexture, newsKioskAtlas } from './streetPropArt';

/** A street model (art/street.py) as few draws as it can be: its fixed pieces in one geometry, their
 *  colors in its vertices, and each lamp lens apart (lampLight.ts lights it at night). Instanced per
 *  map tile, a lamp's four materials were four draws in every tile. */
export interface PropPiece { geometry: THREE.BufferGeometry; material: THREE.Material }

export const streetVertexColored = new THREE.MeshLambertMaterial({ vertexColors: true });
const merged = new Map<string, PropPiece[] | undefined>();

function decalMat(map: THREE.Texture, alphaTest = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.08, ...(alphaTest ? { alphaTest } : {}) });
}

function extraDecals(id: string): PropPiece[] {
  if (id === 'mailbox') {
    const sides = mergeGeometries([
      new THREE.PlaneGeometry(0.42, 0.44).translate(0, 0.63, 0.261),
      new THREE.PlaneGeometry(0.42, 0.44).rotateY(Math.PI).translate(0, 0.63, -0.261),
    ])!;
    const front = new THREE.PlaneGeometry(0.36, 0.34).rotateY(-Math.PI / 2).translate(-0.264, 0.50, 0);
    return [
      { geometry: sides, material: decalMat(mailboxSideTexture(), 0.25) },
      { geometry: front, material: decalMat(mailboxFrontTexture(), 0.25) },
    ];
  }
  if (id === 'newsbox') {
    const atlas = newsKioskAtlas();
    const [u0, v0, du, dv] = atlas.uvOf(0); // Classic Red "THE BAYHAVEN BUGLE"
    const g = new THREE.PlaneGeometry(0.42, 0.78);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * du, v0 + uv.getY(i) * dv);
    g.rotateY(-Math.PI / 2).translate(-0.257, 0.51, 0);
    return [{ geometry: g, material: decalMat(atlas.texture) }];
  }
  if (id === 'dumpster' || id === 'dumpster_dirty') {
    // Yellow commercial Bayhaven Waste caution plaque flush on the sloped +X alley-facing front bay.
    const g = new THREE.PlaneGeometry(0.48, 0.24).rotateY(Math.PI / 2).rotateZ(-0.077).translate(0.487, 0.64, -0.32);
    return [{ geometry: g, material: decalMat(dumpsterDecalTexture()) }];
  }
  return [];
}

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
      ...(geos.length ? [{ geometry: mergeGeometries(geos)!, material: streetVertexColored }] : []),
      ...model.parts.filter((pt) => pt.role === 'lamp').map((pt) => ({ geometry: pt.geometry, material: lampHeadMaterial })),
      ...extraDecals(id),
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
