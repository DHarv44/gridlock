// Chain-link fabric (art/industrial.py chain_bay, material role `chain`): one flat panel per bay, the
// diamonds cut out of it here. Up close each wire shows; further off, where a diamond is only a few
// pixels across, it fades to the even see-through grey real chain-link turns to at a distance
// (otherwise it would shimmer). The panels stand on world axes, so x + z is the distance along one.
import * as THREE from 'three';

/** The mesh's diamond (m, wire to wire along the diagonal) and the wire's share of it. */
const PITCH = 0.085, WIRE = 0.1;

let mat: THREE.MeshLambertMaterial | null = null;

export function chainLinkMaterial(): THREE.MeshLambertMaterial {
  if (mat) return mat;
  mat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vChainP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 chainP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          chainP = instanceMatrix * chainP;
        #endif
        vChainP = (modelMatrix * chainP).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vChainP;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        {
          float along = vChainP.x + vChainP.z;
          vec2 q = vec2(along + vChainP.y, along - vChainP.y) / ${PITCH};
          vec2 fw = max(fwidth(q), vec2(1e-4));
          // Distance to the nearest wire of each set, in cells; antialiased over a pixel.
          vec2 d = abs(fract(q + 0.5) - 0.5);
          vec2 c = clamp((${WIRE * 0.5} - d) / fw + 0.5, 0.0, 1.0);
          float wire = max(c.x, c.y);
          float far = smoothstep(0.25, 0.7, max(fw.x, fw.y));
          float a = mix(wire, ${(1 - (1 - WIRE) * (1 - WIRE)).toFixed(3)} * 1.5, far);
          if (a < 0.02) discard;
          diffuseColor.a *= a;
        }`);
  };
  mat.customProgramCacheKey = () => 'chain-link';
  return mat;
}
