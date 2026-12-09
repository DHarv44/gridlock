// Doors, collision and stairs already have their own spatial indexes. Keeping
// every upper floor's individual wall and furnishing objects alive as well
// makes a major collection walk millions of mostly unused objects per room.
import type { City } from '../../shared/world/cityTypes';
import type { UpperFloor } from '../../shared/world/floors';
import type { Box, Prop, PropKind } from '../../shared/world/interiors';

class Floor implements UpperFloor {
  readonly f: number;
  readonly use: UpperFloor['use'];
  readonly rect: UpperFloor['rect'];
  readonly lift: UpperFloor['lift'];
  readonly stairs: UpperFloor['stairs'];
  readonly doors: UpperFloor['doors'];
  private readonly split: number;
  private wallsCache?: Box[];
  private propsCache?: Prop[];

  constructor(source: UpperFloor, private data: Float64Array, private kinds: PropKind[], codes: Map<PropKind, number>) {
    this.f = source.f; this.use = source.use; this.rect = source.rect;
    this.lift = source.lift; this.stairs = source.stairs; this.doors = source.doors;
    let i = 0;
    const write = ({ rect, h }: Box) => {
      data[i++] = rect.x0; data[i++] = rect.y0; data[i++] = rect.x1; data[i++] = rect.y1; data[i++] = h;
    };
    for (const wall of source.walls) write(wall);
    this.split = i;
    for (const prop of source.props) {
      write(prop);
      if (!codes.has(prop.kind)) codes.set(prop.kind, kinds.push(prop.kind) - 1);
      data[i++] = codes.get(prop.kind)!;
    }
  }

  private read(i: number): Box {
    const a = this.data;
    return { rect: { x0: a[i], y0: a[i + 1], x1: a[i + 2], y1: a[i + 3] }, h: a[i + 4] };
  }

  // Preserve array identity for seats and other caches once visited.
  get walls(): Box[] {
    if (!this.wallsCache) {
      this.wallsCache = [];
      for (let i = 0; i < this.split; i += 5) this.wallsCache.push(this.read(i));
    }
    return this.wallsCache;
  }

  get props(): Prop[] {
    if (!this.propsCache) {
      this.propsCache = [];
      for (let i = this.split; i < this.data.length; i += 6) {
        const { rect, h } = this.read(i);
        this.propsCache.push({ kind: this.kinds[this.data[i + 5]], rect, h });
      }
    }
    return this.propsCache;
  }
}

export function compactFloors(city: Pick<City, 'interiors'>): void {
  const kinds: PropKind[] = [], codes = new Map<PropKind, number>();
  for (const room of city.interiors) {
    for (let i = 0; i < room.floors.length; i++) {
      const floor = room.floors[i];
      // Only the simple generated layouts. Leave decorated/custom rooms intact.
      if (floor.walls.some(w => w.glass !== undefined) ||
          floor.props.some(p => p.on !== undefined || p.color !== undefined || p.back !== undefined || p.glass !== undefined)) continue;
      const data = new Float64Array(floor.walls.length * 5 + floor.props.length * 6);
      room.floors[i] = new Floor(floor, data, kinds, codes);
    }
  }
}
