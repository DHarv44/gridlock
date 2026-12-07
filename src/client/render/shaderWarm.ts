// Start compiling programs before driving brings them into view for the first time.
import * as THREE from 'three';
import { animatedPedMaterial } from './pedestrianBody';
import { spinMesh, wheelSpin } from './wheelSpin';

/** At the game's start: every material in the scene, hidden or not, and what's only put in later or
 *  only drawn by the sun's shadow pass, against the scene's lights. */
export function warmShaders(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  // compileAsync starts with these same compile calls, then polls each material for readiness.
  // Startup never waits for that result, and a removed city material can disappear between polls.
  renderer.compile(scene, camera);
  renderer.compile(later(), camera, scene);
  // The shadow pass draws into a render target (linear color, no tone mapping) with no fog.
  const target = new THREE.WebGLRenderTarget(1, 1), was = renderer.getRenderTarget(), fog = scene.fog;
  try {
    renderer.setRenderTarget(target);
    scene.fog = null;
    renderer.compile(shadows(), camera, scene);
  } finally {
    scene.fog = fog;
    renderer.setRenderTarget(was);
    target.dispose();
  }
}

/** Programs first needed while driving: turning wheels and distant articulated pedestrians. */
function later(): THREE.Scene {
  const s = new THREE.Scene(), wheels = spinMesh(new THREE.BufferGeometry(), wheelSpin());
  wheels.castShadow = wheels.receiveShadow = true;
  s.add(wheels, new THREE.SkinnedMesh(new THREE.BufferGeometry(), animatedPedMaterial));
  return s;
}

/** The sun's shadow of anything textured: three's own depth material with the caster's map, turned
 *  to the side the shadow pass draws (front faces cast from their backs, double-sided from both),
 *  for single meshes and instanced ones, tinted or not. */
function shadows(): THREE.Scene {
  const s = new THREE.Scene(), geo = new THREE.BufferGeometry(), map = new THREE.Texture();
  for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide]) {
    const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, side });
    const tinted = new THREE.InstancedMesh(geo, mat, 1);
    tinted.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
    s.add(new THREE.Mesh(geo, mat), new THREE.InstancedMesh(geo, mat, 1), tinted);
  }
  return s;
}
