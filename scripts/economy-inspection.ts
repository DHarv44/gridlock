// Inspect only one of two equally aged cities. Compare individual workers, including tomorrow.
import assert from 'node:assert/strict';
import { inspectBuilding } from '../src/server/game/inspection';
import { advance, agedCity } from './tests/economy-city';

function run(seed: number, inspect: boolean) {
  const { room, player } = agedCity(seed, 30, 'Audit');
  const { world, census } = room;
  const firm = census.firms!.find(f => world.city.lots[f.lot].building);
  assert(firm);
  const { x0, y0 } = world.city.lots[firm.lot].rect;
  const observer = world.peds.get(player.pid)!;
  observer.body.x = x0; observer.body.y = y0;
  const jobs = () => census.residents.filter(r => !r.deceased).map(r => [r.id, r.job?.lot, r.job?.firm]);
  const before = jobs();
  assert(before.some(row => row[2] !== undefined));
  if (inspect) {
    assert(inspectBuilding(world, census, firm.lot, observer, () => undefined));
    assert.deepEqual(jobs(), before, 'inspection changed an employer or workplace');
  }
  advance(room, 1);
  return { before, tomorrow: jobs() };
}

for (const seed of [1337, 1338]) {
  const control = run(seed, false);
  const inspected = run(seed, true);
  assert.deepEqual(inspected.before, control.before, 'matched cities must start with identical jobs');
  assert.deepEqual(inspected.tomorrow, control.tomorrow, 'inspection changed jobs the next day');
  console.log('Seed', seed, 'inspection left jobs unchanged through day 31');
}
