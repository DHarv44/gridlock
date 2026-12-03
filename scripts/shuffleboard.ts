// Headless checks of shuffleboard (shared/games/shuffleboard.ts, shuffleRules.ts, shuffleAi.ts;
// server systems/barShuffle.ts; world/barLayout.ts): a slide stops where its power says, flies off
// the end at full power, drops in the gutter when it's angled off; a knock sends the struck weight on;
// the replay is exact; the zones and the frame's score; the hammer; a better regular beats a worse
// one; Bayhaven's bars have the table with room to throw; you play a regular for money and earn XP.
// `npx tsx scripts/shuffleboard.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/shuffleboard';
const { simulate, slide, zoneOf, frameScore, L, R, W, FOUL, TWO, THREE, START_X, DMAX } = await import('../src/shared/games/shuffleboard');
const { newShuffle, throwWeight, afterThrow, frameDone, nextFrame, TARGET } = await import('../src/shared/games/shuffleRules');
const { aiSlide, powerTo, AI_X } = await import('../src/shared/games/shuffleAi');
const { HAND_X } = await import('../src/shared/games/shuffleboard');
const { Rng } = await import('../src/shared/rng');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
type W8 = { n: number; x: number; y: number; on: boolean };

// A slide on an empty board stops where its power says.
for (const p of [0.3, 0.55, 0.7]) {
  const ws: W8[] = [];
  const ev = simulate(ws, 0, slide(0, 0, p));
  check(Math.abs(ws[0].x - (START_X + p * DMAX)) < 0.01 && ws[0].on, `power ${p}: stops at ${ws[0].x.toFixed(3)} m (aimed ${(START_X + p * DMAX).toFixed(3)}) after ${ev.time.toFixed(2)} s`);
}
{
  const ws: W8[] = [];
  simulate(ws, 0, slide(0.05, 0, 0.4, 0.7));
  check(Math.abs(ws[0].x - (0.7 + 0.4 * DMAX)) < 0.01 && Math.abs(ws[0].y - 0.05) < 1e-9, `let go 0.7 m down the board, it slides on from there (${ws[0].x.toFixed(3)} m)`);
}
{
  const ws: W8[] = [];
  const ev = simulate(ws, 0, slide(0, 0, 1));
  check(!ws[0].on && ev.fell.includes(0), 'full power goes off the end into the pit');
  const ws2: W8[] = [];
  simulate(ws2, 0, slide(0.1, 0.15, 0.7));
  check(!ws2[0].on, 'angled well off, it drops into the gutter');
}
// A knock: straight onto a weight sitting in the 2.
{
  const ws: W8[] = [{ n: 4, x: TWO + 0.1, y: 0, on: true }];
  simulate(ws, 0, slide(0, 0, 0.9));
  const theirs = ws.find((q) => q.n === 4)!, mine = ws.find((q) => q.n === 0)!;
  check(!theirs.on && mine.on && mine.x > TWO - 0.1, `a hard knock sends theirs off (it ${theirs.on ? 'stayed' : 'went'}), mine stays near where it hit (${mine.x.toFixed(2)} m)`);
  const ws2: W8[] = [{ n: 4, x: TWO + 0.1, y: 0, on: true }], ws3: W8[] = [{ n: 4, x: TWO + 0.1, y: 0, on: true }];
  simulate(ws2, 0, slide(0.013, 0.004, 0.77)); simulate(ws3, 0, slide(0.013, 0.004, 0.77));
  check(ws2.every((q, i) => q.x === ws3[i].x && q.y === ws3[i].y && q.on === ws3[i].on), 'replaying a slide lands every weight in the same place, to the bit');
}
// Zones and the frame's score.
{
  check(zoneOf(FOUL) === 0 && zoneOf(FOUL + R + 0.01) === 1 && zoneOf(TWO + R + 0.01) === 2 && zoneOf(THREE + R + 0.01) === 3 && zoneOf(L - R + 0.005) === 4 && zoneOf(TWO) === 1,
    'zones: short of the foul line dead, 1, 2, 3, the hanger 4, on a line the lower');
  const ws: W8[] = [
    { n: 0, x: THREE + 0.06, y: 0, on: true }, { n: 1, x: TWO + 0.12, y: 0.1, on: true }, { n: 2, x: FOUL + 0.1, y: 0, on: true },
    { n: 4, x: TWO + 0.05, y: -0.1, on: true },
  ];
  const f = frameScore(ws);
  check(f.side === 0 && f.points === 5, `red's 3 and 2 past blue's best score 5, the 1 behind it doesn't (got side ${f.side}, ${f.points})`);
}
// The rules: dead weights off, the frame scored, the scorer throws first next frame (the hammer to the other).
{
  const s = newShuffle(0), names: [string, string] = ['Red', 'Blue'];
  const plays = [0.15, 0.7, 0.62, 0.66, 0.67, 0.63, 0.64, 0.6];
  plays.forEach((p, k) => { afterThrow(s, throwWeight(s, slide(-0.2 + k * 0.055, 0, p)), names); });
  const dead = s.weights.every((q) => zoneOf(q.x) > 0);
  check(frameDone(s) && dead, `eight thrown, the frame's done, the short one taken off: ${s.said}`);
  const scorer: number = s.score[0] > 0 ? 0 : s.score[1] > 0 ? 1 : -1;
  nextFrame(s);
  check(s.weights.length === 0 && s.frame === 2 && (scorer < 0 || s.turn === scorer), `next frame: the board's clear, ${scorer < 0 ? 'nobody scored' : `${names[scorer]} scored and throws first`}`);
}
// Regulars play it out: a good one beats a poor one most of the time.
{
  const rng = new Rng(11), rand = () => rng.next();
  let goodWins = 0, frames = 0, throws = 0;
  const games = 16;
  for (let gm = 0; gm < games; gm++) {
    const s = newShuffle(gm % 2), skill = [0.9, 0.3];
    while (s.winner < 0 && throws < 100000) {
      if (frameDone(s)) { nextFrame(s); continue; }
      const p = aiSlide(s, skill[s.turn], rand);
      afterThrow(s, throwWeight(s, slide(p.y, p.angle, p.power, p.x)), ['Good', 'Poor']);
      throws++;
    }
    frames += s.frame;
    if (s.winner === 0) goodWins++;
  }
  check(goodWins >= games * 0.7, `a skilled regular beats a poor one ${goodWins} of ${games}, ${(frames / games).toFixed(1)} frames a game to ${TARGET}`);
  check(Math.abs(powerTo(THREE + 0.05) * DMAX + AI_X - THREE - 0.05) < 1e-9 && AI_X < HAND_X, 'the regulars know the power for a distance, let go short of the release line');
}

