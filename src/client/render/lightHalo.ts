import * as THREE from 'three';
import { softTexture } from './particles';

/** Shared by the street and holiday halos in this scene. Stage sets it from the current weather. */
export function haloFogDepth(scene: THREE.Scene): THREE.Uniform<number> {
  return scene.userData.haloFogDepth ??= new THREE.Uniform(1);
}

export function lightHalo(scene: THREE.Scene, appearance: Pick<THREE.PointsMaterialParameters, 'size' | 'color' | 'vertexColors'>): THREE.PointsMaterial {
  const material = new THREE.PointsMaterial({
    ...appearance, map: softTexture(),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
  });
  const depth = haloFogDepth(scene);
  material.onBeforeCompile = shader => {
    shader.uniforms.haloFogDepth = depth;
    shader.vertexShader = 'uniform float haloFogDepth;\n' + shader.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth *= haloFogDepth;
      #endif`);
  };
  material.customProgramCacheKey = () => 'light-halo';
  return material;
}
