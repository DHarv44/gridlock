// Who lives in a home (census.ts): a family as a household, made up the way households are in a
// city. A house is mostly families; an apartment as often a single person, a couple or roommates. Ages and
// each member's place in the family come with it; names come later (familyNames.ts).
import { Rng } from '../../shared/rng';
import type { Gender } from '../../shared/packs/characters';
import type { Resident } from './census';

/** Working age: a job from 18, retired from 65. */
export const ADULT = 18, RETIRE = 65;

type Member = Pick<Resident, 'age' | 'role'> & { gender: Gender };

const other = (g: Gender): Gender => (g === 'male' ? 'female' : 'male');

/** The members of one household, by what the building is. */
export function family(rng: Rng, house: boolean): Member[] {
  const roll = rng.next();
  const shape = house
    ? roll < 0.45 ? 'kids' : roll < 0.68 ? 'couple' : roll < 0.83 ? 'elders' : roll < 0.93 ? 'single' : 'extended'
    : roll < 0.34 ? 'single' : roll < 0.58 ? 'couple' : roll < 0.75 ? 'kids' : roll < 0.87 ? 'flatmates' : roll < 0.95 ? 'elders' : 'parent';
  const g = rng.chance(0.5) ? 'male' : 'female';
  const adult = (lo: number, hi: number) => rng.int(lo, hi);
  const partnerOf = (head: Member): Member => ({ role: 'partner', age: Math.max(ADULT, head.age! + rng.int(-6, 6)),
    gender: rng.chance(0.07) ? head.gender : other(head.gender) });
  const kids = (parent: Member, n: number): Member[] => Array.from({ length: n }, () => ({ role: 'child',
    age: Math.max(0, Math.min(17, parent.age! - rng.int(20, 40))), gender: rng.chance(0.5) ? 'male' : 'female' }));
  switch (shape) {
    case 'single': return [{ role: 'head', age: adult(19, 64), gender: g }];
    case 'couple': { const head: Member = { role: 'head', age: adult(21, 64), gender: g }; return [head, partnerOf(head)]; }
    case 'elders': {
      const head: Member = { role: 'head', age: adult(RETIRE, 89), gender: g };
      return rng.chance(0.55) ? [head, { ...partnerOf(head), age: Math.max(RETIRE - 3, head.age! + rng.int(-5, 5)) }] : [head];
    }
    case 'flatmates': return Array.from({ length: rng.int(2, 3) }, (_, i) => ({ role: i ? 'roommate' : 'head', age: adult(19, 34), gender: rng.chance(0.5) ? 'male' : 'female' }) as Member);
    case 'parent': { const head: Member = { role: 'head', age: adult(24, 50), gender: g }; return [head, ...kids(head, rng.int(1, 2))]; }
    case 'extended': {
      const head: Member = { role: 'head', age: adult(30, 52), gender: g };
      return [head, partnerOf(head), ...kids(head, rng.int(1, 3)), { role: 'parent', age: Math.min(95, head.age! + rng.int(22, 34)), gender: rng.chance(0.6) ? 'female' : 'male' }];
    }
    default: { const head: Member = { role: 'head', age: adult(25, 52), gender: g }; return [head, partnerOf(head), ...kids(head, rng.int(1, 3))]; }
  }
}

/** Grown children who've left home: a young single or couple household is linked (Household.from)
 *  to an older household elsewhere whose head could be their parent. Their family name follows. */
export function linkGrownChildren(rng: Rng, households: { id: number; from?: number }[], heads: Map<number, Resident>): void {
  const elders = households.filter(h => (heads.get(h.id)?.age ?? 0) >= 46);
  if (!elders.length) return;
  for (const h of households) {
    const head = heads.get(h.id);
    if (!head || head.age! > 40 || !rng.chance(0.35)) continue;
    // Their parents' household was made before theirs, so it's named first (familyNames.ts).
    for (let tries = 0; tries < 6; tries++) {
      const parent = rng.pick(elders);
      const age = heads.get(parent.id)!.age!;
      if (parent.id < h.id && age - head.age! >= 20 && age - head.age! <= 40) { h.from = parent.id; break; }
    }
  }
}
