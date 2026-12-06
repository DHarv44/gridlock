// Town squares (packs SQUARES): a whole block of green in its district, laid out by
// world/parkLayout.ts (`square`): walks across and corner to corner, a monument at its heart, a
// fountain or bandstand out on the diagonals, benches, lamps, a clock and old trees. The road layout
// claims the block (pickSquares, after the campuses); the lot builder makes it one park lot marked
// with its square, and marks the lots across its streets as facing it (markFacing). Server and
// clients both run this: arithmetic only, no randomness.
import { DISTRICTS, SQUARES, ZONES } from '../packs';
import { MAP_H } from './worldSpec';
import { type Block, Dir, type Lot, type RoadLine } from './cityTypes';
import type { Run } from './campus';

/** The smallest block side a square fits (m, curb to curb), and the largest. */
const MIN_SIDE = 52, MAX_SIDE = 170;
/** How far across a street a lot still faces the square (m, its front to the square's curb). */
const ACROSS = 34;

/** Finds each square its block: a single block in its district, ringed by streets (no railway, no
 *  open country), the nearest the district's middle and the squarest. `free(i, j, z)`: the cell is
 *  unclaimed and in zone z. */
export function pickSquares(xs: RoadLine[], ys: RoadLine[], cellZone: Int16Array, cellDistrict: Int16Array, riverRow: number,
  free: (i: number, j: number, z: number) => boolean, claim: (run: Run, square: number) => void): void {
  const nx = xs.length - 1, ny = ys.length - 1;
  SQUARES.forEach((spec, si) => {
    const di = DISTRICTS.findIndex((d) => d.name === spec.district);
    if (di < 0) return;
    const d = DISTRICTS[di];
    let best: Run | null = null, bestScore = Infinity;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, z = cellZone[k];
      if (cellDistrict[k] !== di || z < 0 || !free(i, j, z) || ZONES[z].layout !== 'buildings') continue;
      if (j === riverRow || [xs[i], xs[i + 1], ys[j], ys[j + 1]].some((l) => l.rail)) continue;
      const w = xs[i + 1].pos - xs[i].pos, h = ys[j + 1].pos - ys[j].pos;
      if (Math.min(w, h) < MIN_SIDE || Math.max(w, h) > MAX_SIDE) continue;
      // (District seeds are fractions of the map's height on both axes: worldSpec.ts.)
      const u = (xs[i].pos + w / 2) / MAP_H, v = (ys[j].pos + h / 2) / MAP_H;
      const score = Math.hypot(u - d.x, v - d.y) * MAP_H + (Math.max(w, h) / Math.min(w, h) - 1) * 40;
      if (score < bestScore) { best = { i0: i, j0: j, i1: i, j1: j }; bestScore = score; }
    }
    if (best) claim(best, si);
  });
}

/** Marks the lots across a square's streets (their fronts toward it) as facing it: where civic
 *  buildings go (placegen, ServiceSpec.onSquare). */
export function markFacing(blocks: Block[], lots: Lot[]): void {
  const squares = blocks.filter((b) => b.square !== undefined);
  if (!squares.length) return;
  for (const lot of lots) {
    if (lot.front < 0 || lot.alley || lot.square !== undefined) continue;
    const r = lot.rect;
    for (const sq of squares) {
      if (sq.id === lot.block) continue;
      const s = sq.rect;
      // The gap from the lot's front edge across to the square's curb, and whether they overlap along it.
      const [gap, overlap] =
        lot.front === Dir.N ? [r.y0 - s.y1, Math.min(r.x1, s.x1) - Math.max(r.x0, s.x0)]
        : lot.front === Dir.S ? [s.y0 - r.y1, Math.min(r.x1, s.x1) - Math.max(r.x0, s.x0)]
        : lot.front === Dir.W ? [r.x0 - s.x1, Math.min(r.y1, s.y1) - Math.max(r.y0, s.y0)]
        : [s.x0 - r.x1, Math.min(r.y1, s.y1) - Math.max(r.y0, s.y0)];
      if (gap >= 0 && gap <= ACROSS && overlap > Math.min(4, (lot.front === Dir.N || lot.front === Dir.S ? r.x1 - r.x0 : r.y1 - r.y0) / 2)) {
        lot.facesSquare = sq.square;
        break;
      }
    }
  }
}
