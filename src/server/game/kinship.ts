// Who's related to whom (census.ts families): within a household from each member's place in it,
// and across households from a grown child's home (Household.from) back to their parents'.
import type { Census, Resident } from './census';

type G = 'male' | 'female' | undefined;
const word = (g: G, male: string, female: string, any: string) => (g === 'male' ? male : g === 'female' ? female : any);

/** What `other` is to `me` ("wife", "son", "roommate"), or undefined if they're no relation. */
export function relation(census: Census, me: Resident, other: Resident): string | undefined {
  const g = other.identity?.gender;
  if (me.household === other.household) {
    const a = me.role ?? 'head', b = other.role ?? 'head';
    const spouse = (a === 'head' && b === 'partner') || (a === 'partner' && b === 'head');
    if (spouse) return other.identity?.gender === me.identity?.gender ? 'partner' : word(g, 'husband', 'wife', 'partner');
    if (b === 'roommate' || a === 'roommate') return 'roommate';
    if (b === 'child') return a === 'child' ? word(g, 'brother', 'sister', 'sibling') : a === 'parent' ? word(g, 'grandson', 'granddaughter', 'grandchild') : word(g, 'son', 'daughter', 'child');
    if (a === 'child') return b === 'parent' ? word(g, 'grandfather', 'grandmother', 'grandparent') : word(g, 'father', 'mother', 'parent');
    if (b === 'parent') return a === 'partner' ? word(g, 'father-in-law', 'mother-in-law', 'parent-in-law') : word(g, 'father', 'mother', 'parent');
    if (a === 'parent') return b === 'partner' ? word(g, 'son-in-law', 'daughter-in-law', 'child-in-law') : word(g, 'son', 'daughter', 'child');
    return undefined;
  }
  // Across homes: a grown child who moved out, and their brothers and sisters.
  const mine = census.households[me.household - 1], theirs = census.households[other.household - 1];
  const adult = (r: Resident) => r.role === 'head' || r.role === 'partner';
  const grownChild = (r: Resident) => r.role === 'head';
  if (theirs.from === me.household && adult(me) && grownChild(other)) return word(g, 'son', 'daughter', 'child');
  if (mine.from === other.household && grownChild(me) && adult(other)) return word(g, 'father', 'mother', 'parent');
  const siblings = (grownChild(me) && grownChild(other) && mine.from && mine.from === theirs.from) ||
    (grownChild(other) && theirs.from === me.household && me.role === 'child') || (grownChild(me) && mine.from === other.household && other.role === 'child');
  if (siblings) return word(g, 'brother', 'sister', 'sibling');
  return undefined;
}

// Local to one synchronous census pass. No stale index after a household move.
export function kinIndex(census: Census) {
  const children = new Map<number, number[]>(), residents = new Map<number, Resident[]>();
  for (const h of census.households) if (h.from) {
    const list = children.get(h.from) ?? [];
    list.push(h.id);
    children.set(h.from, list);
  }
  const order = new Map<Resident, number>();
  for (const r of census.residents) {
    const list = residents.get(r.household) ?? [];
    list.push(r);
    residents.set(r.household, list);
    order.set(r, order.size);
  }
  return { children, residents, order };
}

/** Everyone `me` is related to, in and out of their home, with what they are to them. */
export function relatives(census: Census, me: Resident, index?: ReturnType<typeof kinIndex>): { r: Resident; as: string }[] {
  const homes = new Set([me.household]);
  const mine = census.households[me.household - 1];
  if (mine.from) homes.add(mine.from);
  if (index) {
    for (const parent of [me.household, mine.from]) if (parent)
      for (const id of index.children.get(parent) ?? []) homes.add(id);
  } else for (const h of census.households) if (h.from && (h.from === me.household || h.from === mine.from)) homes.add(h.id);
  const out: { r: Resident; as: string }[] = [];
  const candidates = index ? [...homes].flatMap(h => index.residents.get(h) ?? [])
    .sort((a, b) => index.order.get(a)! - index.order.get(b)!) : census.residents;
  for (const r of candidates) {
    if (r === me || !homes.has(r.household)) continue;
    const as = relation(census, me, r);
    if (as) out.push({ r, as });
  }
  return out;
}
