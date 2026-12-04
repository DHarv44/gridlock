// The container yards' boxes drawn as shipping containers (art/docks.py; street audit T2): corrugated
// walls, doors with their locking bars, corner castings. A stack is one obstacle (2.6 m a box): each
// box in it gets its own container, the upper ones a colour of their own, all a little weathered and
// turned door-end either way. cityMeshes.ts draws plain boxes when the model isn't there.
import * as THREE from 'three';
import type { Obstacle } from '../../shared/world/cityTypes';
import { Batch, lambert } from './instancing';
import { docksModel } from './models';

/** The model's size (docks.py): length along x, width, height. */
const L = 6.06, W = 2.44, H = 2.59;
/** The yards' box height per container (world/lotgen.ts). */
const TIER = 2.6;
const COLORS = ['#a8432f', '#2f6a8a', '#8a7a2f', '#3f7a4a', '#7a3f6a', '#c06a2a', '#5a6a7a', '#c9c4b8', '#2a3f5f'];

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const shade = (hex: string, k: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${((ch(n >> 16) << 16) | (ch((n >> 8) & 255) << 8) | ch(n & 255)).toString(16).padStart(6, '0')}`;
};

/** The paint, corrugated by shading: the normal tilts along each trapezoidal rib's flanks. Long walls
 *  ribbed every 280 mm along the length, ends and doors every 300 mm across, the roof's shallow ribs
 *  every 430 mm; not on the rails, posts or castings. Fades out where a rib is under two pixels. */
function corrugated(): THREE.MeshLambertMaterial {
  const mat = lambert() as THREE.MeshLambertMaterial;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLocal; varying vec3 vLN; varying vec3 vTX; varying vec3 vTZ;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLocal = position; vLN = normal;
        vTX = normalize((modelViewMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vTZ = normalize((modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLocal; varying vec3 vLN; varying vec3 vTX; varying vec3 vTZ;
        float ribSlope(float u, float pitch) {
          float f = fract(u / pitch);
          return step(f, 0.18) - step(0.5, f) * step(f, 0.68);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 p = vLocal, n = vLN;
          bool body = abs(p.x) < ${(L / 2 - 0.16).toFixed(3)} && p.y > 0.17 && p.y < ${(H - 0.13).toFixed(3)};
          bool ends = abs(p.z) < ${(W / 2 - 0.16).toFixed(3)} && p.y > 0.19 && p.y < ${(H - 0.21).toFixed(3)};
          float u = 0.0, pitch = 1.0, amp = 0.0; vec3 t = vTX;
          if (abs(n.z) > 0.5 && body) { u = p.x; pitch = 0.28; amp = 0.9; }
          else if (n.y > 0.5 && p.y > ${(H - 0.1).toFixed(3)} && abs(p.x) < ${(L / 2 - 0.12).toFixed(3)}) { u = p.x; pitch = 0.43; amp = 0.45; }
          else if (abs(n.x) > 0.5 && ends) { u = p.z; pitch = 0.3; amp = 0.8; t = vTZ; }
          float aa = 1.0 - smoothstep(0.04, 0.12, fwidth(u));
          normal = normalize(normal + t * ribSlope(u, pitch) * amp * aa);
        }`);
  };
  mat.customProgramCacheKey = () => 'container-corrugated';
  return mat;
}

/** Draws `containers` as models; false (draw nothing) if the model isn't loaded. */
export function modelContainers(scene: THREE.Scene, containers: Obstacle[]): boolean {
  const m = docksModel('container');
  if (!m || containers.length === 0) return !!m;
  const parts = m.parts.map((p) => ({
    paint: p.role === 'paint',
    fixed: `#${p.color.getHexString(THREE.SRGBColorSpace)}`,
    batch: new Batch(p.geometry, p.role === 'paint' ? corrugated() : lambert()),
  }));
  for (const o of containers) {
    const r = o.rect, cx = o.obb ? o.obb.cx : (r.x0 + r.x1) / 2, cz = o.obb ? o.obb.cy : (r.y0 + r.y1) / 2;
    const len = o.obb ? o.obb.hl * 2 : Math.max(r.x1 - r.x0, r.y1 - r.y0);
    const wid = o.obb ? o.obb.hw * 2 : Math.min(r.x1 - r.x0, r.y1 - r.y0);
    const base = o.obb ? Math.atan2(-o.obb.uy, o.obb.ux) : r.x1 - r.x0 >= r.y1 - r.y0 ? 0 : Math.PI / 2;
    const tiers = Math.max(1, Math.round(o.h / TIER));
    for (let t = 0; t < tiers; t++) {
      const h = hash(cx + t * 3.1, cz);
      const color = shade(t === 0 ? o.color : COLORS[Math.floor(h * COLORS.length)], 0.86 + 0.2 * hash(cz, cx + t));
      const rot = base + (hash(cx, cz + t * 7.7) < 0.5 ? 0 : Math.PI);
      const sy = (o.h / tiers) / H;
      for (const p of parts) p.batch.add(cx, t * (o.h / tiers), cz, len / L, sy, wid / W, p.paint ? color : p.fixed, rot);
    }
  }
  for (const p of parts) p.batch.build(scene);
  return true;
}
