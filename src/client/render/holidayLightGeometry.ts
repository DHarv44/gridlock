// Bulbs keep their original size, fog and twinkle at every distance. Each camera submits just the
// map tiles touching its frustum, in one indexed draw per material. Wires select whole segments.
import * as THREE from 'three';
import { tileKey } from './instancing';
import type { Bulb } from './holidayLights';

interface Run { owner: number; other?: number; start: number; end: number }
interface Tile { bounds: THREE.Box3; runs: Run[]; visible: boolean }

export class HolidayLightGeometry extends THREE.BufferGeometry {
  private tiles: Tile[] = [];
  private order: Uint16Array | Uint32Array;
  private hidden = new Set<number>();
  private clip = new THREE.Matrix4();
  private view = new THREE.Frustum();

  constructor(bulbs: Bulb[], stride: 1 | 2 = 1) {
    super();
    const groups = new Map<number, number[]>();
    for (let i = 0; i < bulbs.length; i += stride) {
      const key = tileKey(bulbs[i].x, bulbs[i].y), group = groups.get(key);
      if (group) group.push(i); else groups.set(key, [i]);
    }
    const pos = new Float32Array(bulbs.length * 3), colors = stride === 1 ? new Float32Array(pos.length) : null;
    const p = new THREE.Vector3(), c = new THREE.Color();
    let n = 0;
    for (const starts of groups.values()) {
      const bounds = new THREE.Box3(), runs: Run[] = [];
      for (const i of starts) {
        const { owner, other } = bulbs[i];
        let run = runs[runs.length - 1];
        if (!run || run.owner !== owner || run.other !== other) runs.push(run = { owner, other, start: n, end: n });
        for (let j = i; j < i + stride; j++) {
          const b = bulbs[j];
          p.set(b.x, b.z, b.y).toArray(pos, n * 3);
          bounds.expandByPoint(p);
          if (colors) c.setHex(b.color).toArray(colors, n * 3);
          n++;
        }
        run.end = n;
      }
      this.tiles.push({ bounds: bounds.expandByScalar(0.6), runs, visible: true });
    }
    this.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (colors) this.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.order = bulbs.length <= 65535 ? new Uint16Array(n) : new Uint32Array(n);
    for (let i = 0; i < n; i++) this.order[i] = i;
    this.setIndex(new THREE.BufferAttribute(this.order.slice(), 1).setUsage(THREE.DynamicDrawUsage));
    this.setDrawRange(0, n);
    this.computeBoundingSphere();
  }

  select(camera: THREE.Camera, world: THREE.Matrix4, hidden: ReadonlySet<number>): void {
    this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world);
    this.view.setFromProjectionMatrix(this.clip, camera.coordinateSystem);
    let changed = this.hidden.size !== hidden.size;
    for (const owner of hidden) if (!this.hidden.has(owner)) changed = true;
    if (changed) {
      this.hidden.clear();
      for (const owner of hidden) this.hidden.add(owner);
    }
    for (const tile of this.tiles) {
      const visible = this.view.intersectsBox(tile.bounds);
      if (tile.visible !== visible) { tile.visible = visible; changed = true; }
    }
    if (!changed) return;
    const index = this.index!;
    let n = 0;
    for (const tile of this.tiles) if (tile.visible) {
      // Runs are packed consecutively. Only a hidden owner breaks a visible span.
      const runs = tile.runs, end = runs[runs.length - 1].end;
      let start = runs[0].start;
      if (hidden.size) for (const r of runs) {
        if (!hidden.has(r.owner) && (r.other === undefined || !hidden.has(r.other))) continue;
        if (start < r.start) {
          index.array.set(this.order.subarray(start, r.start), n);
          n += r.start - start;
        }
        start = r.end;
      }
      if (start < end) {
        index.array.set(this.order.subarray(start, end), n);
        n += end - start;
      }
    }
    this.setDrawRange(0, n);
    if (n) {
      index.clearUpdateRanges();
      index.addUpdateRange(0, n);
      index.needsUpdate = true;
    }
  }
}
