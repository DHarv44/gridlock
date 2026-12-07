// The standing shadow and the distant animated body share one geometry per outfit.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const bindPoses = new WeakMap<THREE.BufferGeometry, THREE.Matrix4[]>();
const identity = new THREE.Matrix4();
export const animatedPedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
// Each vertex belongs to exactly one rigid limb. Fetch one bone matrix instead of blending
// four bones as a deformable character would. The skin weights still serve Three's CPU raycaster.
animatedPedMaterial.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <skinbase_vertex>', 'mat4 limbPose = bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix;')
    .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(limbPose) * objectNormal;')
    .replace('#include <skinning_vertex>', 'transformed = (limbPose * vec4(transformed, 1.0)).xyz;');
};
animatedPedMaterial.customProgramCacheKey = () => 'rigidPedestrian';

export function standingBody(body: THREE.Group, joints: THREE.Mesh[]): THREE.BufferGeometry {
  body.updateWorldMatrix(true, true);
  const toBody = body.matrixWorld.clone().invert();
  const rest = joints.map(joint => toBody.clone().multiply(joint.matrixWorld));
  const geometry = mergeGeometries(joints.map((joint, i) => joint.geometry.clone().applyMatrix4(rest[i])))!;
  bindPoses.set(geometry, rest.map(m => m.invert()));
  return geometry;
}

export interface PedestrianBody {
  proxy: THREE.Mesh;
  parts: THREE.Mesh[];
  far: boolean;
  skin?: THREE.SkinnedMesh;
}

function animatedBody(body: PedestrianBody): THREE.SkinnedMesh {
  const geometry = body.proxy.geometry;
  if (!geometry.hasAttribute('skinIndex')) {
    const n = geometry.getAttribute('position').count;
    const indices = new Uint8Array(n * 4), weights = new Uint8Array(n * 4);
    let vertex = 0;
    body.parts.forEach((part, i) => {
      const end = vertex + part.geometry.getAttribute('position').count;
      for (; vertex < end; vertex++) { indices[vertex * 4] = i; weights[vertex * 4] = 255; }
    });
    geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(indices, 4));
    geometry.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(weights, 4, true));
    geometry.computeBoundingSphere();
  }
  // Existing pose code moves the joints. The skeleton reads their live world matrices directly.
  const bones = body.parts.map(part => {
    const bone = new THREE.Bone();
    bone.matrixWorld = part.matrixWorld;
    return bone;
  });
  const mesh = new THREE.SkinnedMesh(geometry, animatedPedMaterial);
  mesh.bind(new THREE.Skeleton(bones, bindPoses.get(geometry)!), identity);
  // A limb can swing beyond the standing bounds. Leave a limb's reach around the whole body.
  mesh.boundingSphere = geometry.boundingSphere!.clone();
  mesh.boundingSphere.radius *= 2;
  body.proxy.parent!.add(mesh);
  return mesh;
}

/** Use one articulated mesh at street-view distances. Keep the standing shadow on its own layer. */
export function showPedestrianBody(body: PedestrianBody | undefined, at: THREE.Vector3, camera: THREE.Camera | null): void {
  if (!body) return;
  const zoom = camera instanceof THREE.PerspectiveCamera ? camera.zoom : 1;
  const reach = (body.skin?.visible ? 95 : 110) * zoom;
  const far = !!camera && body.far && camera.position.distanceToSquared(at) > reach * reach;
  if (far === !!body.skin?.visible) return;
  const mesh = body.skin ??= animatedBody(body);
  mesh.visible = far;
  // Children (forearms, accessories) still get their pose and world matrices on both sides.
  for (const joint of body.parts) {
    if (far) joint.layers.disable(0); else joint.layers.enable(0);
  }
}
