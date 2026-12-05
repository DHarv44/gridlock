// Health bars over hurt people (NPCs and players alike): a slim bar just above them, green through
// yellow to red as they lose health. None until they're hurt, none once they're dead; the server
// sends each ped's health as 0..100 (snapshot.ts healthPct). The bars hang in the scene, not on the
// ped, so their turn, lean or seat can't tilt them.
// From above (the camera looks straight down, north up) a bar lies flat a little up the screen from
// them. Down in the street (the chase view, first person: render/eyeLevel.ts) it stands over their
// head facing the camera, the same size on screen near or far, lifted clear of the head by as much.
// Either way it's drawn behind whatever's in front of it (a wall, a roof), and not at all when they
// aren't (your own, from your own eyes).
import * as THREE from 'three';
import { WORLD } from '../../shared/world/worldSpec';
import { atEyeLevel, eyeCamera } from './eyeLevel';

/** From above: how high the bar floats (m over the ped's feet), how far north of them (up the
 *  screen). Its width and depth (m) at scale 1. */
const LIFT = 2.2, AHEAD = 0.9, WIDTH = 1.3, DEPTH = 0.2;
/** Down in the street: the top of a head, hat and all (m over the feet, at the world's ped scale:
 *  pedMesh.ts), the bar's scale per meter off (its size on screen: at 10 m it's full size), held
 *  within these, and its gap over the head (bar heights). */
const HEAD = 2.05 * (WORLD.pedScale ?? 1.55), PER_M = 1 / 10, SCALE = [0.2, 5] as const, GAP = 0.6;

// Built standing (x across, y up); laid flat from above by the group's turn.
const back = new THREE.PlaneGeometry(WIDTH + 0.1, DEPTH + 0.1);
// The fill grows from the left edge: its geometry starts at x = 0.
const fillGeo = new THREE.PlaneGeometry(1, DEPTH).translate(0.5, 0, 0);
// Drawn in plain color (no tone mapping, so the green reads green) and behind what's in front of
// it: someone indoors has their bar under the roof, like them.
const backMat = new THREE.MeshBasicMaterial({ color: '#111316', transparent: true, opacity: 0.8, toneMapped: false });

interface Bar { group: THREE.Group; fill: THREE.Mesh; mat: THREE.MeshBasicMaterial }

const at = new THREE.Vector3(), eye = new THREE.Vector3();
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

export class HealthBars {
  private bars = new Map<number, Bar>();

  constructor(private scene: THREE.Scene) {}

  /** Each frame per ped: `root` the ped's model (wherever it is: on foot or in a saddle), `pct` its
   *  health (0..100). `mine`: your own, which the HUD's bar shows at eye level (none over your head). */
  update(id: number, root: THREE.Object3D, pct: number, dead: boolean, mine = false): void {
    let bar = this.bars.get(id);
    if (pct >= 100 || dead || (mine && atEyeLevel())) { if (bar) this.drop(id); return; }
    if (!bar) { bar = make(); this.bars.set(id, bar); this.scene.add(bar.group); }
    root.getWorldPosition(at);
    const cam = atEyeLevel() ? eyeCamera() : null;
    if (cam) {
      cam.getWorldPosition(eye);
      const s = Math.min(SCALE[1], Math.max(SCALE[0], eye.distanceTo(at) * PER_M));
      cam.getWorldQuaternion(bar.group.quaternion);
      bar.group.scale.setScalar(s);
      bar.group.position.set(at.x, at.y + HEAD + DEPTH * GAP * s, at.z);
    } else {
      bar.group.quaternion.copy(FLAT);
      bar.group.scale.setScalar(1);
      bar.group.position.set(at.x, at.y + LIFT, at.z - AHEAD);
    }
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
  // Just in front of the backing: toward the camera standing, up from above.
  fill.position.set(-WIDTH / 2, 0, 0.01);
  bg.renderOrder = 11; fill.renderOrder = 12;
  group.add(bg, fill);
  return { group, fill, mat };
}
