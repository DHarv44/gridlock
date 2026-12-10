// A hidden actor is kept in the scene for reuse, but the normal Three.js matrix
// pass would still visit every wheel, limb and accessory beneath its invisible root.
// The next visible frame resumes the ordinary world-matrix update, including
// passengers reparented between vehicles and the scene.
import * as THREE from 'three';

export class ActorRoot extends THREE.Group {
  override updateMatrixWorld(force?: boolean): void {
    if (this.visible) super.updateMatrixWorld(force);
  }
}
