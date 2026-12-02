// Uniform-grid spatial hash for moving entities, rebuilt every tick.
const CELL = 16;
const STRIP = 16; // Adjacent columns in one row share a lookup.
const DIM = 2048;

interface RowStrip<T> {
  mask: number;
  cells: T[][];
}

export class SpatialHash<T extends { id: number }> {
  private strips = new Map<number, RowStrip<T>>();
  private spare: RowStrip<T>[] = [];

  clear(): void {
    for (const strip of this.strips.values()) {
      for (let bits = strip.mask; bits; bits &= bits - 1) {
        const column = 31 - Math.clz32(bits & -bits);
        strip.cells[column].length = 0;
      }
      strip.mask = 0;
      this.spare.push(strip);
    }
    this.strips.clear();
  }

  insert(e: T, x: number, y: number): void {
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
    const key = j * DIM + Math.floor(i / STRIP);
    let strip = this.strips.get(key);
    if (!strip) {
      strip = this.spare.pop() ?? { mask: 0, cells: [] };
      this.strips.set(key, strip);
    }
    const column = i & (STRIP - 1);
    strip.mask |= 1 << column;
    (strip.cells[column] ??= []).push(e);
  }

  /** Visits occupied cells in row and column order. Callers check the exact distance. */
  query(x: number, y: number, r: number, fn: (e: T) => void): void {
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
          for (const e of strip.cells[column]) fn(e);
          bits &= bits - 1;
        }
      }
    }
  }
}
