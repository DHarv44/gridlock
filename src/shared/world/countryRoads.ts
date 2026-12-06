// Which sides of an open-country block have a road (roadgen.ts genGraph). Its roads run only along
// the arterial lines, and wherever it meets something that isn't open country: a town's streets, a
// plot kept for a place still to come. A side with neither is a back: farmland's plots (zone
// WildSpec.plots, world/lotgen.ts) don't front it. Shared: arithmetic only.
import { ZONES } from '../packs';
import { Dir } from './cityTypes';
import type { Cluster, RoadLayout } from './roadgen';

export function roadlessSides(L: RoadLayout, c: Cluster): Set<Dir> {
  const { xs, ys, cellZone, cellCluster, clusters } = L;
  const nx = xs.length - 1, ny = ys.length - 1;
  // Open: off the map, the river, or open country that's no one's plot.
  const open = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= nx || j >= ny) return true;
    const z = cellZone[j * nx + i], k = cellCluster[j * nx + i];
    return z < 0 || (ZONES[z].layout === 'wild' && (k < 0 || clusters[k].reserve === undefined));
  };
  const across = (cells: [number, number][]) => cells.every(([i, j]) => open(i, j));
  const row = (j: number) => Array.from({ length: c.i1 - c.i0 + 1 }, (_, k): [number, number] => [c.i0 + k, j]);
  const col = (i: number) => Array.from({ length: c.j1 - c.j0 + 1 }, (_, k): [number, number] => [i, c.j0 + k]);
  const out = new Set<Dir>();
  if (!ys[c.j0].arterial && across(row(c.j0 - 1))) out.add(Dir.N);
  if (!xs[c.i1 + 1].arterial && across(col(c.i1 + 1))) out.add(Dir.E);
  if (!ys[c.j1 + 1].arterial && across(row(c.j1 + 1))) out.add(Dir.S);
  if (!xs[c.i0].arterial && across(col(c.i0 - 1))) out.add(Dir.W);
  return out;
}
