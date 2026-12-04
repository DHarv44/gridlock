import { RULES } from '../src/shared/packs';
import { generateCity } from '../src/shared/world/city';
import { createCensus } from '../src/server/game/census';
import { professionOf } from '../src/server/game/professions';
const c = generateCity(RULES.citySeed), census = createCensus(c, RULES.citySeed);
const by = new Map<number, typeof census.residents>();
for (const r of census.residents) if (!r.deceased) { const l = by.get(r.household) ?? []; l.push(r); by.set(r.household, l); }
let none = 0, kids = 0, total = 0;
const lives = new Map<string, number>();
for (const r of census.residents) { const k = r.job ? 'job' : professionOf(r)?.life ?? '?'; lives.set(k, (lives.get(k) ?? 0) + 1); }
for (const [h, m] of by) {
  if (c.lots[census.households[h - 1].lot].use === 'camp') continue;
  total++;
  if (!m.some(r => r.job || r.side || professionOf(r)?.life === 'retired')) { none++; if (m.some(r => (r.age ?? 30) < 18)) kids++; }
}
console.log('households', total, 'no earner', none, 'with kids', kids, Object.fromEntries(lives));
