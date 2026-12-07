import * as THREE from 'three';
import { softTexture } from './particles';

/** Shared by the street and holiday halos in this scene. Stage sets it from the current weather. */
export function haloFogDepth(scene: THREE.Scene): THREE.Uniform<number> {
  return scene.userData.haloFogDepth ??= new THREE.Uniform(1);
}

export function lightHalo(scene: THREE.Scene, appearance: Pick<THREE.PointsMaterialParameters, 'size' | 'color' | 'vertexColors'>, minPixels = 0): THREE.PointsMaterial {
  const material = new THREE.PointsMaterial({
    ...appearance, map: softTexture(),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
  });
  const depth = haloFogDepth(scene);
  material.onBeforeCompile = shader => {
    shader.uniforms.haloFogDepth = depth;
    // Three scales the size uniform by pixel ratio. Keep resolved halos at their natural size.
    shader.uniforms.haloSizeFloor = { value: minPixels / (appearance.size ?? 1) };
    shader.vertexShader = 'uniform float haloFogDepth, haloSizeFloor;\n' + shader.vertexShader
      .replace('#include <logdepthbuf_vertex>', 'gl_PointSize = max(gl_PointSize, size * haloSizeFloor);\n#include <logdepthbuf_vertex>')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth *= haloFogDepth;
      #endif`);
    // An additive emitter loses light through the air; mixing its RGB toward the fog color
    // would add the fog color a second time, leaving a visible gray dot even in opaque fog.
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
      gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
    #endif`);
  };
  material.customProgramCacheKey = () => 'light-halo';
  return material;
}
