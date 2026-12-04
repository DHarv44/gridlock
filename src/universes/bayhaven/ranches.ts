// Bayhaven's horse ranches (VERBS `ranch`, laid out by world/ranch.ts) on the edge of town: a
// farmhouse, the barn, round pens, an arena and paddocks of horses (horses.ts), each paddock one
// `exhibits` entry, kept stocked. The horses are for sale at the barn door; ranch hands and a
// stable hand from town work the yard on their shifts (professions.ts). It can be bought (`owned`):
// boarding and lessons bring in its income, and a cut of each horse sold goes in the till.
// Placed after everything else (`late`), so nothing already in town moves.
import type { ServiceSpec } from '../../shared/packs/types';
import { HORSES } from './horses';

export const RANCHES: ServiceSpec[] = [
  { id: 'ranch', name: 'Silver Spur Ranch', names: ['Silver Spur Ranch', 'Cottonwood Creek Ranch'], verb: 'ranch', zones: ['park'], count: 2, sign: '#8a5a2a', signText: 'RANCH', late: true, outskirts: true,
    stock: HORSES.map((h) => h.id), staff: [{ profession: 'ranch_hand', count: 2 }, { profession: 'stable_hand', count: 1 }, { profession: 'vet', count: 1 }],
    owned: { price: 150000, income: 600, cut: 0.35 },
    exhibits: [
      { animal: 'quarter_horse', count: 3, ground: '#6f9548' },
      { animal: 'paint_horse', count: 2, ground: '#749a4b' },
      { animal: 'thoroughbred', count: 2, ground: '#6c9346' },
      { animal: 'mustang', count: 3, ground: '#7a9a4e' },
      { animal: 'arabian', count: 2, ground: '#70984a' },
      { animal: 'clydesdale', count: 2, ground: '#6a9045' },
    ] },
];
