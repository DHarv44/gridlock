import * as THREE from 'three';
import { VEHICLES } from '../../shared/packs';
import { buildingAt } from './buildingPicking';
import { EK, type InspectionTarget } from '../../shared/protocol';
import type { EntityStore } from '../net/entities';

type Views = ReadonlyMap<number, { root: THREE.Group }>;

export class NpcPicker {
  private aimRay = new THREE.Raycaster();
  private aimPoint = new THREE.Vector3();
  private pointer = new THREE.Vector2();

  pick(camera: THREE.Camera, x: number, y: number, store: EntityStore, peds: Views, vehs: Views, shells: THREE.InstancedMesh[]): number {
    const id = this.entityAlongRay(camera, x, y, store, peds, vehs);
    return id && !this.aimRay.intersectObjects(shells, false).length ? id : 0;
  }

  inspect(camera: THREE.Camera, x: number, y: number, store: EntityStore, peds: Views, vehs: Views, scene: THREE.Scene, own?: { pid: number; vid: number }): InspectionTarget | null {
    const id = this.entityAlongRay(camera, x, y, store, peds, vehs, own);
    const lot = buildingAt(this.aimRay, scene);
    if (lot !== undefined) return { kind: 'building', id: lot };
    return id ? { kind: 'entity', id } : null;
  }

  /** Leave the ray bounded by the nearest person or vehicle for the occlusion check. */
  private entityAlongRay(camera: THREE.Camera, x: number, y: number, store: EntityStore, peds: Views, vehs: Views, own?: { pid: number; vid: number }): number {
    this.aimRay.far = Infinity;
    this.pointer.set(x, y);
    this.aimRay.setFromCamera(this.pointer, camera);
    let nearest = Infinity, id = 0;
    for (const entity of store.all.values()) {
      if (entity.id === own?.pid || entity.id === own?.vid) continue;
      if (entity.kind !== EK.Ped && entity.kind !== EK.Veh) continue;
      const vehicle = entity.kind === EK.Veh;
      const root = vehicle ? vehs.get(entity.id)?.root : peds.get(entity.id)?.root;
      if (!root?.visible || !root.parent?.visible) continue;
      root.getWorldPosition(this.aimPoint);
      const radius = vehicle ? VEHICLES[entity.data[2]].length + 4 : 4;
      if (this.aimRay.ray.distanceSqToPoint(this.aimPoint) > radius * radius) continue;
      const hit = this.aimRay.intersectObject(root).find(h => h.object instanceof THREE.Mesh && h.object.visible);
      if (hit && hit.distance < nearest) {
        nearest = hit.distance;
        id = entity.id;
        // A bike's meshes include its seated riders. Resolve a hit on the rider in the ped pass.
        if (vehicle && VEHICLES[entity.data[2]].saddles) nearest += 0.0001;
      }
    }
    this.aimRay.far = nearest;
    return id;
  }
}
