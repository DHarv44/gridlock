// Headless check of market days on the town squares (squares.ts `market`, world/squareLayout.ts,
// world/market.ts, server game/systems/market.ts):
// - Per seed: each market square pitches stalls, on its own lot, clear of each other, of the
//   square's benches, lamps and trash cans, and of its trees' trunks.
// - In the default city: off its days the pitches are grass (nothing solid, no traders); on a market
//   morning every stall's table is solid and each is a post held by a resident as a market trader;
//   after closing the tables are gone and the traders are let go.
// `npx tsx scripts/market.ts [seed...]`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/market';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/market', { recursive: true, force: true });
const { RULES, SQUARES } = await import('../src/shared/packs');
const { generateCity } = await import('../src/shared/world/city');
const { parkPlan } = await import('../src/shared/world/parkLayout');
const { marketOn, marketSquares, DAY_NAMES } = await import('../src/shared/world/market');
const { stallBox, stallKeeper } = await import('../src/shared/world/stalls');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
type Box = { x0: number; y0: number; x1: number; y1: number };
const overlap = (a: Box, b: Box, m = 0) => a.x0 < b.x1 + m && b.x0 < a.x1 + m && a.y0 < b.y1 + m && b.y0 < a.y1 + m;
const near = (b: Box, x: number, y: number, m: number) => x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m;

const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [...new Set([RULES.citySeed, 1337, 4242])];
const withMarket = SQUARES.filter((s) => s.market).length;
for (const seed of seeds) {
  const c = generateCity(seed), tag = `seed ${seed}:`, ms = marketSquares(c);
  const placed = c.lots.filter((l) => l.square !== undefined && SQUARES[l.square].market).length;
  check(ms.length === placed && placed > 0, `${tag} ${ms.length} of ${placed} market squares pitch stalls (${withMarket} in the pack)`);
  for (const s of ms) {
    const lot = c.lots[s.lot], plan = parkPlan(lot)!, name = `${tag} ${SQUARES[s.square].name}`;
    const boxes = s.stalls.map(stallBox);
    check(s.stalls.length >= 8, `${name}: ${s.stalls.length} stalls`);
    // The whole stall (awning and all), not just its table: 3 m by 2.2 m round its middle.
    const whole = s.stalls.map((st) => { const along = Math.abs(Math.cos(st.angle)) < 0.5, hw = along ? 1.5 : 1.1, hh = along ? 1.1 : 1.5; return { x0: st.x - hw, x1: st.x + hw, y0: st.y - hh, y1: st.y + hh }; });
    check(whole.every((b) => b.x0 >= lot.rect.x0 && b.x1 <= lot.rect.x1 && b.y0 >= lot.rect.y0 && b.y1 <= lot.rect.y1), `${name}: every stall on the square`);
    check(whole.every((a, i) => whole.every((b, j) => i === j || !overlap(a, b))), `${name}: no stall on another`);
    const pieces = plan.pieces.filter((p) => whole.some((b) => near(b, p.x, p.y, 0.3 + (p.r ?? 0))));
    check(!pieces.length, `${name}: benches, lamps and trash cans clear of the pitches${pieces.length ? ` (${pieces.map((p) => p.kind).join(', ')})` : ''}`);
    const trees = (plan.trees ?? []).filter((t) => whole.some((b) => near(b, t.x, t.y, 1)));
    check(!trees.length, `${name}: no tree trunk in a stall`);
    check(boxes.every((b, k) => Math.hypot(stallKeeper(s.stalls[k]).x - (b.x0 + b.x1) / 2, stallKeeper(s.stalls[k]).y - (b.y0 + b.y1) / 2) > 0.6), `${name}: the holder stands behind the table`);
  }
}

// Through the week, in the default city.
const { Room } = await import('../src/server/room');
const room = new Room('MRKT', RULES.citySeed);
room.stop();
const w = room.world, city = w.city;
const pl = room.join('Visitor', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const roster = w.services!, census = room.census, ms = marketSquares(city);
const at = (day: number, hour: number) => { w.gameDay = day; w.gameMinutes = hour * 60; w.time += 2; room.squareMarkets.update(); };
const solid = (st: Parameters<typeof stallBox>[0]) => { const b = stallBox(st); return !!w.statics.resolveCircle({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }, 0.2); };
const posts = (s: (typeof ms)[number]) => s.stalls.map((_, k) => roster.posts.get(`${s.lot}/market/${k}`));
const traders = () => census.residents.filter((r) => r.profession === 'market_trader' && !r.deceased);

for (const s of ms) {
  const spec = SQUARES[s.square].market!, name = SQUARES[s.square].name;
  const off = [0, 1, 2, 3, 4, 5, 6].find((d) => !spec.days.includes(d))!, on = spec.days[0];
  at(off, spec.open + 1);
  check(!marketOn(s.square, off, (spec.open + 1) * 60) && s.stalls.every((st) => !solid(st)) && posts(s).every((p) => !p), `${name}, ${DAY_NAMES[off]}: no market, the pitches open grass`);
  at(on, spec.open + 1);
  // The tables are solid as soon as the market opens. Hiring is bounded across normal ticks.
  check(s.stalls.every(solid), `${name}: tables up on the opening tick`);
  const pending = ms.reduce((n, square) => n + square.stalls.length, 0);
  for (let tick = 0; tick < pending; tick++) {
    const before = w.services!.posts.size;
    w.time += 1 / 30;
    room.squareMarkets.update();
    check(w.services!.posts.size <= before + 1, 'at most one market hire per tick');
  }
  const ps = posts(s), staff = ps.flatMap((p) => p?.staff ?? []).filter((r) => !!r);
  check(s.stalls.every(solid), `${name}, ${DAY_NAMES[on]} ${spec.open + 1}:00: all ${s.stalls.length} stalls up and their tables solid`);
  check(ps.every((p) => !!p) && staff.length === s.stalls.length && staff.every((r) => r.profession === 'market_trader' || r.side?.post?.startsWith('market/')),
    `${name}: every stall a post, held by a resident (${staff.slice(0, 4).map((r) => r.identity?.name).join(', ')}…)`);
  check(staff.every((r) => [r.job, r.side].some((j) => j?.lot === s.lot && j.start === spec.open * 60)), `${name}: the traders' shift starts at ${spec.open}:00`);
  at(on, spec.close + 1);
  check(s.stalls.every((st) => !solid(st)) && posts(s).every((p) => !p), `${name}, ${spec.close + 1}:00: packed up, the posts gone`);
  check(staff.every((r) => r.job?.post?.startsWith('market/') !== true && r.side?.post?.startsWith('market/') !== true), `${name}: its traders let go for the week`);
}
check(!traders().some((r) => r.job?.post?.startsWith('market/')), `nobody left trading off market hours`);

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
