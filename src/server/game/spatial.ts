// Uniform-grid spatial hash for moving entities, rebuilt every tick.
const CELL = 16;
const STRIP = 16; // Adjacent columns in one row share a lookup.
const DIM = 2048;

interface RowStrip<T> {
  key: number;
  mask: number;
  cells: T[][];
}

export class SpatialHash<T extends { id: number }> {
  private strips = new Map<number, RowStrip<T>>();
  private active: RowStrip<T>[] = [];
  private spare: RowStrip<T>[] = [];

  clear(): void {
    // A room rebuilds twice per tick. Retain the map entries where the same
    // street is still occupied, and recycle a strip after one empty rebuild.
    let kept = 0;
    for (const strip of this.active) {
      if (!strip.mask) {
        this.strips.delete(strip.key);
        this.spare.push(strip);
        continue;
      }
      this.active[kept++] = strip;
      for (let bits = strip.mask; bits; bits &= bits - 1) {
        const column = 31 - Math.clz32(bits & -bits);
        // Pop releases entity references without discarding small backing arrays.
        const cell = strip.cells[column];
        while (cell.length) cell.pop();
      }
      strip.mask = 0;
    }
    this.active.length = kept;
  }

  insert(e: T, x: number, y: number): void {
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
    const key = j * DIM + Math.floor(i / STRIP);
    let strip = this.strips.get(key);
    if (!strip) {
      strip = this.spare.pop() ?? { key, mask: 0, cells: [] };
      strip.key = key;
      this.active.push(strip);
      this.strips.set(key, strip);
    }
    const column = i & (STRIP - 1);
    strip.mask |= 1 << column;
    (strip.cells[column] ??= []).push(e);
  }

  /** Visits occupied cells in row and column order. Callers check the exact distance. */
  query(x: number, y: number, r: number, fn: (e: T) => void,
      position?: (e: T) => { x: number; y: number }, radius2 = Infinity): void {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((y - r) / CELL), j1 = Math.floor((y + r) / CELL);
    const first = Math.floor(i0 / STRIP), last = Math.floor(i1 / STRIP);
    const left = -1 << (i0 & (STRIP - 1)), right = (2 << (i1 & (STRIP - 1))) - 1;
    for (let j = j0; j <= j1; j++) {
      for (let block = first; block <= last; block++) {
        const strip = this.strips.get(j * DIM + block);
        if (!strip) continue;
        let bits = strip.mask;
        if (block === first) bits &= left;
        if (block === last) bits &= right;
        while (bits) {
          const column = 31 - Math.clz32(bits & -bits);
          const cell = strip.cells[column];
          for (let i = 0; i < cell.length; i++) {
            const e = cell[i];
            if (position) {
              const b = position(e);
              if (!((b.x - x) ** 2 + (b.y - y) ** 2 <= radius2)) continue;
            }
            fn(e);
          }
          bits &= bits - 1;
        }
      }
    }
  }
}
