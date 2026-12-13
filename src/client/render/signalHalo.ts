// One citywide draw for the lit points. Pole geometry stays in its usual street tiles.
// The matrix fixes each head's position and facing. Only the phase byte changes.
import * as THREE from 'three';
import { haloFogDepth } from './lightHalo';

export function signalHalo(scene: THREE.Scene, colors: THREE.Color[], spacing: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), haloDepth: haloFogDepth(scene), gloom: { value: 0 },
      night: { value: 0 }, colors: { value: colors }, spacing: { value: spacing } },
    vertexShader: `
      uniform float haloDepth, gloom, night, spacing;
      uniform vec3 colors[3];
      attribute float phase;
      varying vec2 vSpot;
      varying vec3 vColor;
      varying float vStrength;
      #include <fog_pars_vertex>
      void main() {
        mat4 world = modelMatrix * instanceMatrix;
        vec4 center = world[3];
        if (phase < 0.0) { gl_Position = vec4(2., 2., 2., 1.); return; }
        center.y += spacing * (1.0 - phase);
        vec4 mvPosition = viewMatrix * center;
        float depth = -mvPosition.z;
        float distanceXZ = length(cameraPosition.xz - center.xz);
        float nearGlow = 1.0 - smoothstep(400.0, 450.0, distanceXZ);
        float reach = mix(nearGlow, 1.0, smoothstep(0.0, 0.8, night));
        if (reach <= 0.0 || depth <= 0.0) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float facing = dot(normalize(world[2].xyz), normalize(cameraPosition - center.xyz));
        vStrength = reach * smoothstep(0.06, 0.55, facing) * (0.5 + 0.5 * gloom);
        // Leave a small readable point when the 30 cm lens becomes smaller than a pixel.
        float diameter = max(0.65 + 0.55 * gloom, depth * 0.008);
        mvPosition.xy += position.xy * diameter;
        gl_Position = projectionMatrix * mvPosition;
        vSpot = position.xy * 2.0;
        vColor = colors[int(phase)];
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
