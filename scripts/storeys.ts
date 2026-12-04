// Survey of buildings' stories: for every building, how tall it is, what's inside, and how many of
// its stories you can walk. `npx tsx scripts/storeys.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/storeys';
const { Room } = await import('../src/server/room');
const { storeysOf } = await import('../src/shared/world/plates');
const { massesFor } = await import('../src/shared/world/massing');

const t0 = performance.now();
const room = new Room('STOR', 606);
console.log(`room built in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
room.stop();
const city = room.world.city;
const byB = new Map(city.interiors.map((i) => [i.building, i]));
type Row = { n: number; storeys: number; walk: number; roof: number };
const rows = new Map<string, Row>();
const short: string[] = [];
city.buildings.forEach((b, bi) => {
  const i = byB.get(bi);
  const storeys = Math.min(9, storeysOf(b, massesFor(b, city.seed, bi)));
  if (i && 1 + i.floors.length < storeys) short.push(`${i.generic ? '' : 'place:'}${i.layout}`);
  const key = `${b.kind.padEnd(10)} ${i ? (i.generic ? 'plain:' : 'place:') + i.layout : b.obb ? '(rotated, none)' : '(none)'}`;
  const r = rows.get(key) ?? { n: 0, storeys: 0, walk: 0, roof: 0 };
  r.n++; r.storeys += storeys; r.walk += i ? 1 + i.floors.length : 0;
  if (i && (i.stairs || i.floors.length)) r.roof++;
  rows.set(key, r);
});
let S = 0, Wk = 0;
console.log('kind       interior                 buildings  stories  walkable  with stairs');
for (const [k, r] of [...rows].sort((a, b) => b[1].storeys - a[1].storeys)) {
  S += r.storeys; Wk += r.walk;
  console.log(`${k.padEnd(36)} ${String(r.n).padStart(6)} ${String(r.storeys).padStart(8)} ${String(r.walk).padStart(9)} ${String(r.roof).padStart(11)}`);
}
console.log(`all: ${city.buildings.length} buildings, ${S} stories, ${Wk} walkable (${(100 * Wk / S).toFixed(1)}%)`);
const sc = new Map<string, number>(); for (const s of short) sc.set(s, (sc.get(s) ?? 0) + 1);
console.log('walk-in buildings short of stories:', [...sc].map(([k, n]) => `${k}: ${n}`).join('; '));
// Why a building has no ground floor to walk into.
const why = new Map<string, number>();
city.buildings.forEach((b, bi) => {
  if (byB.has(bi)) return;
  const lot = city.lots[b.lot];
  const w = b.rect.x1 - b.rect.x0, d = b.rect.y1 - b.rect.y0;
  const r = !lot ? 'no lot' : lot.front < 0 ? 'no street front' : lot.building !== b ? 'second building on its lot' : b.obb ? 'turned' : lot.service !== undefined || lot.property !== undefined ? 'its place has no layout / too small' : Math.min(w, d) < 5 ? 'too small' : 'other';
  why.set(`${b.kind} ${r}`, (why.get(`${b.kind} ${r}`) ?? 0) + 1);
});
console.log('no interior:', [...why].map(([k, n]) => `${k}: ${n}`).join('; '));
process.exit(0);
