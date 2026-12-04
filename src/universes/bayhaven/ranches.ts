// Bayhaven's horse ranches (VERBS `ranch`, laid out by world/ranch.ts) on the edge of town: a
// farmhouse, the barn, round pens, an arena and paddocks of horses (horses.ts), each paddock one
// `exhibits` entry, kept stocked. The horses are for sale at the barn door; ranch hands work the
// yard. Placed after everything else (`late`), so nothing already in town moves.
import type { ServiceSpec } from '../../shared/packs/types';
import { HORSES } from './horses';

export const RANCHES: ServiceSpec[] = [
  { id: 'ranch', name: 'Silver Spur Ranch', verb: 'ranch', zones: ['park'], count: 2, sign: '#8a5a2a', signText: 'RANCH', late: true, outskirts: true,
    stock: HORSES.map((h) => h.id), guards: [{ archetype: 'ranch_hand', count: 3 }],
    exhibits: [
      { animal: 'quarter_horse', count: 3, ground: '#6f9548' },
      { animal: 'paint_horse', count: 2, ground: '#749a4b' },
      { animal: 'thoroughbred', count: 2, ground: '#6c9346' },
      { animal: 'mustang', count: 3, ground: '#7a9a4e' },
      { animal: 'arabian', count: 2, ground: '#70984a' },
      { animal: 'clydesdale', count: 2, ground: '#6a9045' },
    ] },
];
