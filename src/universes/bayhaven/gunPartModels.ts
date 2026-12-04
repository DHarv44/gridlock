// How Bayhaven's weapon parts look (gunParts.ts), in meters around the slot's spot on the gun: x
// toward the muzzle, y up, z to the right. A muzzle part starts at the tip and runs on; an optic
// sits on top; what hangs under (a grip, a magazine, a bipod) runs down from it; a stock runs back.
// The same model is the part's picture in the inventory.
import type { WeaponPart } from '../../shared/packs/types';

const box = (x: [number, number], y: [number, number], z: [number, number], mat: WeaponPart['mat']): WeaponPart => ({ shape: 'box', x, y, z, mat });
const tube = (x: [number, number], r: number, y: number, mat: WeaponPart['mat']): WeaponPart => ({ shape: 'cyl', x, y: [y - r, y + r], z: [-r, r], mat });

/** A telescopic sight of this length (m) and tube radius, on two rings. */
function scope(len: number, r: number): WeaponPart[] {
  const h = len / 2, y = 0.03 + r;
  return [
    tube([-h, h], r, y, 'black'),
    tube([-h - 0.035, -h + 0.01], r * 1.35, y, 'black'),
    tube([h - 0.02, h + 0.045], r * 1.6, y, 'black'),
    tube([h + 0.044, h + 0.047], r * 1.4, y, 'glass'),
    box([-h * 0.55, -h * 0.4], [0, y], [-0.01, 0.01], 'black'),
    box([h * 0.4, h * 0.55], [0, y], [-0.01, 0.01], 'black'),
    box([-0.012, 0.012], [y + r, y + r + 0.014], [-0.009, 0.009], 'black'),
  ];
}

export const PART_MODELS: Record<string, WeaponPart[]> = {
  red_dot: [
    box([-0.035, 0.035], [0, 0.014], [-0.014, 0.014], 'black'),
    tube([-0.028, 0.028], 0.019, 0.034, 'black'),
    tube([0.027, 0.03], 0.015, 0.034, 'glass'),
  ],
  scope_4x: scope(0.2, 0.016),
  scope_8x: scope(0.3, 0.019),
  suppressor: [tube([0, 0.17], 0.02, 0, 'black'), tube([0.165, 0.172], 0.012, 0, 'steel')],
  compensator: [box([0, 0.055], [-0.014, 0.014], [-0.014, 0.014], 'steel'), box([0.012, 0.042], [0.014, 0.018], [-0.008, 0.008], 'black')],
  choke: [tube([0, 0.04], 0.017, 0, 'steel')],
  long_barrel: [tube([0, 0.16], 0.011, 0, 'steel'), box([0.15, 0.158], [0.01, 0.022], [-0.003, 0.003], 'black')],
  heavy_barrel: [tube([0, 0.09], 0.016, 0, 'black'), tube([0.02, 0.07], 0.019, 0, 'black')],
  foregrip: [box([-0.016, 0.016], [-0.095, 0], [-0.015, 0.015], 'polymer'), box([-0.03, 0.03], [-0.008, 0], [-0.017, 0.017], 'black')],
  bipod: [
    box([-0.025, 0.025], [-0.018, 0], [-0.02, 0.02], 'black'),
    box([-0.006, 0.006], [-0.15, -0.012], [-0.04, -0.03], 'black'),
    box([-0.006, 0.006], [-0.15, -0.012], [0.03, 0.04], 'black'),
  ],
  ext_mag: [box([-0.022, 0.022], [-0.12, 0], [-0.012, 0.012], 'black'), box([-0.024, 0.024], [-0.13, -0.12], [-0.014, 0.014], 'polymer')],
  drum_mag: [box([-0.02, 0.02], [-0.04, 0], [-0.012, 0.012], 'black'), { shape: 'cyl', axis: 'z', x: [-0.06, 0.06], y: [-0.15, -0.03], z: [-0.035, 0.035], mat: 'black' }],
  quick_mag: [box([-0.02, 0.02], [-0.07, 0], [-0.012, 0.012], 'black'), box([-0.024, 0.024], [-0.085, -0.07], [-0.014, 0.014], 'red')],
  padded_stock: [
    box([-0.2, 0], [-0.045, 0.015], [-0.02, 0.02], 'polymer'),
    box([-0.235, -0.2], [-0.07, 0.025], [-0.024, 0.024], 'black'),
  ],
  folding_stock: [
    box([-0.21, 0], [0.004, 0.014], [-0.006, 0.006], 'steel'),
    box([-0.21, 0], [-0.05, -0.04], [-0.006, 0.006], 'steel'),
    box([-0.22, -0.205], [-0.06, 0.02], [-0.012, 0.012], 'black'),
  ],
  rubber_grip: [box([-0.022, 0.022], [-0.085, 0], [-0.018, 0.018], 'black')],
  laser: [box([-0.035, 0.035], [-0.013, 0.013], [0, 0.022], 'black'), tube([0.034, 0.038], 0.006, 0, 'red')],
  // A finish has no shape of its own: its picture is a swatch.
  finish_gold: [box([-0.04, 0.04], [-0.03, 0.03], [-0.005, 0.005], '#c9a43a')],
  finish_desert: [box([-0.04, 0.04], [-0.03, 0.03], [-0.005, 0.005], '#a8916a')],
};
