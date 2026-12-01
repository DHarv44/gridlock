// Lambert material for instanced building masses: per-instance wall/roof colours, procedural
// facades (window grid, frames, floor bands, storefronts) that light up at night, and roof
// surfaces (gravel/tar for flat roofs, corrugated metal for industrial ones).
import * as THREE from 'three';
import { WORLD } from '../../shared/world/worldSpec';

export interface BuildingUniforms { uNight: { value: number } }

export function buildingMaterial(): { mat: THREE.MeshLambertMaterial; uniforms: BuildingUniforms } {
  const uniforms: BuildingUniforms = { uNight: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  // Before glass and tar (WORLD.modern off): board roofs, clapboard, small sash windows, lamplight.
  if (!WORLD.modern) mat.defines = { OLD_ERA: '' };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uniforms.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aWall; attribute vec3 aRoof; attribute vec3 aWin;
        // Per building, so flat: interpolated, the same value comes out a hair different pixel to
        // pixel, and the window hashes (h21 of the seed in vWin.y, scaled into the hundreds of
        // thousands) flipped with it: lit windows sliced into stripes that crawled as you drove.
        flat varying vec3 vWall; flat varying vec3 vRoof; flat varying vec3 vWin; varying vec3 vGW; varying vec3 vGN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWall = aWall; vRoof = aRoof; vWin = aWin;
        vec4 gw = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vGW = gw.xyz;
        vGN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight;
        flat varying vec3 vWall; flat varying vec3 vRoof; flat varying vec3 vWin; varying vec3 vGW; varying vec3 vGN;
        float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
        }
        vec3 gWindowGlow = vec3(0.0);
        // Edges a pixel wide (w: how much x changes across one pixel), not hard steps: hard ones
        // crawl and flicker as the camera moves.
        float aaStep(float e, float x, float w) { float h = max(w * 0.5, 1e-5); return smoothstep(e - h, e + h, x); }
        float aaBox(float lo, float hi, float x, float w) { return aaStep(lo, x, w) * (1.0 - aaStep(hi, x, w)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float kind = vWin.z;
          bool roof = vGN.y > 0.5;
          // Along the wall: world z or x for a wall square to the map; a turned building's wall
          // (a hand-made map) runs along its own direction. Taken (with how fast things change
          // across a pixel) before branching, so the derivatives are sound.
          float u = abs(vGN.x) > 0.999 ? vGW.z : abs(vGN.z) > 0.999 ? vGW.x : dot(vGW.xz, normalize(vec2(-vGN.z, vGN.x)));
          float v = vGW.y;
          float du = fwidth(u), dv = fwidth(v);
          vec2 dxz = fwidth(vGW.xz);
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
              vec2 g = abs(fract(vGW.xz / 6.0) - 0.5);
              float sw = max(dxz.x, dxz.y) / 6.0;
              col *= 1.0 - 0.12 * mix(0.06, aaStep(0.485, max(g.x, g.y), sw), 1.0 - smoothstep(0.02, 0.05, sw));
            #endif
            }
          } else {
            col = vWall;
            float density = vWin.x;
            float floorH = kind > 1.5 ? 2.8 : 3.3;
            vec2 cell = vec2(floor(u / 2.6), floor(v / floorH));
            vec2 f = vec2(fract(u / 2.6), fract(v / floorH));
            float wx = du / 2.6, wy = dv / floorH;
            // Seen from above a wall's nearly edge on: one pixel can span floors. Past about a third
            // of a window cell per pixel the facade is drawn as its average (as a texture's mipmaps
            // would), or which window a pixel lands on (lit, dark, frame) flickers frame to frame.
            float detail = 1.0 - smoothstep(0.18, 0.45, max(wx, wy));
          #ifdef OLD_ERA
            // Clapboard siding: overlapping boards, each a little different.
            float bw = dv / 0.26, boards = 1.0 - smoothstep(0.2, 0.45, bw);
            float board = floor(v / 0.26);
            col *= mix(0.96, 0.9 + 0.12 * h21(vec2(board, floor(u / 4.0))), boards);
            col *= 1.0 - 0.14 * mix(0.18, aaStep(0.82, fract(v / 0.26), bw), boards);
            // Small sash windows: dark panes, a timber frame darker than the wall, a muntin cross.
            float up = aaStep(0.9, v, dv);
            float inWin = aaBox(0.3, 0.7, f.x, wx) * aaBox(0.3, 0.78, f.y, wy) * up;
            float frame = aaBox(0.26, 0.74, f.x, wx) * aaBox(0.26, 0.82, f.y, wy) * up * (1.0 - inWin);
            float muntin = inWin * max(1.0 - aaStep(0.015, abs(f.x - 0.5), wx), 1.0 - aaStep(0.015, abs(f.y - 0.54), wy));
            float wins = step(1.0 - density, h21(cell * 0.37 + vWin.y));
            vec3 glass = mix(vec3(0.04, 0.035, 0.03), vec3(0.16, 0.15, 0.13), 0.3 * h21(cell + 3.1));
            vec3 pat = col;
            pat = mix(pat, pat * 0.55, frame * wins);
            pat = mix(pat, glass, inWin * wins * 0.92);
            pat = mix(pat, pat * 0.5, muntin * wins);
            // The average: windows in a density's share of the cells, each about a fifth glass in its frame.
            vec3 avg = mix(col * mix(1.0, 0.9, 0.1 * density * up), vec3(0.08, 0.075, 0.065), 0.19 * density * up * 0.92);
            col = mix(avg, pat, detail);
            // Lamplight: oil lamps, all warm.
            float lit = step(0.5, h21(cell + vWin.y * 7.0)) * inWin * wins * (1.0 - muntin);
            float litAvg = 0.5 * 0.19 * density * up;
            vec3 warm = mix(vec3(1.0, 0.66, 0.3), vec3(1.0, 0.74, 0.4), h21(cell * 1.3));
            vec3 warmAvg = vec3(1.0, 0.7, 0.35);
          #else
            // Brick/panel texture and floor bands.
            col *= 0.93 + 0.07 * vnoise(vec2(u * 1.7, v * 3.3));
            col *= 1.0 - 0.1 * mix(0.06, 1.0 - aaStep(0.06, f.y, wy), detail) * aaStep(3.0, v, dv);
            float up = aaStep(2.6, v, dv);
            float inWin = aaBox(0.2, 0.8, f.x, wx) * aaBox(0.28, 0.84, f.y, wy) * up;
            float frame = aaBox(0.16, 0.84, f.x, wx) * aaBox(0.24, 0.88, f.y, wy) * up * (1.0 - inWin);
            float wins = step(1.0 - density, h21(cell * 0.37 + vWin.y));
            // Storefront glass on the ground floor of dense buildings.
            float ground = (1.0 - aaStep(2.7, v, dv)) * step(0.6, density) * aaStep(0.6, v, dv);
            float store = ground * mix(0.84, aaBox(0.08, 0.92, f.x, wx), detail);
            vec3 glass = mix(vec3(0.07, 0.09, 0.12), vec3(0.32, 0.42, 0.52), 0.25 + 0.3 * density + 0.15 * h21(cell + 3.1));
            vec3 pat = col;
            pat = mix(pat, pat * 1.18, frame * wins);
            pat = mix(pat, glass, max(inWin * wins, store) * 0.9);
            // The average: windows in a density's share of the cells, each about a third glass in its frame.
            vec3 glassAvg = mix(vec3(0.07, 0.09, 0.12), vec3(0.32, 0.42, 0.52), 0.33 + 0.3 * density);
            vec3 avg = mix(col * mix(1.0, 1.18, 0.12 * density * up), glassAvg, max(0.34 * density * up, store) * 0.9);
            col = mix(avg, pat, detail);
            float lit = step(0.55, h21(cell + vWin.y * 7.0)) * inWin * wins + store * 0.8;
            float litAvg = 0.45 * 0.34 * density * up + store * 0.8;
            vec3 warm = mix(vec3(1.0, 0.78, 0.45), vec3(0.75, 0.85, 1.0), step(0.8, h21(cell * 1.3)));
            vec3 warmAvg = vec3(0.95, 0.8, 0.53);
          #endif
            gWindowGlow = mix(warmAvg * litAvg, warm * lit, detail) * uNight * 0.85;
            col *= mix(0.6, 1.0, smoothstep(0.0, 3.5, v));
          }
          diffuseColor.rgb = col;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += gWindowGlow;`);
  };
  return { mat, uniforms };
}
