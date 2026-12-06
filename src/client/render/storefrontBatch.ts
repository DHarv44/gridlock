// Storefront pieces sharing a shape and material draw together by map tile. The compacted
// instance list and the lot used by building picking always move together when a sign sells.
import * as THREE from 'three';
import { markBuilding } from './buildingPicking';
import { byTile } from './instancing';

interface Part {
  matrix: THREE.Matrix4;
  color: THREE.Color;
  lot: number;
  property?: number;
  sold: boolean;
}
interface Tile { mesh: THREE.InstancedMesh; parts: Part[]; lots: number[] }

export class StorefrontBatch {
  private parts: Part[] = [];
  private saleTiles: Tile[] = [];
  private pose = new THREE.Object3D();

  constructor(private geometry: THREE.BufferGeometry, private material: THREE.Material) {}

  add(lot: number, color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, turn = 0, property?: number): void {
    this.pose.position.set(x, y, z);
    this.pose.scale.set(sx, sy, sz);
    this.pose.rotation.y = turn;
    this.pose.updateMatrix();
    this.parts.push({ matrix: this.pose.matrix.clone(), color: new THREE.Color(color), lot, property, sold: false });
  }

  build(scene: THREE.Scene): THREE.InstancedMesh[] {
    const meshes: THREE.InstancedMesh[] = [];
    for (const parts of byTile(this.parts, p => [p.matrix.elements[12], p.matrix.elements[14]]).values()) {
      const mesh = new THREE.InstancedMesh(this.geometry, this.material, parts.length);
      const tile: Tile = { mesh, parts, lots: [] };
      this.packVisible(tile);
      // Initial bounds include every sign, even if it is later sold and put back on the market.
      mesh.computeBoundingSphere();
      markBuilding(mesh, tile.lots);
      scene.add(mesh);
      meshes.push(mesh);
      if (parts.some(p => p.property !== undefined)) this.saleTiles.push(tile);
    }
    this.parts = [];
    return meshes;
  }

  setOwners(owners: ReadonlyMap<number, string>): void {
    for (const tile of this.saleTiles) {
      let changed = false;
      for (const p of tile.parts) {
        const sold = p.property !== undefined && owners.has(p.property);
        if (sold !== p.sold) { p.sold = sold; changed = true; }
      }
      if (changed) this.packVisible(tile);
    }
  }

  private packVisible({ mesh, parts, lots }: Tile): void {
    let count = 0;
    for (const p of parts) {
      if (p.sold) continue;
      mesh.setMatrixAt(count, p.matrix);
      mesh.setColorAt(count, p.color);
      lots[count++] = p.lot;
    }
    mesh.count = count;
    lots.length = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
