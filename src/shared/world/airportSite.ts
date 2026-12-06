// Where an airport goes (ZoneSpec.layout 'airport'): one block in the corner of the map nearest its
// district, long enough along the coast for its runway and deep enough inland for the taxiway, the
// apron, the terminal and the landside. It takes those cells whichever district they fell to, cuts
// the arterials through them, and the coast road along its two sea sides is left out (roadgen.ts),
// so the block runs to the sea wall and the runway's end is at the water.
import type { AirportSpec, DistrictSpec } from '../packs/types';
import { LAND0, LAND_X1, LAND_Y1, MAP_H, MAP_W, type RoadLine, SIDEWALK_W } from './cityTypes';

/** Grass between the sea wall and the runway's side; past the runway's sea end; past its inland end. */
export const SEA_GAP = 16, SEA_END = 12, INLAND_END = 30;

/** The airport's corner of the map: its sea sides are the west (else east) and north (else south). */
export interface AirportSea { west: boolean; north: boolean }

/** How deep inland (m) the airport needs to be, across the runway. */
export function airportDepth(a: AirportSpec): number {
  return SEA_GAP + a.runway.width / 2 + a.taxiway.offset + a.taxiway.width / 2 + a.apron.depth + a.terminal.depth
    + a.landside.forecourt + a.landside.parking;
}

/** How long (m) the airport needs to be, along the runway. */
export const airportLength = (a: AirportSpec) => SEA_END + a.runway.length + INLAND_END;

/** The cells an airport for district `d` takes (inclusive), or null where it won't fit. */
export function airportCells(xs: RoadLine[], ys: RoadLine[], riverRow: number, d: DistrictSpec, a: AirportSpec):
  { i0: number; j0: number; i1: number; j1: number; sea: AirportSea } | null {
  // (Its seed is in fractions of the map's height on both axes: worldSpec.ts.)
  const west = d.x * MAP_H < MAP_W / 2, north = d.y < 0.5;
  const [needX, needY] = a.axis === 'ns' ? [airportDepth(a), airportLength(a)] : [airportLength(a), airportDepth(a)];
  const sx = span(xs, west, needX, LAND_X1), sy = span(ys, north, needY, LAND_Y1);
  if (!sx || !sy) return null;
  const [i0, i1] = sx, [j0, j1] = sy;
  // Not over the river, nor across a railway's corridor.
  if (riverRow >= j0 && riverRow <= j1) return null;
  for (let i = i0 + 1; i <= i1; i++) if (xs[i].rail) return null;
  for (let j = j0 + 1; j <= j1; j++) if (ys[j].rail) return null;
  return { i0, j0, i1, j1, sea: { west, north } };
}

/** Cells in from the low (or high) edge until the inner curb of the line past them is `need` m from
 *  the land's edge (and the sidewalk along it); `land1`: the land's far edge on this axis. */
function span(lines: RoadLine[], low: boolean, need: number, land1: number): [number, number] | null {
  const n = lines.length - 1;
  need += SIDEWALK_W + 2;
  if (low) {
    for (let k = 0; k < n; k++) if (lines[k + 1].pos - lines[k + 1].width / 2 - LAND0 >= need) return [0, k];
  } else {
    for (let k = n - 1; k >= 0; k--) if (land1 - (lines[k].pos + lines[k].width / 2) >= need) return [k, n - 1];
  }
  return null;
}
