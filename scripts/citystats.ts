// Prints generation stats for a seed: `npx tsx scripts/citystats.ts [seed]`
import { SERVICES, ZONES } from '../src/shared/packs';
import { CityMap, generateCity } from '../src/shared/world/city';
import { DIR_VEC, type Dir, SIDEWALK_W } from '../src/shared/world/cityTypes';

const seed = Number(process.argv[2] ?? 1337);
const t0 = performance.now();
const c = generateCity(seed);
const ms = performance.now() - t0;
console.log(`seed ${seed}: ${ms.toFixed(0)} ms`);
console.log(`lines ${c.xs.length}x${c.ys.length}, nodes ${c.nodes.length}, segs ${c.segs.length}, bridges ${c.bridges.length}`);
console.log(`blocks ${c.blocks.length}, lots ${c.lots.length}, buildings ${c.buildings.length}, obstacles ${c.obstacles.length}, trees ${c.trees.length}, parking ${c.parking.length}`);
const zoneCount = new Map<string, number>();
for (const b of c.blocks) zoneCount.set(ZONES[b.zone].id, (zoneCount.get(ZONES[b.zone].id) ?? 0) + 1);
console.log('blocks per zone', Object.fromEntries(zoneCount));
const svc = new Map<string, number>();
for (const s of c.services) svc.set(SERVICES[s.spec].id, (svc.get(SERVICES[s.spec].id) ?? 0) + 1);
console.log('services', Object.fromEntries(svc));
console.log('properties', c.properties.length, c.properties.slice(0, 4).map((p) => p.name));
const maxH = Math.max(...c.buildings.map((b) => b.h));
console.log('tallest', maxH.toFixed(1));
// Every building fronts a street or a back alley (world/frontage.ts, alleys.ts): past its lot's front
// edge (and the pavement, if any) is road. Not a compound's, which face its yard inside the walls,
// nor a hand-made map's, which carry their own door.
const map = new CityMap(c);
const fronts = (b: (typeof c.buildings)[number]) => {
  const l = c.lots[b.lot], r = l.rect;
  if (l.front === -1) return false;
  const [dx, dy] = DIR_VEC[l.front as Dir];
  const x = dx > 0 ? r.x1 : dx < 0 ? r.x0 : (r.x0 + r.x1) / 2, y = dy > 0 ? r.y1 : dy < 0 ? r.y0 : (r.y0 + r.y1) / 2;
  return [1, SIDEWALK_W + 1.5].some((d) => map.onRoad(x + dx * d, y + dy * d));
};
const landlocked = c.authored ? [] : c.buildings.filter((b) => !fronts(b) && ZONES[c.blocks[c.lots[b.lot].block].zone].layout !== 'compound');
const alleys = c.segs.filter((s) => s.alley).length, onAlleys = c.buildings.filter((b) => c.lots[b.lot].alley).length;
console.log(`back alleys ${alleys} segs, ${onAlleys} buildings facing one; buildings with no street or alley front (outside compounds): ${landlocked.length}`);
if (landlocked.length) { console.log('FAIL buildings with no street or alley front'); process.exit(1); }
