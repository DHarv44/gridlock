// Lettering on the generated buildings (render/rural/): a board or a cloth banner with its words
// painted on a canvas, laid on a face of the building, as Artist 3's models carry theirs (art/parts.py
// text): LIVESTOCK AUCTION over the sale barn's door, the packing plant's name, CHECKPOINT on the
// prison's gate booth, the salvage yard's board, the Swiftbox banner on the children's home. A
// handful in the whole town, one small texture each.
import * as THREE from 'three';
import type { Face } from './parts';

/** A sign in a building's frame: its middle (x, y, z), `w` by `h`, on the face it looks out of;
 *  lines of text (the first the biggest), painted in `fg` on `bg`; `font` a CSS family. */
export interface Sign { lines: string[]; x: number; y: number; z: number; w: number; h: number; face: Face; bg: string; fg: string; font?: string; border?: string }

const PX = 96; // canvas pixels a meter

function texture(s: Sign): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = Math.max(64, Math.min(2048, Math.round(s.w * PX)));
  c.height = Math.max(32, Math.min(512, Math.round(s.h * PX)));
  const g = c.getContext('2d')!;
  g.fillStyle = s.bg;
  g.fillRect(0, 0, c.width, c.height);
  if (s.border) { g.strokeStyle = s.border; g.lineWidth = c.height * 0.06; g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, c.width - g.lineWidth, c.height - g.lineWidth); }
  g.fillStyle = s.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // The first line takes the most room; the rest share what's left.
  const n = s.lines.length, first = n > 1 ? 0.55 : 0.8, rest = n > 1 ? (0.85 - first) / (n - 1) : 0;
  let y = c.height * (n > 1 ? 0.08 : 0.1);
  s.lines.forEach((line, k) => {
    const band = c.height * (k === 0 ? first : rest);
    let px = band * 0.78;
    g.font = `bold ${px}px ${s.font ?? 'Arial, Helvetica, sans-serif'}`;
    const wide = g.measureText(line).width;
    if (wide > c.width * 0.92) { px *= (c.width * 0.92) / wide; g.font = `bold ${px}px ${s.font ?? 'Arial, Helvetica, sans-serif'}`; }
    g.fillText(line, c.width / 2, y + band / 2);
    y += band;
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const OUT: Record<Face, [number, number]> = { '+x': [1, 0], '-x': [-1, 0], '+y': [0, 1], '-y': [0, -1] };

/** The signs of a building standing at (x, y) facing `angle`, as meshes in the scene (its +X along the
 *  angle, its +Y along (sin a, -cos a): render/rural/shapes.ts place). */
export function placeSigns(scene: THREE.Object3D, signs: Sign[], x: number, y: number, z: number, angle: number): THREE.Mesh[] {
  const c = Math.cos(angle), s = Math.sin(angle), out: THREE.Mesh[] = [];
  for (const sg of signs) {
    const mat = new THREE.MeshLambertMaterial({ map: texture(sg) });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sg.w, sg.h), mat);
    const [ox, oy] = OUT[sg.face], nx = ox * c + oy * s, nz = ox * s - oy * c;
    mesh.position.set(x + sg.x * c + sg.y * s + nx * 0.02, z + sg.z, y + sg.x * s - sg.y * c + nz * 0.02);
    mesh.rotation.y = Math.atan2(nx, nz);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    scene.add(mesh);
    out.push(mesh);
  }
  return out;
}
