// What the street props (render/breakables.ts) are drawn with: a modeled prop's pieces merged, and
// the stop sign's face.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lampHeadMaterial } from './lampLight';
import { streetModel } from './models';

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

/** The octagonal STOP face, red on the front and plain metal behind: one geometry, two materials. */
export function stopSign() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b92121';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * Math.PI / 4;
    const x = 64 + 59 * Math.cos(angle), y = 64 + 59 * Math.sin(angle);
    if (i === 0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STOP', 64, 65);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.CircleGeometry(0.5, 8, Math.PI / 8).translate(0, 0.5, 0);
  const back = face.clone().rotateY(Math.PI).translate(0, 0, -0.025);
  // One instanced mesh for both faces, with a plain metal reverse.
  const geometry = face.toNonIndexed(), reverse = back.toNonIndexed();
  for (const key of ['position', 'normal', 'uv']) {
    const a = geometry.getAttribute(key), b = reverse.getAttribute(key);
    geometry.setAttribute(key, new THREE.Float32BufferAttribute([...a.array, ...b.array], a.itemSize));
  }
  geometry.addGroup(0, 24, 0);
  geometry.addGroup(24, 24, 1);
  return {geometry, materials: [new THREE.MeshLambertMaterial({map}), new THREE.MeshLambertMaterial({color: '#a6a7aa'})]};
}
