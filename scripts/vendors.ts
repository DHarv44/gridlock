// Headless check of vendors' music (server/game/ai/treats.ts): an ice cream van parked at the curb
// plays its music, people strolling nearby come over and line up at the hatch, they're served one
// at a time and walk off, nobody comes while it's quiet, and when it drives off the rest give up.
// `npx tsx scripts/vendors.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/vendors';
const { Room } = await import('../src/server/room');
const { RULES, pedIndex, vehicleIndex } = await import('../src/shared/packs');
const { seatPed, spawnPed, spawnVehicle } = await import('../src/server/game/factory');
const { BTN, Mode, VF } = await import('../src/shared/protocol');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
const { linePlace } = await import('../src/server/game/ai/treats');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('VEND', RULES.citySeed);
room.stop();
const pl = room.join('Vic', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;

// A straight east-west street with sidewalks, near the middle of town; the van parked in its
// eastbound curb lane (the south side: traffic keeps right), facing east.
const mid = (s: (typeof w.city.segs)[number]) => ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 });
const cx = w.city.segs.reduce((a, s) => a + mid(s).x, 0) / w.city.segs.length;
const cy = w.city.segs.reduce((a, s) => a + mid(s).y, 0) / w.city.segs.length;
const seg = w.city.segs
  .filter((s) => s.axis === 'h' && Math.abs(s.uy ?? 0) < 0.01 && (s.sidewalk ?? 1) > 0 && !s.bridge && !s.trail && Math.abs(s.x1 - s.x0) > 50)
  .sort((a, b) => Math.hypot(mid(a).x - cx, mid(a).y - cy) - Math.hypot(mid(b).x - cx, mid(b).y - cy))[0];
const vx = mid(seg).x, vy = mid(seg).y + seg.width / 2 - 1.6;
const van = spawnVehicle(w, vehicleIndex('icecream'), vx, vy, 0);
// You at the wheel: its horn switches the music, as you'd press it.
seatPed(w, me, van, 0);
pl.mode = Mode.Driver;

// Nobody else about but a dozen people strolling the blocks round it.
const quiet = () => {
  for (const p of [...w.peds.values()]) if (p !== me && !p.player && Math.hypot(p.body.x - vx, p.body.y - vy) < 80) w.peds.delete(p.id);
  for (const v of [...w.vehicles.values()]) if (v !== van && Math.hypot(v.body.x - vx, v.body.y - vy) < 80) w.vehicles.delete(v.id);
};
quiet();
// A dozen or so people strolling the sidewalks round it (points along the blocks' edges).
const walks = w.city.blocks.flatMap((b) => {
  const r = b.rect, i = 1.5, out: [number, number][] = [];
  for (let x = r.x0 + i; x <= r.x1 - i; x += 5) out.push([x, r.y0 + i], [x, r.y1 - i]);
  for (let y = r.y0 + i; y <= r.y1 - i; y += 5) out.push([r.x0 + i, y], [r.x1 - i, y]);
  return out;
}).filter(([x, y]) => Math.hypot(x - vx, y - vy) < 36 && !w.map.isWater(x, y));
const crowd = walks.filter((_, k) => k % Math.max(1, Math.floor(walks.length / 14)) === 0).slice(0, 14)
  .map(([x, y]) => spawnPed(w, pedIndex('civilian'), x, y, 0));
w.rebuildHashes();

let playing = false, seq = 0;
const step = () => {
  if (!!van.tune !== playing && !pl.queue.length) pl.queue.push([++seq, 0, 0, 0, 0, 0, BTN.horn, -1]);
  van.body.vx = van.body.vy = 0;
  room.tick();
};
const tick = (s: number) => { for (let k = 0; k < s * 30; k++) step(); };
/** Ticks until `done` (or `s` seconds go by); the seconds it took. */
const until = (s: number, done: () => boolean) => { for (let k = 0; k < s * 30; k++) { if (done()) return k / 30; step(); } return Infinity; };
const lined = () => crowd.filter((p) => w.peds.get(p.id) && p.ai?.task === 'treat' && p.ai.target === van.id);

// 1. Quiet van: nobody comes.
tick(5);
check(lined().length === 0, 'a van that isn\'t playing draws nobody');

// 2. It plays: people come over and line up.
playing = true;
tick(3);
check(van.tune === true, 'pressing the horn switches its music on');
const row = (buildSnapshot(w, pl) as { e: number[][] }).e.find((r) => r[0] === van.id);
check(!!row && (row[7] & VF.tune) !== 0, 'and the snapshot says it\'s playing (what the client plays it by)');
const came = lined().length;
check(came >= 2 && came < crowd.length, `playing its tune, some of the people nearby head over (${came} of ${crowd.length})`);
const hatch = linePlace(van, 0);
const atHatch = () => { const f = van.line?.[0] ? w.peds.get(van.line[0]) : undefined; return f ? Math.hypot(f.body.x - hatch.x, f.body.y - hatch.y) : Infinity; };
const took = until(40, () => atHatch() < 0.8);
check(took < 40, `the first of them reaches the hatch (${took.toFixed(1)} s)`);
const first = w.peds.get(van.line![0])!;
check(first.body.y - van.body.y > van.spec.width / 2 && !w.map.onRoad(first.body.x, first.body.y), 'at the curb side, on the sidewalk, not out in the road');

// 3. Served one at a time: the first walks off after a few seconds, the next steps up.
const served = first.id;
const serveT = until(10, () => van.line?.[0] !== served);
check(serveT > 2 && serveT < 8, `served in a few seconds (${serveT.toFixed(1)} s), then off walking (${first.ai?.task})`);
const t2 = until(30, () => atHatch() < 0.8);
check(lined().length === 0 || t2 < 30, `the next in line steps up to the hatch (${t2.toFixed(1)} s)`);

// The music plays on: whoever's been served doesn't come back for more.
tick(10);
check(first.ai?.task !== 'treat', `the music still playing, the one served doesn't line up again (${first.ai?.task})`);

// 4. It switches its music off and drives off: anyone still waiting gives up.
playing = false;
tick(0.5);
check(van.tune === false, 'pressing it again switches the music off');
const waiting = lined().length;
van.body.x += 400;
tick(8);
check(lined().length === 0, `driven off, the ${waiting} still waiting give up (${lined().length} left)`);

console.log(failures ? `${failures} check(s) failed` : 'all vendor checks passed');
process.exit(failures ? 1 : 0);
