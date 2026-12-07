// Fine detail on the ground close to the eye (street audit G3). The ground chunks are painted at 8
// pixels a meter (groundPaint.ts): from 44 m up that's crisp, but at your feet the sidewalk is a
// blurred slab and the lawn a flat green. Near the camera the ground's own color gets broken up in
// the shader, by world position: grass in tufts and blades, a lighter and darker
// mottle, the grit in asphalt and concrete. It fades out by 40 m away, so the top-down view (the
// camera 44 m up) is exactly as painted.
//
// Wet (street audit W2): rain soaks the paving (ground.ts setWet), and at a low angle it mirrors the
// sky, most of all in the puddles lying in the dips; lawns stay matt. Looking straight down (the
// top-down view) there's no sheen to see, as on a real wet road.
import * as THREE from 'three';
import { SEASON_GLSL, seasonUniforms } from './seasonLook';
import { trackUniforms } from './snowTrackLook';

/** Where the detail is full strength, and where it's gone (m from the camera). */
const NEAR = 12, FAR = 40;

/** How wet the ground is (0..1), and the sky it reflects: set by ground.ts setWet. */
export const groundWet = { value: 0 };
export const groundSheen = { value: new THREE.Color() };

export function withGroundDetail<M extends THREE.Material>(mat: M): M {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = groundWet;
    sh.uniforms.uSheen = groundSheen;
    seasonUniforms(sh);
    trackUniforms(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGroundW;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vGroundW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGroundW;
        uniform float uWet; uniform vec3 uSheen;
        #define SNOW_TRACKS
        ${SEASON_GLSL}
        float gdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gdNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gdHash(i), gdHash(i + vec2(1, 0)), f.x), mix(gdHash(i + vec2(0, 1)), gdHash(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // How much of a lawn this is: green well over red and blue.
        // A flower bed, by the time of year (seasonLook.ts).
        diffuseColor.rgb = seasonBed(diffuseColor.rgb, diffuseColor.a);
        float gdGrass = smoothstep(0.02, 0.08, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
        // The time of year on the lawns (seasonLook.ts).
        diffuseColor.rgb = mix(diffuseColor.rgb, seasonGrass(diffuseColor.rgb), gdGrass);
        {
          float fade = 1.0 - smoothstep(${NEAR.toFixed(1)}, ${FAR.toFixed(1)}, distance(cameraPosition, vGroundW));
          vec2 footprint = fwidth(vGroundW.xz);
          if (fade > 0.0) {
            vec2 p = vGroundW.xz;
            vec3 c = diffuseColor.rgb;
            float grass = gdGrass;
            // Everywhere: grit (fine) and a mottle (broad), a few per cent either way.
            float cell = 22.0 * max(footprint.x, footprint.y);
            float grit = (gdHash(floor(p * 22.0)) - 0.5) * (1.0 - smoothstep(0.35, 1.0, cell));
            float mottle = gdNoise(p * 0.9) * 0.6 + gdNoise(p * 3.1) * 0.4 - 0.5;
            float k = 1.0 + (grit * 0.09 + mottle * 0.1) * (1.0 - grass);
            // A lawn: blades (streaks one way, crossed), clumps darker and lighter, a few dry ones.
            vec2 q = p * vec2(26.0, 7.0);
            float blades = gdNoise(q) * 0.55 + gdNoise(q.yx * 1.3 + 7.0) * 0.45;
            blades = mix(blades, 0.5, smoothstep(0.35, 1.0, max(footprint.x * 26.0, footprint.y * 7.0)));
            float clump = gdNoise(p * 1.4);
            float dry = smoothstep(0.78, 0.9, gdNoise(p * 0.6 + 31.0));
            vec3 lawn = c * (0.78 + 0.42 * blades) * (0.88 + 0.24 * clump);
            lawn = mix(lawn, lawn * vec3(1.18, 1.05, 0.7), dry * 0.6);
            diffuseColor.rgb = mix(c, mix(c * k, lawn, grass), fade);
          }
        }
        // Snow lying: lawns first, the road last (seasonLook.ts).
        diffuseColor.rgb = snowGround(diffuseColor.rgb, vGroundW.xz, gdGrass);`)
      .replace('#include <opaque_fragment>', `
        if (uWet > 0.01) {
          vec2 p = vGroundW.xz;
          // Puddles where the paving dips: broad patches, ragged at the edge.
          float puddle = smoothstep(0.72, 0.78, gdNoise(p * 0.3) * 0.75 + gdNoise(p * 1.3) * 0.25) * smoothstep(0.4, 0.9, uWet);
          // Lawns stay matt, and so does lying snow.
          float wet = uWet * (1.0 - gdGrass) * (1.0 - smoothstep(0.1, 0.5, uSnowCover));
          vec3 V = normalize(cameraPosition - vGroundW);
          float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
          outgoingLight *= 1.0 - 0.12 * wet * puddle;
          outgoingLight = mix(outgoingLight, uSheen, wet * fres * (0.2 + 0.4 * puddle));
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'ground-detail-wet-tracks';
  return mat;
}
