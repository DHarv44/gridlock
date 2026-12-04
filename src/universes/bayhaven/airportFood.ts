// What the airport's bar sells (places.ts airport_bar), at airport prices: twice the town's or more
// for the same coffee and sandwich, and a pint dearer than anywhere in Bayhaven.
import type { ItemSpec, WeaponMat, WeaponPart } from '../../shared/packs/types';

const B = (x0: number, x1: number, y0: number, y1: number, d: number, mat: WeaponMat): WeaponPart =>
  ({ shape: 'box', x: [x0, x1], y: [y0, y1], z: [-d / 2, d / 2], mat });
const U = (y0: number, y1: number, r: number, mat: WeaponMat): WeaponPart =>
  ({ shape: 'cyl', axis: 'y', x: [-r, r], y: [y0, y1], z: [-r, r], mat });

const BAR = ['property:airport_bar'];

export const AIRPORT_FOOD: ItemSpec[] = [
  { id: 'lager', name: 'Pint of lager', weight: 0.6, use: { heal: 4 }, sold: BAR, price: 11,
    model: [U(-0.08, 0.06, 0.042, '#d9a22a'), U(0.06, 0.085, 0.044, '#f4f1ea')] },
  { id: 'flat_white', name: 'Flat white', weight: 0.4, use: { heal: 10 }, sold: BAR, price: 6,
    model: [U(-0.06, 0.04, 0.042, '#f4efe6'), U(0.04, 0.052, 0.045, '#2a2a2a'), B(-0.043, 0.043, -0.02, 0.01, 0.086, '#1f4d6b')] },
  { id: 'wrapped_sandwich', name: 'Wrapped sandwich', weight: 0.3, use: { heal: 20 }, sold: BAR, price: 15,
    model: [B(-0.08, 0.08, -0.03, 0.03, 0.06, '#d9a55c'), B(-0.082, 0.082, -0.032, 0.032, 0.02, '#e8ecee')] },
  { id: 'bottled_water', name: 'Bottle of water', weight: 0.5, use: { heal: 4 }, sold: BAR, price: 5,
    model: [U(-0.1, 0.07, 0.03, '#9fd0e8'), U(0.07, 0.1, 0.015, '#2a6fb0')] },
];
