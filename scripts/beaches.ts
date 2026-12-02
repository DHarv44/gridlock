// Headless checks of the beaches (world/beaches.ts): Bayhaven gets its sand off the quay, off
// beach-country zones, clear of moorings and the river; the sand is dry land and the sea past it is
// water; the quay's rail opens onto it so you can walk down, and stays shut elsewhere.
// `npx tsx scripts/beaches.ts [seed]`
import { WORLD } from '../src/shared/world/worldSpec';
import { ZONES } from '../src/shared/packs';
import { CityMap, generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';
import { dockRect, moorings } from '../src/shared/world/moorings';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const overlap = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

const seed = Number(process.argv[2] ?? 1337);
const city = generateCity(seed);
const map = new CityMap(city);
const statics = new StaticWorld(city);
const beaches = city.beaches ?? [];
console.log(`seed ${seed}: ${beaches.length} beaches`);
for (const b of beaches) {
  const r = b.rect, mx = (r.x0 + r.x1) / 2, my = (r.y0 + r.y1) / 2;
  console.log(`  ${b.shore} ${Math.round(Math.max(r.x1 - r.x0, r.y1 - r.y0))} m long, ${Math.round(Math.min(r.x1 - r.x0, r.y1 - r.y0))} m deep at (${Math.round(mx)}, ${Math.round(my)})`);
}
check(beaches.length === WORLD.beaches?.count, `as many as the world asks for (${WORLD.beaches?.count})`);
const docks = moorings(city).map(dockRect);
check(beaches.every((b) => !docks.some((d) => overlap(b.rect, d))), 'clear of every mooring');
check(beaches.every((b, i) => beaches.every((o, j) => i === j || !overlap(b.rect, o.rect))), 'no two overlap');

for (const b of beaches) {
  const r = b.rect, mx = (r.x0 + r.x1) / 2, my = (r.y0 + r.y1) / 2;
  // Out from the quay: n is towards y = 0.
  const out = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[b.shore];
  const depth = Math.min(r.x1 - r.x0, r.y1 - r.y0);
  const quay = { x: b.shore === 'w' ? r.x1 : b.shore === 'e' ? r.x0 : mx, y: b.shore === 'n' ? r.y1 : b.shore === 's' ? r.y0 : my };
  check(!map.isWater(mx, my), `${b.shore} beach: the sand is dry land`);
  check(map.isWater(quay.x + out[0] * (depth + 3), quay.y + out[1] * (depth + 3)), `${b.shore} beach: the sea past it is water`);
  // Walk from the promenade, over the quay line, down onto the sand: nothing in the way.
  let blocked = false;
  for (let s = -2; s <= 4; s += 0.25) if (statics.resolveCircle({ x: quay.x + out[0] * s, y: quay.y + out[1] * s }, 0.35)) blocked = true;
  check(!blocked, `${b.shore} beach: you can walk down onto it from the quay`);
  // Past the end of the sand the rail still runs.
  const along = b.shore === 'n' || b.shore === 's' ? [1, 0] : [0, 1];
  const len = Math.max(r.x1 - r.x0, r.y1 - r.y0);
  let railed = false;
  for (let s = -0.5; s <= 0.5; s += 0.05) if (statics.resolveCircle({ x: quay.x + along[0] * (len / 2 + 6) + out[0] * s, y: quay.y + along[1] * (len / 2 + 6) + out[1] * s }, 0.2)) railed = true;
  check(railed, `${b.shore} beach: the quay rail runs on past its end`);
  const z = b.shore === 'n' || b.shore === 's' ? map.zoneAt(mx, b.shore === 'n' ? r.y1 + 60 : r.y0 - 60) : map.zoneAt(b.shore === 'w' ? r.x1 + 60 : r.x0 - 60, my);
  console.log(`       behind it: ${ZONES[z]?.id}`);
}

if (failed) { console.log(`${failed} failed`); process.exit(1); }
console.log('all ok');
