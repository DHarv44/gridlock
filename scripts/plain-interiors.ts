// Every plain building on a street has a ground floor you can walk into (world/genericInteriors.ts):
// houses and apartments are homes in the census, offices and workshops are workplaces, the door is open,
// there's floor inside, and the places keep their interior indexes ahead of the plain buildings.
import assert from 'node:assert/strict';
import { RULES } from '../src/shared/packs';
import { PED_RADIUS } from '../src/shared/sim/physics';
import { DIR_VEC } from '../src/shared/world/cityTypes';
import { plainLayout } from '../src/shared/world/buildingUse';
import { World } from '../src/server/game/world';
import { createCensus } from '../src/server/game/census';
import { roomAt } from '../src/server/game/ai/doors';

const t0 = performance.now();
const w = new World(RULES.citySeed);
const ms = performance.now() - t0;
const { city } = w;
const census = createCensus(city, RULES.citySeed);
const homes = new Map(census.addresses.map((a) => [a.lot, a.homes]));

const generic = city.interiors.filter((i) => i.generic);
const firstGeneric = city.interiors.findIndex((i) => i.generic);
assert(firstGeneric > 0 && city.interiors.slice(firstGeneric).every((i) => i.generic), 'places come first, then plain buildings');
assert(generic.length > 1000, `plain interiors: ${generic.length}`);

const inside = new Set(city.interiors.map((i) => i.building));
let streetPlain = 0;
city.buildings.forEach((b, bi) => {
  const lot = city.lots[b.lot];
  if (lot.front < 0 || b.obb || lot.building !== b || !plainLayout(city.seed, lot, b)) return;
  streetPlain++;
  if (!inside.has(bi)) {
    const r = b.rect;
    // Only a building too small for a room is left solid.
    assert(r.x1 - r.x0 < 7.5 || r.y1 - r.y0 < 6.5, `building ${bi} on lot ${lot.id} has no interior`);
  }
});
assert(generic.length / streetPlain > 0.9, `${generic.length} of ${streetPlain} street-facing plain buildings`);

const by: Record<string, number> = {};
for (const i of generic) {
  by[i.layout] = (by[i.layout] ?? 0) + 1;
  const lot = city.lots[i.place.lot];
  // The census agrees with the floor plan.
  const lives = (homes.get(lot.id) ?? 0) > 0;
  assert.equal(lives, i.layout === 'home' || i.layout === 'flats', `lot ${lot.id} (${i.layout}) homes ${homes.get(lot.id)}`);
  // The door is open: the gap in the front wall and a step inside are clear, and you can see in.
  const [fx, fy] = DIR_VEC[lot.front];
  const gap = { x: i.place.x - fx * 0.9, y: i.place.y - fy * 0.9 };
  const step = { x: gap.x - fx * 1.5, y: gap.y - fy * 1.5 };
  assert(!w.statics.resolveCircle({ ...gap }, PED_RADIUS), `door of lot ${lot.id} blocked`);
  assert(!w.statics.resolveCircle({ ...step }, PED_RADIUS), `just inside lot ${lot.id} blocked`);
  // A shut street door hides the room (world/doors.ts); opened, you see in.
  let door = -1;
  w.statics.doors.near(gap.x, gap.y, 1.2, (d) => { if (d.street && d.k === w.city.interiors.indexOf(i)) door = d.id; });
  assert(door >= 0, `lot ${lot.id} has a street door`);
  w.statics.doors.open(door, 1);
  assert(!w.statics.raycast(i.place.x, i.place.y, step.x, step.y, 1.4), `can't see into lot ${lot.id}`);
  w.statics.doors.shut(door);
  assert.equal(roomAt(w, step.x, step.y), i, `lot ${lot.id}: a step in is in its room`);
  assert.equal(roomAt(w, i.place.x, i.place.y), undefined, `lot ${lot.id}: the doorstep is outside`);
  assert(i.props.length > 0 && i.walls.length >= 4, `lot ${lot.id} is furnished`);
}
for (const layout of ['home', 'flats', 'office', 'workshop']) assert(by[layout] > 50, `${layout}: ${by[layout]}`);
assert(ms < 1500, `world built in ${ms.toFixed(0)} ms`);

console.log(`${generic.length} plain interiors (${Object.entries(by).map(([k, n]) => `${n} ${k}`).join(', ')}) in a ${ms.toFixed(0)} ms build; doors open, census agrees passed.`);
