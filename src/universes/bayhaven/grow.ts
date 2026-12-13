import type { ItemSpec } from '../../shared/packs/types';
import { type GrowPack, packId } from '../../shared/grow';

export const GROW: GrowPack = {
  shop: 'corner_store', dry: 180, water: 420, wilt: 720, wage: 60,
  varieties: [
    { name: 'Brickfield Bush', minutes: 480, yield: 4, grade: 1, price: 12 },
    { name: 'Gallows Gold', minutes: 600, yield: 6, grade: 2, price: 30 },
    { name: 'Tidewater Haze', minutes: 720, yield: 4, grade: 3, price: 45 },
  ],
  grades: ['Schwag', 'Mids', 'Good', 'Top Shelf', 'Fire'],
  mixes: [
    { name: 'Original', effect: 'Classic', bonus: 0 },
    { name: 'Neon Fizz', effect: 'Wired', bonus: 8 },
    { name: 'Velvet Moon', effect: 'Couch-lock', bonus: 12 },
    { name: 'Laugh Track', effect: 'Chatty', bonus: 10 },
  ],
};

const fixture = (id: string, name: string, price: number, h: number, cells: [number, number], tag?: string): ItemSpec =>
  ({ id, name, price, sold: ['property:' + GROW.shop], weight: 1, cells, value: Math.floor(price / 5),
    place: { cells, h, model: id, solid: true, tag } });
export const GROW_ITEMS: ItemSpec[] = [
  fixture('fabric_pot', 'Fabric plant pot', 65, 0.34, [1, 1], 'pot'),
  fixture('dry_rack', 'Drying rack', 55, 1.45, [1, 2]),
  fixture('trim_table', 'Trimming table', 75, 0.78, [2, 1]),
  fixture('mix_bench', 'Mixing bench', 95, 0.82, [2, 1]),
  fixture('air_filter', 'Air filter', 140, 0.78, [1, 1]),
  { id: 'grow_panel', name: 'Sunburst panel', price: 135, sold: ['property:corner_store'], weight: 1,
    place: { cells: [1, 1], h: 1.2, model: 'grow_panel', on: 'pot', light: 2 } },
  ...GROW.grades.flatMap((grade, g) => GROW.mixes.flatMap((m, i) => [false, true].map(jar => ({
    id: packId(g, i, jar), name: grade + ' · ' + m.effect + (jar ? ' jar' : ' bag'),
    value: (24 + 8 * g + m.bonus) * (jar ? 3 : 1), weight: jar ? 0.3 : 0.1, contraband: true,
  })))),
];