// In the city: the tables, the throw spot, a game against a regular.
const { rmSync } = await import('node:fs');
rmSync('data-smoke/shuffleboard', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, TABLES } = await import('../src/shared/packs');
const room = new Room('SHUF', RULES.citySeed);
room.stop();
const w = room.world;
const bars = w.city.interiors.filter((i) => i.layout === 'barroom');
const boards = w.city.tables.filter((t) => TABLES[t.spec].game === 'shuffleboard');
check(boards.length >= bars.length - 2 && boards.length > 0, `${bars.length} bars, ${boards.length} shuffleboard tables`);
for (const t of boards) {
  const it = w.city.interiors[t.interior!], r = it.room, rect = t.rect;
  const inRoom = (p: { x: number; y: number }) => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1;
  const clear = (p: { x: number; y: number }) => !it.props.some((q) => p.x > q.rect.x0 - 0.2 && p.x < q.rect.x1 + 0.2 && p.y > q.rect.y0 - 0.2 && p.y < q.rect.y1 + 0.2);
  const len = Math.max(rect.x1 - rect.x0, rect.y1 - rect.y0);
  const endOn = Math.abs(Math.cos(t.at.angle)) > 0.99 ? rect.x1 - rect.x0 > rect.y1 - rect.y0 : rect.y1 - rect.y0 > rect.x1 - rect.x0;
  check(inRoom(t.at) && clear(t.at) && inRoom(t.seats[0]) && Math.abs(len - 3.66) < 0.01 && endOn, `${t.name}: you stand at its end facing down it, clear of the furniture; your opponent beside you`);
}
type Msg = { t: string; v?: import('../src/shared/protocol').TableView | null };
const msgs: Msg[] = [];
const pl = room.join('Hank Jr', { send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const view = () => [...msgs].reverse().find((m) => m.t === 'table')?.v ?? null;
const table = boards[0];
const stand = () => { const p = w.peds.get(pl.pid)!; p.body.x = table.at.x; p.body.y = table.at.y; p.body.vx = p.body.vy = 0; };
const send = (m: object) => room.onMessage(pl, { t: 'table', ...m } as never);
w.gameMinutes = 21 * 60;
pl.cash = 1000; pl.bank = 0;
stand(); send({ op: 'sit', table: table.id, n: 40 }); room.tick();
check(view()?.bar?.waiting === true && view()?.game === 'shuffleboard', 'stepping up to the shuffleboard: waiting for a game');
send({ op: 'regular' });
const rng = new Rng(5);
let guard = 0, mine = 0;
while (!view()?.bar?.over && guard++ < 60000) {
  room.tick(); stand();
  const v = view();
  if (!v?.bar || v.bar.busy || v.bar.turn !== v.bar.you || !v.shuffle || v.shuffle.thrown >= 8) continue;
  const s = newShuffle(v.shuffle.first);
  Object.assign(s, { weights: v.shuffle.weights.map(([n, x, y]) => ({ n, x, y, on: true })), turn: v.bar.you, thrown: v.shuffle.thrown, score: [...v.shuffle.score] });
  const p = aiSlide(s, 0.95, () => rng.next());
  if (mine === 0) {
    // Your hand moving your weight shows on the other screens (and only on your turn).
    send({ op: 'hand', n: 400, m: 20 }); room.tick();
    const h = view()?.shuffle?.hand;
    check(!!h && Math.abs(h[0] - 0.4) < 1e-9 && Math.abs(h[1] - 0.02) < 1e-9, `your hand on the weight is sent on: ${JSON.stringify(h)}`);
  }
  send({ op: 'slide', n: Math.round(p.y * 1000), m: Math.round(p.angle * 10000), k: [Math.round(p.power * 1000), Math.round(p.x * 1000)] });
  if (mine === 0) { room.tick(); check(view()?.shuffle?.hand == null, 'thrown: out of your hand'); }
  mine++;
}
const end = view()?.bar;
check(!!end?.over && (end.winner === end.you ? pl.cash === 1040 : pl.cash === 960), `a game with ${end?.names[1]}: ${end?.winner === end?.you ? 'won' : 'lost'} ${view()?.shuffle?.score.join('–')} in ${view()?.shuffle?.frame} frames (${mine} of your throws), cash 1000 → ${pl.cash}`);
check((pl.skills.shuffleboard ?? 0) >= 5 && view()?.bar?.knack?.xp === pl.skills.shuffleboard, `shuffleboard XP from the game: ${pl.skills.shuffleboard}`);
void W;

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
