// Health bars over hurt people (NPCs and players alike): a slim bar just above them on screen, level with the screen (the camera
// looks straight down, north up), green through yellow to red as they lose health. None until
// they're hurt, none once they're dead; the server sends each ped's health as 0..100 (snapshot.ts
// healthPct). The bars hang in the scene, not on the ped, so their turn, lean or seat can't tilt them.
import * as THREE from 'three';

/** How high the bar floats (m over the ped's feet), how far north of them (up the screen), and its
 *  width and depth (m). */
const LIFT = 2.2, AHEAD = 0.9, WIDTH = 1.3, DEPTH = 0.2;

const back = new THREE.PlaneGeometry(WIDTH + 0.1, DEPTH + 0.1).rotateX(-Math.PI / 2);
// The fill grows from the left edge: its geometry starts at x = 0.
const fillGeo = new THREE.PlaneGeometry(1, DEPTH).translate(0.5, 0, 0).rotateX(-Math.PI / 2);
// Drawn in plain colour (no tone mapping, so the green reads green) and behind what's in front of
// it: someone indoors has their bar under the roof, like them.
const backMat = new THREE.MeshBasicMaterial({ color: '#111316', transparent: true, opacity: 0.8, toneMapped: false });

interface Bar { group: THREE.Group; fill: THREE.Mesh; mat: THREE.MeshBasicMaterial }

const at = new THREE.Vector3();

export class HealthBars {
  private bars = new Map<number, Bar>();

  constructor(private scene: THREE.Scene) {}

  /** Each frame per ped: `root` the ped's model (wherever it is: on foot or in a saddle), `pct` its
   *  health (0..100). */
  update(id: number, root: THREE.Object3D, pct: number, dead: boolean): void {
    let bar = this.bars.get(id);
    if (pct >= 100 || dead) { if (bar) this.drop(id); return; }
    if (!bar) { bar = make(); this.bars.set(id, bar); this.scene.add(bar.group); }
    root.getWorldPosition(at);
    bar.group.position.set(at.x, at.y + LIFT, at.z - AHEAD);
    bar.group.visible = root.visible;
    const k = Math.max(0, pct) / 100;
    bar.fill.scale.x = Math.max(0.001, k * WIDTH);
    bar.mat.color.setRGB(k > 0.5 ? 2 * (1 - k) : 1, k > 0.5 ? 1 : 2 * k, 0.15);
  }

  drop(id: number): void {
    const bar = this.bars.get(id);
    if (!bar) return;
    bar.group.removeFromParent();
    bar.mat.dispose();
    this.bars.delete(id);
  }
}

function make(): Bar {
  const group = new THREE.Group();
  const bg = new THREE.Mesh(back, backMat);
  const mat = new THREE.MeshBasicMaterial({ color: '#3fd15a', toneMapped: false });
  const fill = new THREE.Mesh(fillGeo, mat);
  fill.position.set(-WIDTH / 2, 0.01, 0);
  bg.renderOrder = 11; fill.renderOrder = 12;
  group.add(bg, fill);
  return { group, fill, mat };
}
