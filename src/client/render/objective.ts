// The job marker in the GTA2 manner: a bobbing arrow over the objective. The way there is the road
// route drawn on the radar and the map (game/waypoint.ts JobRoute), as for a waypoint.
import * as THREE from 'three';
import { FLOOR_H } from '../../shared/world/levels';
import type { ParticleLayer } from './particles';

const YELLOW = '#ffd21f';

export class ObjectiveMarker {
  private over: THREE.Group;
  private t = 0;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.MeshBasicMaterial({ color: YELLOW });
    this.over = new THREE.Group();
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 4).rotateX(Math.PI), mat);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), mat);
    shaft.position.y = 1.4;
    this.over.add(head, shaft);
    this.over.visible = false;
    scene.add(this.over);
  }

  /** `target` [x, y] or, upstairs, [x, y, floor]; `floor`: the one you're on. On its floor the arrow
   *  hangs over the spot at that floor's height (rendered upstairs: render/interiors.ts) with its glow
   *  on the floor; anywhere else it stands over the building as usual. */
  update(dt: number, target: number[] | null, glow: ParticleLayer, floor = 0): void {
    this.t += dt;
    if (!target) { this.over.visible = false; return; }
    const [tx, ty, tf = 0] = target;
    const here = tf > 0 && tf === floor;
    this.over.visible = true;
    // Seen from above an arrow is a small square, so on its floor it keeps its size (just under the
    // cut-away ceiling) and the glow pools on that floor at the spot, as it does on the street.
    this.over.scale.setScalar(here ? 0.8 : 1);
    this.over.position.set(tx, here ? tf * FLOOR_H + 1.6 + Math.sin(this.t * 4) * 0.25 : 4.5 + Math.sin(this.t * 4) * 0.6, ty);
    this.over.rotation.y = this.t * 2;
    glow.put(tx, ty, (here ? tf * FLOOR_H : 0) + 0.09, here ? 3 : 4, 1, 0, 1, 0.82, 0.1, here ? 0.55 : 0.4);
  }
}
