// Broad-phase ceiling lookup for stance and walking, including upper-floor coordinate strips.
import type { City } from './cityTypes';
import type { Rect } from '../math';
import { FLOOR_H } from './levels';

const CELL = 24;
interface Ceiling { rect: Rect; z: number }
export class HeadClearance {
  private cells = new Map<string, Ceiling[]>();
  constructor(city: City) {
    for (const room of city.interiors) {
      this.add(room.room, room.wallH);
      for (const floor of room.floors) this.add(floor.rect, FLOOR_H);
    }
  }
  private add(rect: Rect, z: number): void {
    const c = { rect, z };
    for (let y = Math.floor(rect.y0 / CELL); y <= Math.floor(rect.y1 / CELL); y++) {
      for (let x = Math.floor(rect.x0 / CELL); x <= Math.floor(rect.x1 / CELL); x++) {
        const key = `${x},${y}`, a = this.cells.get(key) ?? [];
        a.push(c); this.cells.set(key, a);
      }
    }
  }
  /** Absolute ceiling above the current feet, or infinity outside. Radius includes door edges. */
  above(x: number, y: number, foot: number, r: number): number {
    let z = Infinity;
    for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) {
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
        for (const c of this.cells.get(`${i},${j}`) ?? []) {
          if (c.z <= foot) continue; // On the roof, not below it.
          const dx = x - Math.max(c.rect.x0, Math.min(c.rect.x1, x));
          const dy = y - Math.max(c.rect.y0, Math.min(c.rect.y1, y));
          if (dx * dx + dy * dy <= r * r) z = Math.min(z, c.z);
        }
      }
    }
    return z;
  }
}
