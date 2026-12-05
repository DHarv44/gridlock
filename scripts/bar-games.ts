// Headless checks of the bar games (shared/games/pool*.ts, darts.ts; server systems/barGames.ts,
// barPlay.ts; world/barLayout.ts): the table's physics keep the balls on it and apart; a straight
// pot drops; eight-ball's fouls and win; two regulars play a game out, the better one winning most;
// darts score and bust; Bayhaven's bars have pool tables and dartboards; you play a regular for
// money; two players play each other: stepping away holds the seat, a turn out of time is passed over
// (pool, darts, shuffleboard), coming back plays on, and three missed turns in a row forfeit the pot.
// The rules of eight-ball and nine-ball in detail, and english: scripts/pool-rules.ts.
// `npx tsx scripts/bar-games.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/bar-games';
const { simulate, strike, rack, L, W, R, POCKETS, HEAD_X } = await import('../src/shared/games/pool');
const { newPoolGame } = await import('../src/shared/games/poolRules');
const { POOL_RULES } = await import('../src/shared/games/poolGames');
const { aiShot, aiPlace } = await import('../src/shared/games/poolAi');
const EIGHT = POOL_RULES['8ball'];
const shotEv = (first: number, potted: number[]) => ({ first, potted, pockets: potted.map(() => 5), railAfter: true, railed: [], cueReach: 0, time: 1 });
const { hitAt, aimFor } = await import('../src/shared/games/darts');
const { newDartsGame, throwDart, nextTurn, turnDone, dartsAim } = await import('../src/shared/games/dartsGame');
const { Rng } = await import('../src/shared/rng');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// Physics: a full-power break keeps every ball on the bed or in a pocket, none overlapping, all stopped.
{
  const rng = new Rng(7);
  const balls = rack(() => rng.next());
  const ev = simulate(balls, strike(0, 1, 0));
  const on = balls.filter((b) => b.on);
  const inside = on.every((b) => Math.abs(b.x) <= L / 2 && Math.abs(b.y) <= W / 2 && Number.isFinite(b.x));
  const apart = on.every((a, i) => on.every((b, j) => j <= i || Math.hypot(a.x - b.x, a.y - b.y) >= 2 * R - 0.002));
  const spread = Math.max(...on.map((b) => b.x)) - Math.min(...on.map((b) => b.x));
  check(inside && apart && ev.time > 1 && ev.time < 20 && spread > 0.6, `the break: ${ev.potted.length} down, ${ev.time.toFixed(1)} s, first hit ${ev.first}, balls spread ${spread.toFixed(2)} m`);
  // The replay is the same shot, to the bit.
  const rng2 = new Rng(7), b2 = rack(() => rng2.next());
  simulate(b2, strike(0, 1, 0));
  check(b2.every((b, i) => b.x === balls[i].x && b.y === balls[i].y && b.on === balls[i].on), 'replaying a shot lands every ball in the same place');
}
// A straight pot into the corner.
{
  const p = POCKETS[5];
  const balls = [{ n: 0, x: 0.1, y: 0.1, on: true }, { n: 3, x: 0.6, y: 0.3, on: true }];
  const ang = Math.atan2(p.y - 0.3, p.x - 0.6);
  const gx = 0.6 - Math.cos(ang) * 2 * R, gy = 0.3 - Math.sin(ang) * 2 * R;
  const ev = simulate(balls, strike(Math.atan2(gy - 0.1, gx - 0.1), 0.35, 0));
  check(ev.first === 3 && ev.potted.includes(3) && !ev.potted.includes(0), `a straight pot drops the 3 (potted ${ev.potted.join(',') || 'nothing'})`);
}
// Rules: a scratch is ball in hand for the other; the 8 early loses.
{
  const s = newPoolGame('8ball', [{ n: 0, x: HEAD_X, y: 0, on: true }, { n: 1, x: 0, y: 0, on: true }, { n: 8, x: 0.3, y: 0, on: true }], 0);
  s.breakShot = false; s.hand = ''; s.groups = ['solids', 'stripes'];
  s.balls[0].on = false;
  EIGHT.afterShot(s, shotEv(1, [0]), ['A', 'B']);
  check(s.turn === 1 && (s.hand as string) === 'anywhere' && s.balls[0].on, `a scratch: ${s.said}`);
  s.balls[2].on = false;
  EIGHT.afterShot(s, shotEv(1, [8]), ['A', 'B']);
  check(s.winner === 0, `the 8 down early loses: ${s.said}`);
}
// Two regulars play games out; the hustler beats the beginner most of the time.
{
  let hustler = 0, shots = 0, unfinished = 0;
  const games = 12;
  for (let g = 0; g < games; g++) {
    const rng = new Rng(100 + g), rand = () => rng.next();
    const s = newPoolGame('8ball', rack(rand), g % 2);
    const skill = [0.95, 0.15];
    let k = 0;
    for (; k < 300 && s.winner < 0; k++) {
      if (s.hand) { const at = aiPlace(s, rand), cue = s.balls.find((b) => b.n === 0)!; cue.x = at.x; cue.y = at.y; cue.on = true; }
      const p = aiShot(s, skill[s.turn], rand);
      EIGHT.afterShot(s, simulate(s.balls, strike(p.angle, p.power, p.spin, p.side)), ['H', 'B'], { pocket: p.pocket });
      if (s.rerack) { s.balls = rack(rand); s.rerack = false; }
    }
    shots += k;
    if (s.winner < 0) unfinished++;
    if (s.winner === 0) hustler++;
  }
  check(!unfinished && hustler >= games * 0.7, `regulars: the hustler wins ${hustler} of ${games}, ${(shots / games).toFixed(0)} shots a game${unfinished ? `, ${unfinished} unfinished` : ''}`);
}
// Darts: the board scores; a bust puts the score back; a game finishes on a double.
{
  const a = aimFor(20, 3), d = aimFor(16, 2);
  check(hitAt(0, 0).label === 'Bull' && hitAt(0, 10).label === '25' && hitAt(a.x, a.y).label === 'T20' && hitAt(d.x, d.y).label === 'D16' && hitAt(0, 200).label === 'Miss',
    `the board: bull, 25, ${hitAt(a.x, a.y).label}, ${hitAt(d.x, d.y).label}, miss`);
  const s = newDartsGame('301', ['doubleOut'], ['A', 'B'], 0, Math.random);
  s.score[0] = 32; s.from = 32;
  const t = aimFor(20, 2);
  throwDart(s, t.x, t.y, ['A', 'B']);
  check(s.score[0] === 32 && turnDone(s) && s.darts.length === 1,`a bust (D20 on 32): ${s.said}`);
  const rng = new Rng(3);
  const g = () => (rng.next() + rng.next() + rng.next() - 1.5) * 18;
  const game = newDartsGame('301', ['doubleOut'], ['A', 'B'], 0, () => rng.next());
  let turns = 0;
  while (game.winner < 0 && turns < 200) {
    while (!turnDone(game)) { const tg = dartsAim(game, game.turn, 0.8), at = aimFor(tg.n, tg.mult); throwDart(game, at.x + g(), at.y + g(), ['A', 'B']); }
    if (game.winner < 0) nextTurn(game, ['A', 'B']);
    turns++;
  }
  check(game.winner >= 0, `a game of 301 finishes in ${turns} turns: ${game.said}`);
}

