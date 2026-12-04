// Every storey of a building, walkable: what its floors are for, its core (stairs, and an elevator
// in a tall one) up through all of them, and the floors themselves (world/floors.ts) on the plates
// its facade shows (world/plates.ts). An office block's and a tower's floors are offices, a block of
// flats' flats, a house's bedrooms, a hospital's wards; over a shop, a bar or a workshop the first
// floor is its stores and office and the floors above are flats (offices in a tower).
import type { Building } from './cityTypes';
import { type FloorsPlan, type StoreyUse, upperFloors } from './floors';
import type { Interior } from './interiors';
import { massesFor } from './massing';
import { corePlate, localOf, type Plate, platesOf } from './plates';
import { addRoofStair, type Frame } from './roofStairs';
import type { StairPlan } from './stairs';

/** An elevator from this many storeys up. */
const LIFT_STOREYS = 5;

/** What each floor above the ground is for (index f - 1). */
export function usesFor(layout: Interior['layout'] | string, kind: Building['kind'], n: number): StoreyUse[] {
  const all = (u: StoreyUse) => Array.from({ length: n }, () => u);
  switch (layout) {
    case 'tower': case 'office': return all('offices');
    case 'apartments': case 'flats': return all('flats');
    case 'home': return all('house');
    case 'hospital': return all('wards');
    default: return Array.from({ length: n }, (_, k) => (k === 0 ? 'storeroom' : kind === 'tower' || layout === 'workshop' || layout === 'warehouse' ? 'offices' : 'flats'));
  }
}

/** A building's plates and what goes on them (none: no floors above the ground). */
export function storeyPlates(b: Building, bi: number, seed: number, point: Frame['point']): Plate[] {
  return platesOf(b, massesFor(b, seed, bi), localOf(point));
}

/** Whether a building this tall gets an elevator. */
export const liftFor = (b: Building, plates: Plate[]): boolean => b.kind !== 'house' && plates.length + 1 >= LIFT_STOREYS;

/** Builds interior i's floors on `plates` round the stairwell `stairs`. */
export function buildFloors(i: Interior, b: Building, plates: Plate[], stairs: StairPlan, lift: boolean, F: Frame): void {
  const plan: FloorsPlan = { plates, uses: usesFor(i.layout, b.kind, plates.length), stairs, lift, cap: b.kind === 'house' };
  i.floors = upperFloors(plan, F.rect, F.point, F.inward + Math.PI, F.inward);
}

/** Gives a walk-in ground floor (not a tower's or apartment block's lobby, which lays out its own
 *  core) its storeys: the stairs in a back corner of the part every floor shares, the floors above;
 *  a building of one storey, or with no room for stairs, just its stairs to the roof (if any). */
export function addStoreys(i: Interior, b: Building, bi: number, seed: number, F: Frame, doorA: number): void {
  const plates = b.obb ? [] : storeyPlates(b, bi, seed, F.point);
  if (!plates.length) { addRoofStair(i, b, F, doorA); return; }
  const lift = liftFor(b, plates);
  const want = (l: boolean) => addRoofStair(i, b, F, doorA, { n: plates.length, core: corePlate(plates), lift: l, cap: b.kind === 'house' });
  const stairs = want(lift) ?? (lift ? want(false) : null);
  if (!stairs) { addRoofStair(i, b, F, doorA); return; }
  buildFloors(i, b, plates, stairs, lift && !!i.elevator, F);
}
