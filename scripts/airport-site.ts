// Headless checks of the airport's site (world/airportSite.ts, airportLots.ts): Bayhaven's airport
// takes its corner of the map as one block running to the sea wall, no street crosses it and the coast
// road stops short of it without leaving a dead end; the runway, taxiways and apron are dry, clear
// ground inside it, the runway's numbers suit its ends, the buildings stand off the paving, the stands
// are on the apron, and nothing else (a shop, a home, a tree) takes an airport lot.
// `npx tsx scripts/airport-site.ts [seed]`
import { PROPERTIES, RULES } from '../src/shared/packs';
import { CityMap, generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';
import { LAND0, LAND_Y1 } from '../src/shared/world/cityTypes';
import type { Rect } from '../src/shared/math';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const inside = (a: Rect, b: Rect) => a.x0 >= b.x0 - 0.01 && a.x1 <= b.x1 + 0.01 && a.y0 >= b.y0 - 0.01 && a.y1 <= b.y1 + 0.01;
const size = (r: Rect) => `${Math.round(r.x1 - r.x0)}x${Math.round(r.y1 - r.y0)}`;

const seed = Number(process.argv[2] ?? RULES.citySeed);
const city = generateCity(seed);
const map = new CityMap(city);
const statics = new StaticWorld(city);
const aps = city.airports ?? [];
check(aps.length === 1, `one airport (${aps.map((a) => `${a.name}, site ${size(a.site)} at ${Math.round(a.site.x0)},${Math.round(a.site.y0)}`).join('; ')})`);
for (const a of aps) {
  const s = a.site, paving = [a.runway, ...a.taxiways, a.apron];
  check(s.x0 === LAND0 && s.y1 === LAND_Y1, 'in the south-west corner, out to the sea wall on both sea sides');
  check(paving.every((r) => inside(r, s)), `runway ${size(a.runway)}, ${a.taxiways.length} taxiways and apron ${size(a.apron)} inside the site`);
  // No street over the site; the coast road ends at its corners on a turn, not a dead end.
  const roads = city.segs.filter((g) => overlap({ x0: Math.min(g.x0, g.x1) - 1, x1: Math.max(g.x0, g.x1) + 1, y0: Math.min(g.y0, g.y1) - 1, y1: Math.max(g.y0, g.y1) + 1 }, { x0: s.x0 + 2, x1: s.x1 - 2, y0: s.y0 + 2, y1: s.y1 - 2 }));
  check(roads.length === 0, `no street crosses it (${roads.length})`);
  // (Main has one dead end of its own by the railway's corridor, far from here.)
  const ends = city.nodes.filter((n) => n.segs.length === 1 && n.x < s.x1 + 60 && n.y > s.y0 - 60);
  check(ends.length === 0, `no dead-end streets round it (${ends.map((n) => `${Math.round(n.x)},${Math.round(n.y)}`).join(' ')})`);
  // The paving is dry, open ground: not water, not a road, nothing solid on it.
  const pts: { x: number; y: number }[] = [];
  for (const r of paving) for (let k = 0; k <= 8; k++) for (const v of [0.25, 0.5, 0.75]) pts.push({ x: r.x0 + (r.x1 - r.x0) * (k / 8), y: r.y0 + (r.y1 - r.y0) * v });
  check(pts.every((p) => !map.isWater(p.x, p.y)), 'the runway, taxiways and apron are dry');
  check(pts.every((p) => map.blockAt(p.x, p.y)?.id === a.block), 'and all in the airport\'s block');
  const blocked = pts.filter((p) => statics.floorAt(p.x, p.y) > 0 || city.obstacles.some((o) => p.x >= o.rect.x0 && p.x <= o.rect.x1 && p.y >= o.rect.y0 && p.y <= o.rect.y1));
  check(blocked.length === 0, `nothing standing on them (${blocked.length})`);
  // The numbers: landing northwards over the sea end is 36, southwards over the far end 18.
  check(a.ends.map((e) => e.num).join('/') === '36/18', `runway ${a.ends.map((e) => e.num).join('/')}`);
  const lots = city.lots.filter((l) => l.airport);
  const buildings = lots.filter((l) => l.building).map((l) => l.building!);
  check(buildings.every((b) => !paving.some((r) => overlap(b.rect, r))), `${buildings.length} buildings, all off the paving`);
  const term = city.lots[a.terminal], tower = city.lots[a.tower];
  check(!!term.building && term.name === a.name && term.front >= 0, `the terminal (${term.building && size(term.building.rect)}, ${term.building?.h.toFixed(0)} m), named and facing the landside`);
  check(tower.building?.kind === 'tower', `the tower, ${tower.building?.h} m`);
  check(lots.filter((l) => l.airport === 'hangar').length > 0 && lots.filter((l) => l.airport === 'cargo').length > 0, 'hangars and cargo sheds');
  check(a.stands.length > 0 && a.stands.every((p) => p.x >= a.apron.x0 && p.x <= a.apron.x1 && p.y >= a.apron.y0 && p.y <= a.apron.y1), `${a.stands.length} stands, on the apron`);
  check(lots.some((l) => l.airport === 'landside' && l.use === 'parking') && lots.some((l) => l.airport === 'landside' && l.use === 'plaza'), 'a forecourt and parking lots');
  check(city.obstacles.some((o) => o.kind === 'fence' && overlap(o.rect, s)), 'the airside fence');
  // (But the airport's own: its bar takes the terminal.)
  check(lots.every((l) => l.service === undefined && (l.property === undefined || !!PROPERTIES[l.property].airport) && l.studio === undefined), 'no shop, service or studio on its lots but its own');
  check(!city.trees.some((t) => t.x > s.x0 && t.x < s.x1 && t.y > s.y0 && t.y < s.y1), 'no trees on it');
  check(city.lots.filter((l) => l.block === a.block).every((l) => l.airport), 'every lot in its block is the airport\'s');
}
console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