// In the city: the bars, a game against a regular, a money match between two players.
const { rmSync } = await import('node:fs');
rmSync('data-smoke/bar-games', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, TABLES } = await import('../src/shared/packs');
const room = new Room('BARS', RULES.citySeed);
room.stop();
const w = room.world;
const bars = w.city.interiors.filter((i) => i.layout === 'barroom');
const pools = w.city.tables.filter((t) => TABLES[t.spec].game === 'pool'), boards = w.city.tables.filter((t) => TABLES[t.spec].game === 'darts');
check(bars.length >= 3 && pools.length >= bars.length && boards.length >= bars.length - 1, `${bars.length} bars: ${pools.length} pool tables, ${boards.length} dartboards`);
const sizes = bars.map((b) => `${(b.room.x1 - b.room.x0).toFixed(0)}x${(b.room.y1 - b.room.y0).toFixed(0)}`);
console.log(`     bar rooms: ${sizes.join(' ')}`);

type Msg = { t: string; v?: import('../src/shared/protocol').TableView | null; kind?: string; text?: string };
const join = (name: string) => {
  const msgs: Msg[] = [];
  const pl = room.join(name, { send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  if (typeof pl === 'string') throw new Error(pl);
  return { pl, msgs, view: () => [...msgs].reverse().find((m) => m.t === 'table')?.v ?? null };
};
const a = join('Shark'), b = join('Mark');
room.stop();
// Where Mark came into the city: somewhere safe to wander off to.
const markHome = { x: w.peds.get(b.pl.pid)!.body.x, y: w.peds.get(b.pl.pid)!.body.y };
const send = (who: typeof a, m: object) => room.onMessage(who.pl, { t: 'table', ...m } as never);
const stand = (who: typeof a, x: number, y: number) => { const p = w.peds.get(who.pl.pid)!; p.body.x = x; p.body.y = y; p.body.vx = p.body.vy = 0; };
const table = pools[0], spot = table.at, other = table.seats[0];
w.gameMinutes = 20 * 60; // the bar's open
const tick = (n: number) => { for (let i = 0; i < n; i++) { stand(a, spot.x, spot.y); stand(b, other.x, other.y); room.tick(); } };

// Against a regular: the human side shoots with the regulars' own aim until someone wins.
a.pl.cash = 1000; a.pl.bank = 0;
stand(a, spot.x, spot.y); stand(b, 0, 0);
send(a, { op: 'sit', table: table.id, n: 50, s: '9ball' });
room.tick();
check(a.view()?.bar?.waiting === true && a.view()?.bar?.variant === '9-Ball', `sitting down at a pool table for ${a.view()?.bar?.variant}: waiting for a game`);
send(a, { op: 'regular' });
const rand = () => Math.random();
let guard = 0, took = 0;
while (!a.view()?.bar?.over && guard++ < 40000) {
  const v = a.view();
  room.tick(); stand(a, spot.x, spot.y);
  if (!v?.bar || v.bar.busy || v.bar.turn !== v.bar.you || !v.pool) continue;
  if (v.pool.push === 'choose') { send(a, { op: 'take', n: 1 }); took++; continue; }
  const s = newPoolGame(v.pool.kind, v.pool.balls.map(([n, x, y]) => ({ n, x, y, on: true })), v.bar.you);
  Object.assign(s, { groups: [...v.pool.groups], hand: v.pool.hand, breakShot: v.pool.breakShot, push: v.pool.push, fouls: [...v.pool.fouls] });
  if (s.hand) { const at = aiPlace(s, rand); send(a, { op: 'place', n: Math.round(at.x * 1000), m: Math.round(at.y * 1000) }); room.tick(); s.balls.find((q) => q.n === 0)!.x = at.x; s.balls.find((q) => q.n === 0)!.y = at.y; }
  const p = aiShot(s, 0.9, rand);
  send(a, { op: 'shot', n: Math.round(p.angle * 10000), m: Math.round(p.power * 1000), k: [Math.round(p.spin * 100), Math.round(p.side * 100), v.pool.call ? p.pocket ?? -1 : -1] });
}
const end = a.view()?.bar;
check(!!end?.over && (end.winner === 0 ? a.pl.cash === 1050 : a.pl.cash === 950), `a game of 9-ball with ${end?.names[1]}: ${end?.winner === end?.you ? 'won' : 'lost'}, cash 1000 → ${a.pl.cash}${took ? `, took ${took} push out(s)` : ''}`);
check((a.pl.skills.pool ?? 0) >= 5 && a.view()?.bar?.knack?.xp === a.pl.skills.pool, `pool XP from the game: ${a.pl.skills.pool} (the screen shows level ${a.view()?.bar?.knack?.level})`);
send(a, { op: 'leave' }); room.tick();
check(a.view() === null,'leaving the table closes it');

// Player against player: Shark waits, Mark challenges, the stakes go in. Mark steps away and walks off:
// his seat's held while Shark taps the cue ball about and Mark's turns run out, passed over; he comes
// back and plays on; away again, three missed turns in a row forfeit, and Shark takes the pot.
a.pl.cash = 500; b.pl.cash = 500;
stand(a, spot.x, spot.y);
send(a, { op: 'sit', table: table.id, n: 100 }); room.tick();
stand(b, other.x, other.y);
send(b, { op: 'sit', table: table.id }); tick(2);
check(a.pl.cash === 400 && b.pl.cash === 400 && a.view()?.bar?.pot === 200 && !a.view()?.bar?.waiting, `a challenge: $100 a side, pot ${a.view()?.bar?.pot}`);
send(b, { op: 'leave' }); tick(1);
check(a.view()?.bar?.away?.[1] === true && b.view()?.bar?.away?.[1] === true && !a.view()?.bar?.waiting && a.pl.cash === 400, `Mark steps away: his seat's held (${a.view()?.log.at(-1)})`);
const tap = () => {
  const v = a.view();
  if (!v?.bar || !v.pool || v.bar.busy || v.bar.over || v.bar.turn !== v.bar.you) return;
  if (v.pool.push === 'choose') { send(a, { op: 'take', n: 1 }); return; }
  if (v.pool.hand) {
    const s = newPoolGame(v.pool.kind, v.pool.balls.map(([n, x, y]) => ({ n, x, y, on: true })), v.bar.you);
    Object.assign(s, { hand: v.pool.hand, breakShot: v.pool.breakShot });
    const at = aiPlace(s, rand);
    send(a, { op: 'place', n: Math.round(at.x * 1000), m: Math.round(at.y * 1000) });
  }
  send(a, { op: 'shot', n: Math.round(rand() * 62831), m: 40 });
};
const passed = (n: number) => a.view()?.log.some((l) => l.startsWith(`Mark's turn is passed over (${n} of`));
const away = (until: () => boolean, most = 30 * 60 * 8) => { for (let i = 0; i < most && !until(); i++) { stand(a, spot.x, spot.y); stand(b, markHome.x, markHome.y); tap(); room.tick(); } };
away(() => !!passed(2));
const clock = [...b.msgs].reverse().find((m) => m.t === 'table' && m.v?.bar?.clock !== undefined)?.v?.bar?.clock;
check(!!passed(2) && !!a.view()?.bar && !a.view()?.bar?.over && b.pl.cash === 400, `away from the table, Mark's turns run out and are passed over, twice; the match plays on`);
stand(b, other.x, other.y);
send(b, { op: 'back' }); tick(1);
check(a.view()?.bar?.away === undefined && b.view()?.bar?.you === 1, `Mark comes back and sits down (${a.view()?.log.at(-1)})`);
check(clock !== undefined && clock > 0 && clock <= 60, `the turn clock on the screen: ${clock ?? 'not running'} s`);
send(b, { op: 'leave' }); tick(1);
away(() => !a.view()?.bar || !!a.view()?.bar?.waiting);
check(a.pl.cash === 600 && b.pl.cash === 400 && a.view()?.bar?.waiting === true && b.view() === null, `away again, three missed turns forfeit: Shark ${a.pl.cash}, Mark ${b.pl.cash}; Shark waits on`);

// Stepped away, Mark plays a slot machine: his seat at the pool table stays held. Then he steps up to a
// dartboard: that forfeits the pool match, and he's told so.
{
  const slot = w.city.tables.find((t) => TABLES[t.spec].game === 'slots')!, board = boards[0];
  stand(b, other.x, other.y);
  send(b, { op: 'sit', table: table.id }); tick(2);
  send(b, { op: 'leave', table: table.id }); tick(1);
  const held = () => a.view()?.bar?.away?.[1] === true && !a.view()?.bar?.over && !a.view()?.bar?.waiting;
  check(held() && a.pl.cash === 500 && b.pl.cash === 300, 'a second challenge, and Mark steps away');
  const atSlot = (n: number) => { for (let i = 0; i < n; i++) { stand(a, spot.x, spot.y); stand(b, slot.at.x, slot.at.y); room.tick(); } };
  stand(b, slot.at.x, slot.at.y);
  send(b, { op: 'sit', table: slot.id }); atSlot(1);
  send(b, { op: 'pull', table: slot.id, n: 5 }); atSlot(1);
  check(!!b.view()?.slots?.reels && b.view()?.id === slot.id && held(), 'Mark plays a slot machine: his pool seat\'s still held');
  send(b, { op: 'leave', table: slot.id }); atSlot(1);
  check(held(), 'and still held when he gets up from it');
  const n0 = b.msgs.length;
  stand(b, board.at.x, board.at.y);
  send(b, { op: 'sit', table: board.id, n: 20 }); room.tick();
  const said = b.msgs.slice(n0).find((m) => m.text?.startsWith('You forfeit your pool match'))?.text;
  check(!!said && a.pl.cash === 700 && b.view()?.id === board.id && !!b.view()?.bar, `Mark steps up to a dartboard: "${said}" (Shark ${a.pl.cash})`);
  send(b, { op: 'leave', table: board.id }); room.tick();
}

// A turn out of time at darts and shuffleboard: the darts go wide, the weight dies short of the line.
{
  const { skipTurn } = await import('../src/server/game/systems/barPlay');
  const { newShuffleGame } = await import('../src/server/game/systems/barShuffle');
  const { newDartsMatch } = await import('../src/server/game/systems/barDarts');
  type BM = import('../src/server/game/systems/barPlay').BarMatch;
  const bare = (game: string): BM => ({ game, sides: [{ name: 'A', skill: 0 }, { name: 'B', skill: 0 }], log: [], shotId: 0, busyUntil: 0, dirty: false, wins: [], again: new Set(), dartsMode: '501', dartsOpts: [], dartsFormat: { legs: 1, sets: 1 } }) as unknown as BM;
  const sm = bare('shuffleboard');
  newShuffleGame(sm, 0);
  skipTurn(w, sm);
  check(sm.shuffle!.thrown === 1 && sm.shuffle!.turn === 1 && sm.shuffle!.score.every((x) => x === 0), `shuffleboard: ${sm.shuffle!.said}`);
  const dm = bare('darts');
  newDartsMatch(w, dm, 0);
  skipTurn(w, dm);
  const g = dm.darts!;
  check(g.darts.length === 3 && g.darts.every((d) => d.hit.label === 'Miss') && g.score[0] === 501 && turnDone(g), `darts: three wide, ${g.said}`);
}

// Three players in one bar at 3 AM, its counter long shut: the tables still play. Shark takes on a
// regular; Mark asks for that table and gets the free one; Ray asks for it too and takes Mark on.
{
  send(a, { op: 'leave' }); room.tick();
  const c = join('Ray');
  room.stop();
  const room2 = bars.map((_, k) => w.city.tables.filter((t) => t.interior === w.city.interiors.indexOf(bars[k]) && TABLES[t.spec].game === 'pool')).find((ts) => ts.length >= 2)!;
  check(!!room2, 'a bar with two pool tables');
  const [t1, t2] = room2;
  w.gameMinutes = 3 * 60;
  for (const who of [a, b, c]) who.pl.cash = 500;
  const hold = () => { for (const who of [a, b, c]) stand(who, t1.at.x, t1.at.y); };
  hold(); send(a, { op: 'sit', table: t1.id, n: 50 }); room.tick(); hold();
  send(a, { op: 'regular' }); room.tick(); hold();
  check(a.view()?.id === t1.id && a.view()?.bar?.waiting === false, `3 AM: Shark plays ${a.view()?.bar?.names[1]} at the first table`);
  send(b, { op: 'sit', table: t1.id, n: 50 }); room.tick(); hold();
  check(b.view()?.id === t2.id && b.view()?.bar?.waiting === true, `Mark asks for the busy table and is put on the other (${b.view()?.id === t2.id ? 'yes' : `got ${b.view()?.id}`})`);
  send(c, { op: 'sit', table: t1.id, n: 50 }); room.tick(); hold();
  check(c.view()?.id === t2.id && b.view()?.bar?.waiting === false && c.pl.cash === 450, `Ray asks for it too and takes Mark on: ${b.view()?.bar?.names.join(' v ')}`);
  for (let i = 0; i < 30; i++) { hold(); room.tick(); }
  check(!!a.view() && !!b.view() && !!c.view(), 'all three still at their tables a second later');
  const board = w.city.tables.find((t) => t.interior === t1.interior && TABLES[t.spec].game === 'darts');
  if (board) {
    const d = join('Dee'); room.stop();
    stand(d, board.at.x, board.at.y);
    send(d, { op: 'sit', table: board.id, n: 20 }); room.tick();
    check(d.view()?.bar?.waiting === true, 'and a fourth steps up to the dartboard');
  }
}
// The replay hears every knock without changing the shot.
{
  const rng = new Rng(7), balls = rack(() => rng.next());
  const kinds: Record<string, number> = {};
  simulate(balls, strike(0, 1, 0), undefined, (k) => { kinds[k] = (kinds[k] ?? 0) + 1; });
  const rng2 = new Rng(7), b2 = rack(() => rng2.next());
  simulate(b2, strike(0, 1, 0));
  check((kinds.ball ?? 0) > 10 && b2.every((q, i) => q.x === balls[i].x && q.on === balls[i].on), `the break's knocks: ${JSON.stringify(kinds)}, the shot unchanged`);
}

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
