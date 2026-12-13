// Cosmetic pen animals. One draw for the nearby yard, no extra simulation entities.
import * as THREE from 'three';
import { SERVICES } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import { groundAt } from '../../shared/world/terrain';
import { ownedOf } from '../game/ownedState';

export class LivestockView {
  private yards;
  private mesh: THREE.InstancedMesh;
  private part = new THREE.Object3D();
  private color = new THREE.Color();
  private next = 0;

  constructor(scene: THREE.Scene, city: City) {
    this.yards = (city.grounds ?? []).flatMap(g => {
      const stock = SERVICES[city.services[g.place]?.spec]?.livestock;
      return g.ranch && stock ? [{ id: g.place, pens: g.ranch.rounds, stock }] : [];
    });
    const capacity = this.yards.reduce((n, yard) => n + yard.stock.reduce((m, s) => m + s.count * 20, 0), 0);
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), capacity);
    this.mesh.visible = this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = this.mesh.castShadow = true;
    if (capacity) scene.add(this.mesh);
  }

  update(ts: number, x: number, y: number) {
    if (ts < this.next) return;
    this.next = ts + 80;
    const mesh = this.mesh;
    mesh.count = 0;
    for (const yard of this.yards) {
      const stages = ownedOf(yard.id)?.pens, first = yard.pens[0];
      if (!stages || !first || Math.hypot(first.x - x, first.y - y) > 145) continue;
      yard.stock.forEach((s, i) => {
        if (!(stages[i] >= 0)) return;
        const bird = s.kind === 'chickens', cow = s.kind === 'cattle';
        const pen = yard.pens[cow ? 0 : 1] ?? first;
        const scale = (cow ? 1 : bird ? 0.34 : 0.65) * (0.55 + 0.45 * stages[i] / s.stages);
        for (let j = 0; j < s.count; j++) {
          const a = j * Math.PI * 2 / s.count + i, t = ts / 1000 + 7 * j + i;
          const r = bird ? 1.5 : 3.8;
          const px = pen.x + r * Math.cos(a), py = pen.y + r * Math.sin(a);
          const z = groundAt(px, py), yaw = a + Math.sin(t * 0.4) * 0.3;
          const dx = Math.cos(yaw), dy = Math.sin(yaw);
          const box = (u: number, h: number, v: number, l: number, height: number, w: number, color: number) => {
            this.part.position.set(px + scale * (dx * u - dy * v), z + h * scale, py + scale * (dy * u + dx * v));
            this.part.rotation.y = -yaw;
            this.part.scale.set(l * scale, height * scale, w * scale);
            this.part.updateMatrix();
            mesh.setMatrixAt(mesh.count, this.part.matrix);
            mesh.setColorAt(mesh.count++, this.color.setHex(color));
          };
          const dark = 0x382b26, wool = 0xefe6d2, gold = 0xf0a632;
          const coat = cow ? (j ? 0x884b32 : dark) : bird && stages[i] === 0 ? 0xffdb74 : wool;
          const head = 1.24 + 0.18 * Math.sin(t * (bird ? 4 : 1.8));
          box(0, 0.9, 0, bird ? 1 : 1.6, 0.83, 0.8, coat);
          box(bird ? 0.48 : 0.96, head, 0, 0.55, 0.55, 0.55, cow || bird ? coat : dark);
          for (const side of [-1, 1]) {
            box(bird ? 0 : -0.56, 0.3, side * 0.24, 0.16, 0.6, 0.16, bird ? gold : dark);
            if (!bird) {
              box(0.54, 0.3, side * 0.24, 0.16, 0.6, 0.16, dark);
              box(0.84, head + 0.13, side * 0.34, 0.17, 0.12, 0.23, dark);
            }
            box(bird ? 0.61 : 1.09, head + 0.06, side * 0.276, 0.08, 0.08, 0.04, 0x100e0d);
          }
          if (bird) {
            box(0.85, head, 0, 0.25, 0.14, 0.18, gold);
            box(0.46, head + 0.34, 0, 0.32, 0.17, 0.1, 0xce3425);
            box(-0.54, 1.12, 0, 0.25, 0.52, 0.44, 0xb57e4c);
          } else if (cow) {
            box(1.25, head - 0.16, 0, 0.22, 0.22, 0.5, 0xda998a);
            box(-0.22, 0.95, 0, 0.51, 0.77, 0.82, wool);
            box(-0.84, 0.78, 0, 0.09, 0.82, 0.09, dark);
          } else box(0.87, head + 0.24, 0, 0.56, 0.2, 0.6, wool);
        }
      });
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }
}
