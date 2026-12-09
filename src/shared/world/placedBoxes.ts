// Things players have put down in their rooms (shared/placing.ts), and a zoo's stands, as collision
// boxes: unlike the rest of StaticWorld they come and go, so they're kept apart, bucketed in a grid of
// their own and swapped whole, a layer at a time, when a list changes. The server sets them; clients
// mirror its lists.
import type { Box2 } from './shapes';

const CELL = 8;
const key = (i: number, j: number) => i * 65536 + j;

export class PlacedBoxes {
  private boxes: Box2[] = [];
  private cells = new Map<number, number[]>();
  private stamp = new Uint32Array(0);
  private q = 0;

  get count(): number { return this.boxes.length; }

  private layers = new Map<string, Box2[]>();

  /** Everything put down now, by whoever keeps `layer` (replaces what that layer had): players' things
   *  (items/placements.ts), a zoo's stands (game/zoo/zooStands.ts). */
  set(list: Box2[], layer = 'placed'): void {
    this.layers.set(layer, list);
    const boxes = [...this.layers.values()].flat();
    this.boxes = boxes;
    this.cells.clear();
    this.stamp = new Uint32Array(boxes.length);
    boxes.forEach((b, id) => {
      for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++) {
        for (let j = Math.floor(b.y0 / CELL); j <= Math.floor(b.y1 / CELL); j++) {
          const k = key(i, j), list = this.cells.get(k);
          if (list) list.push(id); else this.cells.set(k, [id]);
        }
      }
    });
  }

  /** A broad-phase check for an otherwise empty street. Include all layers. */
  hasCandidates(x0: number, y0: number, x1: number, y1: number): boolean {
    if (!this.boxes.length) return false;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++)
        if (this.cells.has(key(i, j))) return true;
    return false;
  }

  /** Calls fn for each box overlapping the query rect's cells (each once). */
  near(x0: number, y0: number, x1: number, y1: number, fn: (b: Box2) => void): void {
    if (!this.boxes.length) return;
    const q = ++this.q;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) {
        const list = this.cells.get(key(i, j));
        if (!list) continue;
        for (const id of list) {
          if (this.stamp[id] === q) continue;
          this.stamp[id] = q;
          fn(this.boxes[id]);
        }
      }
    }
  }
}
