// Bayhaven's horse ranches (VERBS `ranch`, laid out by world/ranch.ts) out on the farmland: a
// farmhouse, the barn, round pens, an arena and paddocks of horses (horses.ts), each paddock one
// `exhibits` entry, kept stocked. The horses are for sale at the barn door; ranch hands and a
// stable hand from town work the yard on their shifts (professions.ts). It can be bought (`owned`):
// boarding and lessons bring in its income, and a cut of each horse sold goes in the till.
// Placed after everything else (`late`), so nothing already in town moves.
import type { ServiceSpec } from '../../shared/packs/types';
import { HORSES } from './horses';

export const RANCHES: ServiceSpec[] = [
  { id: 'ranch', name: 'Silver Spur Ranch', names: ['Silver Spur Ranch', 'Cottonwood Creek Ranch'], verb: 'ranch', zones: ['farmland'], count: 2, sign: '#8a5a2a', signText: 'RANCH', late: true,
    stock: HORSES.map((h) => h.id), staff: [{ profession: 'ranch_hand', count: 2 }, { profession: 'stable_hand', count: 1 }, { profession: 'vet', count: 1 }],
    owned: { price: 150000, income: 600, cut: 0.35 },
    livestock: [
      { kind: 'cattle', young: 'calves', count: 2, price: 2400, feed: 150, hours: 2, stages: 3, value: 5100 },
      { kind: 'sheep', young: 'lambs', count: 3, price: 900, feed: 80, hours: 2, stages: 2, value: 2300 },
      { kind: 'chickens', young: 'chicks', count: 5, price: 200, feed: 30, hours: 1, stages: 2, value: 850 },
    ],
    exhibits: [
      { animal: 'quarter_horse', count: 3, ground: '#6f9548' },
      { animal: 'paint_horse', count: 2, ground: '#749a4b' },
      { animal: 'thoroughbred', count: 2, ground: '#6c9346' },
      { animal: 'mustang', count: 3, ground: '#7a9a4e' },
      { animal: 'arabian', count: 2, ground: '#70984a' },
      { animal: 'clydesdale', count: 2, ground: '#6a9045' },
    ] },
];
