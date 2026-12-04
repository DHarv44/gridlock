// The gunsmith screen's view (hud/gunsmith.ts): the gun side-on and large, muzzle to the right, lit
// on a dark bench; it sways a little, and turns a little by dragging (or the stick), always easing
// back to side-on. Tells the screen where each slot's marker falls on the canvas.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type PartSlot, WEAPONS } from '../../shared/packs';
import { slotSpots } from './gunAnchors';
import { gunWithParts } from './gunBuild';

/** Side-on, turned a touch toward you; how far a drag can turn it. */
const REST = -0.16, MAX_TURN = 0.8;

export class GunsmithStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(22, 1, 0.01, 50);
  private holder = new THREE.Group();
  private gun: THREE.Group | null = null;
  private key = '';
  private w = -1;
  private yaw = REST;
  private t = 0;
  private held = false;
  private v = new THREE.Vector3();
  /** The gun's bare model: its middle (moved to the origin) and size. */
  private centre = new THREE.Vector3();
  private size = new THREE.Vector3(1, 0.3, 0.1);

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pm.dispose();
    const key = new THREE.DirectionalLight('#fff4e6', 2.4);
    key.position.set(1.5, 4, 3);
    const rim = new THREE.DirectionalLight('#9fb6ff', 1.6);
    rim.position.set(-3, 1.5, -3);
    this.scene.add(key, rim, new THREE.HemisphereLight('#d8dee6', '#1a1714', 0.9), this.holder);
    let drag: number | null = null;
    canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; this.held = true; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (drag !== null) { this.turnBy((e.clientX - drag) * 0.008); drag = e.clientX; } });
    const up = () => { drag = null; this.held = false; };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  }

  /** Shows gun `w` (a weapon index) with `parts` (item indices) fitted, framed to its length. */
  show(w: number, parts: readonly number[]): void {
    const key = `${w}:${parts.join(',')}`;
    if (key === this.key) return;
    const spec = WEAPONS[w];
    this.key = key;
    if (this.gun) this.holder.remove(this.gun);
    this.gun = gunWithParts(spec, parts, true);
    this.holder.add(this.gun);
    if (w === this.w) return;
    // A new gun: framed on its bare model, so fitting a part doesn't jump the view.
    this.w = w;
    const b = new THREE.Box3().setFromObject(gunWithParts(spec, [], true)), c = b.getCenter(new THREE.Vector3());
    this.centre.set(-c.x, -c.y, -c.z);
    this.size = b.getSize(new THREE.Vector3());
    this.fit();
  }

  /** Back far enough to see the gun's length (with room for the markers) across the canvas. */
  private fit(): void {
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const d = Math.max((this.size.x * 0.68) / (tan * this.camera.aspect), (this.size.y * 1.5) / tan);
    this.camera.position.set(0, d * 0.06, d);
    this.camera.lookAt(0, 0, 0);
  }

  turnBy(rad: number): void { this.yaw = THREE.MathUtils.clamp(this.yaw + rad, REST - MAX_TURN, REST + MAX_TURN); }

  /** Where each of the gun's slots falls on the canvas (CSS px), for its marker. */
  marks(): Partial<Record<PartSlot, { x: number; y: number }>> {
    const out: Partial<Record<PartSlot, { x: number; y: number }>> = {};
    if (this.w < 0 || !this.gun) return out;
    const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight;
    this.gun.updateWorldMatrix(true, false);
    for (const [s, spot] of Object.entries(slotSpots(WEAPONS[this.w]))) {
      this.v.set(...spot!.mark).applyMatrix4(this.gun.matrixWorld).project(this.camera);
      out[s as PartSlot] = { x: (this.v.x + 1) / 2 * cw, y: (1 - this.v.y) / 2 * ch };
    }
    return out;
  }

  render(dt: number): void {
    const cv = this.canvas, pr = this.renderer.getPixelRatio();
    const w = cv.clientWidth, h = cv.clientHeight;
    if (w && h && (cv.width !== Math.round(w * pr) || cv.height !== Math.round(h * pr))) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.fit();
    }
    this.t += dt;
    if (!this.held) this.yaw += (REST - this.yaw) * Math.min(1, dt * 1.5);
    this.holder.rotation.set(Math.sin(this.t * 0.5) * 0.015, this.yaw + Math.sin(this.t * 0.35) * 0.03, 0);
    if (this.gun) this.gun.position.copy(this.centre);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.holder.clear();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
