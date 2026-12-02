// Inspect the current universe's citywide population and check its address and shift assignments.
import assert from 'node:assert/strict';
import { createCensus, scheduledLot } from '../src/server/game/census';
import { RULES } from '../src/shared/packs';
import { World } from '../src/server/game/world';
import { Population } from '../src/server/game/systems/population';

const seed = Number(process.argv[2] ?? RULES.citySeed);
const world = new World(seed), city = world.city;
const census = createCensus(city, seed);
new Population(world, census, true);
const sites = new Map(census.addresses.map(a => [a.lot, a]));
assert(city.buildings.every(b => sites.has(b.lot)));
assert.ok(census.residents.length > 0);
assert.equal(new Set(census.residents.map(r => r.id)).size, census.residents.length);
const used = new Map<number, number>();
for (const resident of census.residents) {
  const home = census.households[resident.household - 1];
  assert.ok(home.unit > 0 && home.unit <= sites.get(home.lot)!.homes);
  const job = resident.job;
  if (!job) continue;
  used.set(job.lot, (used.get(job.lot) ?? 0) + 1);
  assert.equal(scheduledLot(census, resident, (job.start + job.duration - 1) % 1440), job.lot);
  // After work: home, or off to their second job (never there before the first is done).
  const side = resident.side;
  const after = scheduledLot(census, resident, (job.start + job.duration) % 1440);
  assert.ok(after === home.lot || (side && after === side.lot), 'home or the second job after work');
  if (side) {
    used.set(side.lot, (used.get(side.lot) ?? 0) + 1);
    assert.equal(scheduledLot(census, resident, (side.start + side.duration - 1) % 1440), side.lot);
    assert.equal(scheduledLot(census, resident, (job.start + 1) % 1440), job.lot, 'at the first job in its shift');
  }
}
for (const [lot, staff] of used) assert.ok(staff <= sites.get(lot)!.jobs);
// Families: every household has a head; children live with a parent; nobody under 18 works.
for (const h of census.households) {
  const members = census.residents.filter(r => r.household === h.id);
  assert.equal(members.filter(r => r.role === 'head').length, 1, 'one head per household');
  if (members.some(r => r.role === 'child')) assert.ok(members.some(r => (r.role === 'head' || r.role === 'partner') && r.age! >= 18));
}
assert.ok(census.residents.every(r => !r.job || r.age! >= 18), 'children don\'t work');
const professions = new Map<string, number>();
for (const r of census.residents) professions.set(r.profession ?? '-', (professions.get(r.profession ?? '-') ?? 0) + 1);
console.log({ children: census.residents.filter(r => r.age! < 18).length, retired: census.residents.filter(r => r.profession === 'retired').length,
  movedOut: census.households.filter(h => h.from).length, means: [0, 1, 2, 3].map(m => census.households.filter(h => h.means === m).length),
  professions: [...professions].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([p, n]) => p + ' ' + n).join(', ') });
console.log({ seed, addresses: sites.size, households: census.households.length, residents: census.residents.length,
  employed: census.residents.filter(r => r.job).length, serviceEmployees: census.residents.filter(r => r.job?.role === 'service').length,
  servicePositionsPerShift: world.services!.posts.size });
