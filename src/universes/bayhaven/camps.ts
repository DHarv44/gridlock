// Bayhaven's homeless camps: in the alley under the L, in some of its stretches between cross
// streets (ZoneSpec.camps: more of them in the rough parts of town). Their people are census
// residents of no fixed address (professions.ts 'homeless').
import type { CampSpec } from '../../shared/packs/types';

export const CAMPS: CampSpec[] = [
  { name: 'Camp under the L', length: [22, 34], people: [5, 11], age: [24, 63], men: 0.75, stay: 0.3, back: [19, 23], out: [7, 10] },
];
