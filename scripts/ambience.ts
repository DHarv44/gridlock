// Headless checks of the background sound on foot (client audio/ambience.ts): each zone brings its
// own beds, day gives way to night, the shore comes up near open water, a crowd only where people
// are, it's muffled indoors, silent in a vehicle, and never more than the cap all told.
// `npx tsx scripts/ambience.ts` (any universe: `npx tsx scripts/universe.ts redrock ambience`)
import { UNIVERSE, ZONES } from '../src/shared/packs';
import { CityMap, generateCity } from '../src/shared/world/city';
import { Ambience, type Ear } from '../src/client/audio/ambience';
import type { EntityStore } from '../src/client/net/entities';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

const map = new CityMap(generateCity(1337));
const people = new Map<number, { kind: number; x: number; y: number; data: number[] }>();
const store = { all: people } as unknown as EntityStore;
/** A fresh reading (the mixer only re-reads every quarter second). */
const hear = (ear: Ear | null, night = 0) => new Ambience(map).update(1, ear, night, store);
const sum = (m: Map<string, number>) => [...m.values()].reduce((s, g) => s + g, 0);
const fmt = (m: Map<string, number>) => [...m].filter(([, g]) => g > 0).map(([n, g]) => `${n} ${g.toFixed(3)}`).join(', ') || 'silent';

/** On the sidewalk at a corner of the biggest block of a zone (outdoors, not in a walk-in room). */
function inZone(id: string): Ear | null {
  const z = ZONES.findIndex((s) => s.id === id);
  const b = map.city.blocks.filter((k) => k.zone === z).sort((p, q) => area(q.rect) - area(p.rect))[0];
  return b ? { x: b.rect.x0 + 1, y: b.rect.y0 + 1, z: 0, f: 0, onFoot: true } : null;
}
const area = (r: { x0: number; x1: number; y0: number; y1: number }) => (r.x1 - r.x0) * (r.y1 - r.y0);

console.log(`[${UNIVERSE.id}]`);
for (const z of ZONES) {
  const ear = inZone(z.id);
  if (ear) console.log(`  ${z.id.padEnd(12)} day: ${fmt(hear(ear))} | night: ${fmt(hear(ear, 1))}`);
}

const cap = 0.16 * 1.1 + 1e-6;
let worst = 0;
for (const z of ZONES) for (const n of [0, 0.5, 1]) { const e = inZone(z.id); if (e) worst = Math.max(worst, sum(hear(e, n))); }
check(worst <= cap, `never more than the cap all told (loudest ${worst.toFixed(3)}, cap ${cap.toFixed(3)})`);

const somewhere = inZone(ZONES.find((z) => z.ambience)!.id)!;
check(sum(hear({ ...somewhere, onFoot: false })) === 0, 'silent in a vehicle');
check(sum(hear(null)) === 0, 'silent with nobody to hear it');

// Upstairs: the same place, muffled.
const up = sum(hear({ ...somewhere, f: 1 })), out = sum(hear(somewhere));
check(up > 0 && up < out * 0.5, `muffled upstairs (${up.toFixed(3)} against ${out.toFixed(3)} outdoors)`);

// A crowd: only with people round you.
const crowdBed = UNIVERSE.ambience?.crowd?.sound;
if (crowdBed) {
  check(!(hear(somewhere).get(crowdBed) ?? 0), 'no crowd with nobody about');
  for (let i = 0; i < 14; i++) people.set(i, { kind: 0, x: somewhere.x + (i % 5) * 2, y: somewhere.y + Math.floor(i / 5) * 2, data: [0, 0, 0, 0, 0, 0, 0] });
  check((hear(somewhere).get(crowdBed) ?? 0) > 0, 'a crowd murmurs with fourteen people round you');
  people.clear();
}

// Water: the shore near the sea's edge (or a river), not inland.
const waterBed = UNIVERSE.ambience?.water?.sound;
if (waterBed) {
  // Dry ground with water 8 m off, found on a 10 m sweep; and the middle of the map.
  const xs = map.city.xs, ys = map.city.ys;
  let edge: Ear | null = null;
  for (let x = xs[0].pos; x < xs[xs.length - 1].pos && !edge; x += 10) {
    for (let y = ys[0].pos; y < ys[ys.length - 1].pos && !edge; y += 10) {
      if (!map.isWater(x, y) && map.isWater(x + 8, y)) edge = { x, y, z: 0, f: 0, onFoot: true };
    }
  }
  const g = edge ? hear(edge).get(waterBed) ?? 0 : 0;
  check(g > 0.05, `by the water you hear it (${g.toFixed(3)})`);
  const mid = { x: (xs[0].pos + xs[xs.length - 1].pos) / 2, y: (ys[0].pos + ys[ys.length - 1].pos) / 2, z: 0, f: 0, onFoot: true };
  let dry = true;
  for (let d = 0; d <= 80 && dry; d += 8) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (map.isWater(mid.x + dx * d, mid.y + dy * d)) dry = false;
  if (dry) check(!(hear(mid).get(waterBed) ?? 0), 'inland you don\'t');
}

if (failed) { console.log(`${failed} failed`); process.exit(1); }
console.log('all ok');
