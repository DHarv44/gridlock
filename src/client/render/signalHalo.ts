// Camera-facing glow in front of a signal lens. Each head has one instance in its street-prop
// tile. The instance faces the same approach as the lens; its color follows the signal clock.
import * as THREE from 'three';
import { haloFogDepth } from './lightHalo';

export function signalHalo(scene: THREE.Scene): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), haloDepth: haloFogDepth(scene), gloom: { value: 0 } },
    vertexShader: `
      uniform float haloDepth, gloom;
      varying vec2 vSpot;
      varying vec3 vColor;
      varying float vStrength;
      #include <fog_pars_vertex>
      void main() {
        mat4 world = modelMatrix * instanceMatrix;
        vec4 center = world[3];
        vec4 mvPosition = viewMatrix * center;
        float depth = -mvPosition.z;
        float facing = dot(normalize(world[2].xyz), normalize(cameraPosition - center.xyz));
        vStrength = smoothstep(0.06, 0.55, facing) * (0.5 + 0.5 * gloom);
        // Leave a small readable point when the 30 cm lens becomes smaller than a pixel.
        float diameter = max(0.65 + 0.55 * gloom, depth * 0.008);
        mvPosition.xy += position.xy * diameter;
        gl_Position = projectionMatrix * mvPosition;
        vSpot = position.xy * 2.0;
        vColor = instanceColor;
        #include <fog_vertex>
        #ifdef USE_FOG
          vFogDepth *= haloDepth;
        #endif
      }`,
    fragmentShader: `
      varying vec2 vSpot;
      varying vec3 vColor;
      varying float vStrength;
      #include <fog_pars_fragment>
      void main() {
        float a = vStrength * (1.0 - smoothstep(0.12, 1.0, length(vSpot)));
        #ifdef USE_FOG
          a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
        #endif
        gl_FragColor = vec4(vColor, a);
        #include <colorspace_fragment>
      }`,
  });
}
