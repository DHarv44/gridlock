// Checks and reproducible balance report: --markdown for review, --json for tooling.
import assert from 'node:assert/strict';
import { WEAPONS, ITEMS, weaponIndex } from '../src/shared/packs';
import { gunStats } from '../src/shared/weaponParts';
import { REGION, REGION_DAMAGE } from '../src/shared/sim/hitRegions';
import { impactDamage, rangeDamageScale } from '../src/shared/sim/weaponDamage';
import { perfect, sample, regionNames } from './combat/balance';
const ids = ['pistol', 'rifle', 'shotgun'];
const data = ids.map(id => {
  const s = gunStats(weaponIndex(id)), b = s.ballistics!;
  assert.ok(b.fullDamage > 0 && b.fullDamage < s.range); assert.ok(b.minimum > 0 && b.minimum <= 1);
  assert.equal(rangeDamageScale(s, b.fullDamage), 1); assert.ok(Math.abs(rangeDamageScale(s, s.range) - b.minimum) < 1e-9);
  let last = Infinity;
  for (let d = 0; d <= s.range; d += .25) { const n = impactDamage(s, REGION.body, d); assert.ok(n <= last + 1e-9 && n >= 0); last = n; }
  for (const d of [-1, NaN, Infinity, s.range + 1]) assert.equal(impactDamage(s, REGION.head, d), 0);
  assert.equal(impactDamage(s, REGION.head, 1), s.damage * b.head);
  assert.equal(impactDamage(s, REGION.extremity, 1), s.damage * b.limb);
  const distances = [...new Set([5, b.fullDamage, s.range])];
  const ideal = distances.flatMap(distance => [0, 100].flatMap(armor => regionNames.map(([region, n]) => ({ distance, armor, region, ...perfect(s, distance, n, armor) }))));
  const measured = [5, 10, 20, 35, 50].filter(d => d < s.range).map(d => sample(s, d));
  assert.deepEqual(sample(s, 5, 100), sample(s, 5, 100), 'seeded results must reproduce exactly');
  for (const m of measured) { assert.ok(m.hitPercent >= 0 && m.hitPercent <= 100); assert.ok(m.meanDamage >= 0 && m.meanDamage <= s.damage * (s.pellets ?? 1) * b.head); }
  return { id, name: s.name, baseDamage: s.damage, pellets: s.pellets ?? 1, rate: s.rate, range: s.range, handling: s.handling, ballistics: b, ideal, measured };
});
// Unmodified weapons retain their prior neutral damage profile; parts extend both falloff endpoints.
const legacy = WEAPONS.find(s => s.kind === 'hitscan' && !s.ballistics)!;
for (const region of [REGION.head, REGION.body, REGION.extremity]) assert.equal(impactDamage(legacy, region, legacy.range), legacy.damage * REGION_DAMAGE[region]);
const part = ITEMS.findIndex(i => i.part?.mods.range && i.part.mods.range !== 1); assert.ok(part >= 0);
const base = gunStats(weaponIndex('rifle')), fitted = gunStats(weaponIndex('rifle'), [part]), scale = ITEMS[part].part!.mods.range!;
assert.equal(fitted.range, base.range * scale); assert.equal(fitted.ballistics!.fullDamage, base.ballistics!.fullDamage * scale);
assert.equal(perfect(base, 5, REGION.body, 100).shots, 8);
const extended = perfect({ ...base, clip: 2 }, 5, REGION.body, 100); assert.equal(extended.reloads, 3); assert.ok(extended.time > 6);
if (process.argv.includes('--json')) console.log(JSON.stringify(data, null, 2));
else if (process.argv.includes('--markdown')) {
  console.log('# Combat Pass 3: reproducible weapon measurements\n');
  console.log('Generated with `node --import tsx scripts/weapon-balance.ts --markdown`. Bayhaven, base guns, seed 20261208. No attachments, latency, moving targets, aim assist or cover. Values are provisional design inputs, not playtest approval.\n');
  console.log('## Perfect-contact lower bounds\n');
  console.log('100 health, either 0 or 100 armor. Existing armor absorbs all bullet damage before health, including headshots. Every pellet lands on the selected region; this is optimistic, especially for shotguns. Times start at the first shot (a one-shot elimination is 0 seconds), use the existing 30 Hz cooldown and complete reload duration, and exclude equip time. Semiautomatics assume deliberate presses at the earliest valid tick.\n');
  console.log('| Weapon | Range (m) | Armor | Region | Damage/discharge | Shots | Earliest time (s) |\n|---|---:|---:|---|---:|---:|---:|');
  for (const d of data) for (const r of d.ideal) console.log(`| ${d.name} | ${r.distance} | ${r.armor} | ${r.region} | ${r.damage.toFixed(2)} | ${r.shots} | ${r.time.toFixed(2)} |`);
  console.log('\n## Seeded physical first-shot samples\n');
  console.log('1,000 independent cold, aimed, stationary discharges per row through the actual bullet generator and standing hit proxies. The shot starts at 1.2 m, with horizontal center-mass aim. Real region contact and falloff are applied; misses count as zero. Mean damage is raw damage before armor and overkill clamping. These are not sustained-fire time-to-kill measurements.\n');
  console.log('| Weapon | Range (m) | Any hit (%) | Mean pellet/bullet contacts | Mean damage | One-shot 100 HP (%) |\n|---|---:|---:|---:|---:|---:|');
  for (const d of data) for (const m of d.measured) console.log(`| ${d.name} | ${m.distance} | ${m.hitPercent.toFixed(1)} | ${m.meanContacts.toFixed(2)} | ${m.meanDamage.toFixed(2)} | ${m.oneShotPercent.toFixed(1)} |`);
  console.log('\nThe lab shows observed damaging discharges per target, first-hit-to-outcome time, actual health/armor removed and input-to-server-firing-confirmation delay. Those counters are not total shots-to-kill (misses are not attributed to a target) and the delay is not pure network RTT. Use them alongside human playtests, not as an automatic balance score.');
} else {
  for (const d of data) console.log(`PASS ${d.id}: region/falloff/finite inputs and deterministic physical samples; 5m mean ${d.measured[0].meanDamage.toFixed(2)} damage`);
  console.log('PASS legacy tuning, attachment falloff scaling and armor/reload lower bounds');
}
