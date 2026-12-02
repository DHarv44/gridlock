// Lambert material for instanced building masses: per-instance wall/roof colours, facades from the
// facade textures (render/facades.ts: brick, panel, glass, metal, house siding, shopfronts, or their
// older-era equivalents) laid out per wall, windows that light up at night, and roof surfaces
// (gravel/tar for flat roofs, corrugated metal for industrial ones, boards in an older era).
//
// Each wall gets a whole number of window cells, stretched a little to fit its length, and whole
// floors with plain wall above the last one: every wall ends on its frame, never through a window,
// and the corners meet cleanly. Which cells have a window, which variant, and which are lit at night
// come from an integer hash of the cell and the building's seed (exact, so it never flickers).
import * as THREE from 'three';
import { WORLD } from '../../shared/world/worldSpec';
import { COLS, LAYERS, ROWS, WALL_GREY } from './facadeArt';
import type { FacadeTextures } from './facades';

export interface BuildingUniforms { uNight: { value: number } }

const STORE = LAYERS.indexOf('store'), GLASS = LAYERS.indexOf('glass'), HOUSE = LAYERS.indexOf('house'), METAL = LAYERS.indexOf('metal');
/** The wall grey in the facade texture, linear: dividing by it leaves the building's own colour. */
const WALL_LIN = new THREE.Color().setRGB(WALL_GREY / 255, 0, 0, THREE.SRGBColorSpace).r;
const f = (n: number) => n.toFixed(4);
/** Plain wall (m) at each corner and between the top floor and the roofline; houses, less. */
const CORNER = 1.1, TOP = 1.4, HOUSE_CORNER = 0.55, HOUSE_TOP = 0.5;

