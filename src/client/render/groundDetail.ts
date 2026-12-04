// Fine detail on the ground close to the eye (street audit G3). The ground chunks are painted at 8
// pixels a metre (groundPaint.ts): from 44 m up that's crisp, but at your feet the pavement is a
// blurred slab and the lawn a flat green. Near the camera the ground's own colour gets broken up in
// the shader, by world position: grass in tufts and blades, a lighter and darker
// mottle, the grit in asphalt and concrete. It fades out by 40 m away, so the top-down view (the
// camera 44 m up) is exactly as painted.
import type * as THREE from 'three';

/** Where the detail is full strength, and where it's gone (m from the camera). */
const NEAR = 12, FAR = 40;

export function withGroundDetail<M extends THREE.Material>(mat: M): M {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGroundW;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vGroundW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGroundW;
        float gdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gdNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gdHash(i), gdHash(i + vec2(1, 0)), f.x), mix(gdHash(i + vec2(0, 1)), gdHash(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float fade = 1.0 - smoothstep(${NEAR.toFixed(1)}, ${FAR.toFixed(1)}, distance(cameraPosition, vGroundW));
          if (fade > 0.0) {
            vec2 p = vGroundW.xz;
            vec3 c = diffuseColor.rgb;
            // How much of a lawn this is: green well over red and blue.
            float grass = smoothstep(0.02, 0.08, c.g - max(c.r, c.b));
            // Everywhere: grit (fine) and a mottle (broad), a few per cent either way.
            float grit = gdHash(floor(p * 22.0)) - 0.5;
            float mottle = gdNoise(p * 0.9) * 0.6 + gdNoise(p * 3.1) * 0.4 - 0.5;
            float k = 1.0 + (grit * 0.09 + mottle * 0.1) * (1.0 - grass);
            // A lawn: blades (streaks one way, crossed), clumps darker and lighter, a few dry ones.
            vec2 q = p * vec2(26.0, 7.0);
            float blades = gdNoise(q) * 0.55 + gdNoise(q.yx * 1.3 + 7.0) * 0.45;
            float clump = gdNoise(p * 1.4);
            float dry = smoothstep(0.78, 0.9, gdNoise(p * 0.6 + 31.0));
            vec3 lawn = c * (0.78 + 0.42 * blades) * (0.88 + 0.24 * clump);
            lawn = mix(lawn, lawn * vec3(1.18, 1.05, 0.7), dry * 0.6);
            diffuseColor.rgb = mix(c, mix(c * k, lawn, grass), fade);
          }
        }`);
  };
  mat.customProgramCacheKey = () => 'ground-detail';
  return mat;
}
