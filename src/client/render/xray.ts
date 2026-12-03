// You through whatever is over you: after the frame, your ped (or the car you drive) is drawn again
// as a flat pale shape only where something nearer the camera covers it. A stencil pre-pass marks
// where you're already seen, so your shoulders don't show your own legs through them.
import * as THREE from 'three';

const LAYER = 5;

class Xray {
  private cur: THREE.Object3D | null = null;
  private next: THREE.Object3D | null = null;
  /** Marks where you're in plain view (stencil 1); draws nothing. */
  private seen = new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  });
  /** Behind something, and not where you're already seen. */
  private shape = new THREE.MeshBasicMaterial({
    color: '#f4e9cf', transparent: true, opacity: 0.5, fog: false, depthWrite: false, depthFunc: THREE.GreaterDepth,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp,
  });

  /** This frame's subject: your ped on foot, or what you drive (worldView.ts). */
  mark(o: THREE.Object3D): void { this.next = o; }

  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    const o = this.next;
    this.next = null;
    if (o !== this.cur) {
      this.cur?.traverse((p) => p.layers.disable(LAYER));
      this.cur = o;
    }
    if (!o || !o.parent) return;
    // Solid parts only: not a headlight's beam or a glow.
    o.traverse((p) => { if (solid(p)) p.layers.enable(LAYER); });
    const { autoClear } = renderer, shadows = renderer.shadowMap.autoUpdate, mask = camera.layers.mask;
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    camera.layers.set(LAYER);
    scene.overrideMaterial = this.seen;
    renderer.render(scene, camera);
    scene.overrideMaterial = this.shape;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    camera.layers.mask = mask;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.autoClear = autoClear;
  }
}

const solid = (p: THREE.Object3D): boolean => {
  if (!(p as THREE.Mesh).isMesh) return false;
  const m = (p as THREE.Mesh).material;
  return !(Array.isArray(m) ? m.some((x) => x.transparent) : m.transparent);
};

export const xray = new Xray();
