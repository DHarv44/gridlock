// The mirrors of the car you're sat in, showing the road behind: the rear-view on the windshield
// (art/cabin.py's `mirror_glass`) and, on high quality, the two door mirrors (art/parts.py's
// `door_mirror`). Each is a small picture from the mirror's own place looking back, reversed left to
// right like a real one (the uvs do that, render/cabinView.ts). Drawn only while you're in the seat
// in first person, one a frame: the rear-view every other frame, the doors taking turns between.
import * as THREE from 'three';

export type MirrorKind = 'rear' | 'left' | 'right';

/** Each kind's picture (px, the glass's shape), its view up and down (deg), and how far it looks
 *  out from straight back (rad, + away from the car). A door mirror's convex: it sees wider. */
const LOOK: Record<MirrorKind, { w: number; h: number; fov: number; out: number }> = {
  rear: { w: 352, h: 80, fov: 14, out: 0 },
  left: { w: 128, h: 96, fov: 26, out: 0.22 },
  right: { w: 128, h: 96, fov: 26, out: 0.22 },
};

const QUAT = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

class Mirror {
  // Made up front: a car's materials are copied as it's built (the bridge fade), and the copies
  // have to carry the picture.
  readonly target: THREE.WebGLRenderTarget;
  readonly cam: THREE.PerspectiveCamera;
  /** The glass's look: the picture behind, a little darker than the world (it's silvered glass). */
  readonly material: THREE.MeshBasicMaterial;
  glass: THREE.Mesh | null = null;

  constructor(readonly kind: MirrorKind) {
    const l = LOOK[kind];
    this.target = new THREE.WebGLRenderTarget(l.w, l.h, { depthBuffer: true });
    this.cam = new THREE.PerspectiveCamera(l.fov, l.w / l.h, 0.3, 400);
    this.material = new THREE.MeshBasicMaterial({ color: 0xd2d4d6, map: this.target.texture });
  }

  /** Back along the car (not your head: the mirror's fixed to it), a touch down at the road, and
   *  out to its side for a door mirror; from the middle of the glass. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, car: THREE.Object3D): void {
    const glass = this.glass!, out = LOOK[this.kind].out;
    const yaw = this.kind === 'left' ? -out : out;
    const back = new THREE.Vector3(-1, -0.05, 0).applyAxisAngle(UP, yaw).applyQuaternion(car.getWorldQuaternion(QUAT));
    glass.geometry.boundingBox ?? glass.geometry.computeBoundingBox();
    const p = glass.localToWorld(glass.geometry.boundingBox!.getCenter(this.cam.position));
    this.cam.lookAt(p.x + back.x, p.y + back.y, p.z + back.z);
    renderer.setRenderTarget(this.target);
    renderer.render(scene, this.cam);
  }
}

class Mirrors {
  private readonly all: Record<MirrorKind, Mirror> = { rear: new Mirror('rear'), left: new Mirror('left'), right: new Mirror('right') };
  private car: THREE.Object3D | null = null;
  private frame = 0;

  /** The material a mirror's glass wears. */
  material(kind: MirrorKind): THREE.MeshBasicMaterial { return this.all[kind].material; }

  /** Each frame you're in the seat: the car (its heading turns the views) and its mirrors' glass,
   *  before the scene's drawn. */
  want(car: THREE.Object3D, glass: Partial<Record<MirrorKind, THREE.Mesh>>): void {
    this.car = car;
    for (const k of Object.keys(this.all) as MirrorKind[]) this.all[k].glass = glass[k] ?? null;
  }

  /** Drawn just before the frame, if a cabin asked; the door mirrors only if `sides` (high quality). */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sides: boolean): void {
    const car = this.car;
    this.car = null;
    if (!car) return;
    const f = this.frame++ % 4;
    const m = f % 2 === 0 ? this.all.rear : sides ? this.all[f === 1 ? 'left' : 'right'] : null;
    if (!m?.glass) return;
    const shadows = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget();
    renderer.shadowMap.autoUpdate = false;
    m.draw(renderer, scene, car);
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = shadows;
  }
}

export const mirrors = new Mirrors();