export function buildingMaterial(tex: FacadeTextures): { mat: THREE.MeshLambertMaterial; uniforms: BuildingUniforms } {
  const uniforms: BuildingUniforms = { uNight: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  // Before glass and tar (WORLD.modern off): board roofs (the walls' older look is in the textures).
  if (!WORLD.modern) mat.defines = { OLD_ERA: '' };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uniforms.uNight;
    sh.uniforms.uFacade = { value: tex.col };
    sh.uniforms.uFacadeMask = { value: tex.mask };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aWall; attribute vec3 aRoof; attribute vec4 aWin; attribute vec4 aWallBases; attribute float aStyle;
        // Per building, so flat: interpolated, the same value comes out a hair different pixel to
        // pixel, and anything hashed from it flips. vWin: density, seed (per face), roof kind, style.
        flat varying vec3 vWall; flat varying vec3 vRoof; flat varying vec4 vWin;
        // This face: is it the street front (shopfronts), and how high (m) a lower block covers it.
        flat varying float vFront; flat varying float vSkip;
        varying vec3 vGW; varying vec3 vGN;
        // This wall: how far along it (m) and up it (m), and its length and the mass's height.
        varying float vAlong; varying float vUp; flat varying float vLen; flat varying float vTall;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWall = aWall; vRoof = aRoof;
        // Faces 0..3: north, east, south, west (cityMeshes.ts wallBases, lots' front).
        int face = abs(normal.x) > 0.5 ? (normal.x > 0.0 ? 1 : 3) : (normal.z > 0.0 ? 2 : 0);
        vWin = vec4(aWin.x, aWin.y + float(face) * 13.0, aWin.z, aStyle);
        vFront = float(face) == aWin.w ? 1.0 : 0.0;
        vSkip = max(0.0, aWallBases[face] - instanceMatrix[3].y);
        vec4 gw = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vGW = gw.xyz;
        vGN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        // The unit box (x, z in -0.5..0.5, y in 0..1) scaled per building: a face along x or z.
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        bool sideX = abs(normal.x) > 0.5;
        vAlong = sideX ? (position.z + 0.5) * sc.z : (position.x + 0.5) * sc.x;
        vLen = sideX ? sc.z : sc.x;
        vUp = position.y * sc.y;
        vTall = sc.y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight;
        uniform highp sampler2DArray uFacade;
        uniform highp sampler2DArray uFacadeMask;
        flat varying vec3 vWall; flat varying vec3 vRoof; flat varying vec4 vWin;
        flat varying float vFront; flat varying float vSkip;
        varying vec3 vGW; varying vec3 vGN;
        varying float vAlong; varying float vUp; flat varying float vLen; flat varying float vTall;
        float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
        }
        // An exact hash of a cell and a salt (integers in, 0..1 out): no sin of big numbers.
        float hcell(vec2 c, float salt) {
          uvec3 q = uvec3(ivec3(int(c.x) + 4096, int(c.y) + 4096, int(salt * 997.0)));
          q = q * 1664525u + 1013904223u;
          q.x += q.y * q.z; q.y += q.z * q.x; q.z += q.x * q.y;
          q ^= q >> 16u;
          q.x += q.y * q.z;
          return float(q.x & 0xffffffu) / 16777216.0;
        }
        vec3 gWindowGlow = vec3(0.0);
        float aaStep(float e, float x, float w) { float h = max(w * 0.5, 1e-5); return smoothstep(e - h, e + h, x); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float kind = vWin.z;
          bool roof = vGN.y > 0.5;
          vec2 dxz = fwidth(vGW.xz);
          // The wall's grid, before branching so the derivatives are sound: whole cells between a
          // strip of plain wall at each corner (never more than a sixth of the wall each side).
          bool small = kind > 1.5;
          float floorH = small ? 2.8 : 3.3;
          float pad = min(small ? ${f(HOUSE_CORNER)} : ${f(CORNER)}, vLen / 6.0);
          float inner = vLen - 2.0 * pad;
          float nCells = inner < 1.2 ? 0.0 : max(1.0, floor(inner / (small ? 2.4 : 2.6) + 0.5));
          float cellW = max(inner / max(nCells, 1.0), 0.05);
          // Floors count from where the face comes out from behind any lower block.
          vec2 g = vec2((vAlong - pad) / cellW, (vUp - vSkip) / floorH);
          vec2 gx = dFdx(g), gy = dFdy(g);
          vec3 col;
          if (roof) {
            col = vRoof * 1.7;
            if (kind > 0.5 && kind < 1.5) {
              // Corrugated metal: fine ridges along the long axis (fading out once a pixel spans one).
              float along = abs(vGN.x) > 0.5 ? vGW.z : vGW.x;
              float ridge = 0.5 + 0.5 * sin(along * 6.0);
              float fine = 1.0 - smoothstep(0.25, 0.6, (abs(vGN.x) > 0.5 ? dxz.y : dxz.x) * 6.0 / 6.2832);
              col *= 0.88 + 0.12 * mix(0.5, ridge, fine);
            } else {
              float n = vnoise(vGW.xz * 0.35) * 0.6 + vnoise(vGW.xz * 2.1) * 0.4;
              col *= 0.82 + 0.3 * n;
            #ifdef OLD_ERA
              // A board roof: courses of planks, weathered unevenly.
              float run = abs(vGN.x) > 0.5 ? vGW.x : vGW.z;
              float rw = (abs(vGN.x) > 0.5 ? dxz.x : dxz.y) / 0.32;
              float fine = 1.0 - smoothstep(0.2, 0.45, rw);
              float course = floor(run / 0.32);
              col *= mix(0.95, 0.86 + 0.18 * h21(vec2(course, floor((abs(vGN.x) > 0.5 ? vGW.z : vGW.x) / 2.4))), fine);
              col *= 1.0 - 0.16 * mix(0.14, aaStep(0.86, fract(run / 0.32), rw), fine);
            #else
              // Tar seams.
              vec2 t = abs(fract(vGW.xz / 6.0) - 0.5);
              float sw = max(dxz.x, dxz.y) / 6.0;
              col *= 1.0 - 0.12 * mix(0.06, aaStep(0.485, max(t.x, t.y), sw), 1.0 - smoothstep(0.02, 0.05, sw));
            #endif
            }
          } else {
            float density = vWin.x, seed = vWin.y;
            float style = floor(vWin.w + 0.5);
            vec2 cell = floor(g);
            vec2 fc = fract(g);
            // Whole floors, with a band of plain wall between the top one and the roofline.
            float floors = max(1.0, floor((vTall - vSkip - (small ? ${f(HOUSE_TOP)} : ${f(TOP)})) / floorH));
            // The corner strips, the band up top and any part behind a lower block are bare wall
            // (the wall's pattern runs on).
            bool margin = cell.x < 0.0 || cell.x >= nCells || cell.y < 0.0 || cell.y >= floors;
            // Shopfronts along the street front's ground floor of dense blocks; towers mostly glass.
            bool shop = !margin && cell.y < 0.5 && vFront > 0.5 && vSkip < 0.5 && density >= 0.6
              && style != ${f(HOUSE)} && style != ${f(METAL)} && style != ${f(GLASS)};
            float layer = shop ? ${f(STORE)} : style;
            float wantWin = style == ${f(GLASS)} ? max(density, 0.92) : density;
            bool hasWin = !margin && (shop || hcell(cell, seed) < wantWin);
            float variant = hasWin ? floor(hcell(cell, seed + 0.31) * 5.999) : 6.0 + floor(hcell(cell, seed + 0.53) * 1.999);
            float takeRow = floor(hcell(cell, seed + 0.77) * ${f(ROWS)} - 0.0001);
            vec2 uv = (vec2(variant, takeRow) + fc) / vec2(${f(COLS)}, ${f(ROWS)});
            // A touch softer than one texel a pixel: steadier on the move, the walls being so edge on.
            vec2 sx = gx * 1.4 / vec2(${f(COLS)}, ${f(ROWS)}), sy = gy * 1.4 / vec2(${f(COLS)}, ${f(ROWS)});
            vec4 tc = textureGrad(uFacade, vec3(uv, layer), sx, sy);
            vec4 tm = textureGrad(uFacadeMask, vec3(uv, layer), sx, sy);
            // Wall areas carry the building's colour; glass, frames and signs their own.
            col = mix(tc.rgb, vWall * tc.rgb / ${f(WALL_LIN)}, tm.r);
            // Lamps on in a share of the windows after dark (always in the shops).
            float lit = hasWin && (shop || hcell(cell, seed + 0.91) < ${WORLD.modern ? '0.45' : '0.5'}) ? 1.0 : 0.0;
            vec3 warm = ${WORLD.modern ? 'hcell(cell, seed + 0.13) < 0.2 ? vec3(0.75, 0.85, 1.0) : vec3(1.0, 0.78, 0.45)' : 'vec3(1.0, 0.68, 0.32)'};
            gWindowGlow = warm * tm.g * lit * uNight * (shop ? 0.75 : 0.85);
            col *= mix(0.6, 1.0, smoothstep(0.0, 3.5, vUp));
          }
          diffuseColor.rgb = col;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += gWindowGlow;`);
  };
  return { mat, uniforms };
}
