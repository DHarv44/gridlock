// The continuous street painting, clipped at the quay and split on exactly the local terrain grid.
// A loaded tile takes over its two triangles. Both textures still blend on that tile's one surface.
import * as THREE from 'three';
import { CHUNK } from './groundPaint';

export class GroundAtlas extends THREE.PlaneGeometry {
  private i0: number;
  private j0: number;
  private columns: number;
  private rows: number;

  constructor(lo: number, hiX: number, hiY: number) {
    const i0 = Math.floor(lo / CHUNK), j0 = Math.floor(lo / CHUNK);
    const columns = Math.ceil(hiX / CHUNK) - i0, rows = Math.ceil(hiY / CHUNK) - j0;
    super(1, 1, columns, rows);
    this.i0 = i0; this.j0 = j0; this.columns = columns; this.rows = rows;
    const { position, normal, uv } = this.attributes;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const x = THREE.MathUtils.clamp((i + i0) * CHUNK, lo, hiX);
      const z = THREE.MathUtils.clamp((j + j0) * CHUNK, lo, hiY);
      const v = j * (columns + 1) + i;
      position.setXYZ(v, x - (lo + hiX) / 2, 0, z - (lo + hiY) / 2);
      normal.setXYZ(v, 0, 1, 0);
      uv.setXY(v, (x - lo) / (hiX - lo), (hiY - z) / (hiY - lo));
    }
    this.index!.setUsage(THREE.DynamicDrawUsage);
  }

  setDetailed(i: number, j: number, detailed: boolean): void {
    i -= this.i0; j -= this.j0;
    if (i < 0 || j < 0 || i >= this.columns || j >= this.rows) return;
    const a = j * (this.columns + 1) + i, b = a + this.columns + 1;
    const index = this.index!, offset = (j * this.columns + i) * 6;
    if (detailed) index.array.fill(a, offset, offset + 6);
    else index.array.set([a, b, a + 1, b, b + 1, a + 1], offset);
    index.addUpdateRange(offset, 6);
    index.needsUpdate = true;
  }
}
