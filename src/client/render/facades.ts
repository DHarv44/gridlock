// Facade textures for the building masses (render/buildingMaterial.ts): the tiles painted in
// facadeArt.ts packed into two texture arrays, one layer per style, mipmapped and anisotropic so
// walls seen nearly edge on from the overhead camera stay steady instead of shimmering. And which
// style each building wears.
import * as THREE from 'three';
import type { Building } from '../../shared/world/cityTypes';
import { CELL, COLS, LAYERS, paintFacades, ROWS } from './facadeArt';

export interface FacadeTextures { col: THREE.DataArrayTexture; mask: THREE.DataArrayTexture }

let made: FacadeTextures | null = null;

/** The two arrays (built once, shared by every building). */
export function facadeTextures(maxAniso: number): FacadeTextures {
  if (made) return made;
  const tiles = paintFacades();
  const W = CELL * COLS, H = CELL * ROWS, n = tiles.length;
  const pack = (pick: (t: (typeof tiles)[number]) => HTMLCanvasElement, srgb: boolean) => {
    const data = new Uint8Array(W * H * 4 * n);
    tiles.forEach((t, i) => data.set(pick(t).getContext('2d')!.getImageData(0, 0, W, H).data, i * W * H * 4));
    const tex = new THREE.DataArrayTexture(data, W, H, n);
    tex.format = THREE.RGBAFormat;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = maxAniso;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  made = { col: pack((t) => t.col, true), mask: pack((t) => t.mask, false) };
  return made;
}

/** Layer indexes (facadeArt.ts LAYERS). */
export const STYLE = Object.fromEntries(LAYERS.map((name, i) => [name, i])) as Record<(typeof LAYERS)[number], number>;

/** The style a building's walls wear: houses siding, sheds and hangars metal, towers mostly glass,
 *  blocks brick or concrete (by the building, so it's the same every time). */
export function styleOf(b: Building, bi: number): number {
  const h = ((Math.imul(bi + 1, 0x9e3779b1) >>> 0) % 1000) / 1000;
  switch (b.kind) {
    case 'house': return STYLE.house;
    case 'warehouse': case 'hangar': return STYLE.metal;
    case 'tower': return h < 0.75 ? STYLE.glass : STYLE.panel;
    default: return h < 0.55 ? STYLE.brick : STYLE.panel;
  }
}
