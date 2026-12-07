// Mesh each coast as one draw. The inner edge follows the waterline around each beach.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Beach, Shore } from '../../shared/world/beaches';

export const WATER_Y = 0.03, SAND_TOP = 0.045, SAND_EDGE = 0.026;
export const SAND_SLOPE = 0.9;
const WATERLINE = SAND_SLOPE + (1 - SAND_SLOPE) * (SAND_TOP - WATER_Y) / (SAND_TOP - SAND_EDGE);

export function coastalWater(shore: Shore, from: number, to: number, quay: number, outer: number, beaches: Beach[]): THREE.BufferGeometry {
  const across = shore === 'n' || shore === 's';
  const first = (b: Beach) => across ? b.rect.x0 : b.rect.y0;
  const spans = beaches.filter(b => b.shore === shore).sort((a, b) => first(a) - first(b));
  const pieces: THREE.BufferGeometry[] = [];
  function band(a: number, b: number, inner: number): void {
    if (a >= b) return;
    const width = across ? b - a : Math.abs(outer - inner);
    const depth = across ? Math.abs(outer - inner) : b - a;
    // Very large triangles clipped against the eye-level camera lose precision along the shore.
    const geo = new THREE.PlaneGeometry(width, depth, Math.ceil(width / 512), Math.ceil(depth / 512));
    const along = (a + b) / 2, off = (inner + outer) / 2;
    geo.rotateX(-Math.PI / 2).translate(across ? along : off, WATER_Y, across ? off : along);
    pieces.push(geo);
  }
  let cursor = from;
  for (const beach of spans) {
    const r = beach.rect, end = across ? r.x1 : r.y1;
    const edge = shore === 'n' ? r.y0 : shore === 's' ? r.y1 : shore === 'w' ? r.x0 : r.x1;
    band(cursor, first(beach), quay);
    band(first(beach), end, quay + (edge - quay) * WATERLINE);
    cursor = end;
  }
  band(cursor, to, quay);
  return mergeGeometries(pieces)!;
}
