// Shaders compiled ahead of their first draw, off the page's back where the browser can (three's
// compileAsync). Compiled at its first draw, a new program holds that frame up: up to a second on
// some graphics drivers. What only the street view draws (signs, rooms, the sky, cars' turning
// wheels, the shadows of textured things) was first drawn in the middle of the first move down from
// the top view.
import * as THREE from 'three';
import { spinMesh, wheelSpin } from './wheelSpin';

/** At the game's start: every material in the scene, hidden or not, and what's only put in later or
 *  only drawn by the sun's shadow pass, against the scene's lights. */
export function warmShaders(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  // Each on its own: a material the city drops while one compiles never reports ready.
  renderer.compileAsync(scene, camera).catch(() => { /* compiles on first draw */ });
  renderer.compileAsync(later(), camera, scene).catch(() => { /* compiles on first draw */ });
  // The shadow pass draws into a render target (linear color, no tone mapping) with no fog.
  const target = new THREE.WebGLRenderTarget(1, 1), was = renderer.getRenderTarget(), fog = scene.fog;
  renderer.setRenderTarget(target);
  scene.fog = null;
  renderer.compileAsync(shadows(), camera, scene).catch(() => { /* compiles on first draw */ });
  scene.fog = fog;
  renderer.setRenderTarget(was);
  target.dispose();
}

/** A vehicle's turning wheels: one program for all of them (render/wheelSpin.ts). */
function later(): THREE.Scene {
  const s = new THREE.Scene(), wheels = spinMesh(new THREE.BufferGeometry(), wheelSpin());
  wheels.castShadow = wheels.receiveShadow = true;
  s.add(wheels);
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
