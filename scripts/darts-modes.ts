// Headless checks of the darts modes (shared/games/dartsGame.ts and its modes; server
// systems/barGames.ts, barDarts.ts): each mode's rules on set-up darts (x01 double in and bust,
// cricket closing and scoring and cut-throat, baseball runs and extra innings, killer, the clock and
// its skips, a shanghai, halve-it's halving); regulars play every mode out at one to six players; at
// the board, three players and a regular play for the pot, practice alone costs nothing, and a player
// walking away mid-game leaves the rest playing. `npx tsx scripts/darts-modes.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/darts-modes';
const { aimFor } = await import('../src/shared/games/darts');
const { DARTS_MODES, DARTS_RULES, newDartsGame, throwDart, nextTurn, turnDone, dartsAim } = await import('../src/shared/games/dartsGame');
const { Rng } = await import('../src/shared/rng');
type Mode = import('../src/shared/games/dartsTypes').DartsMode;
type Opt = import('../src/shared/games/dartsTypes').DartsOpt;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const AB = ['A', 'B'], ABC = ['A', 'B', 'C'];
const at = (n: number, mult: number) => aimFor(n, mult);
const hit = (g: ReturnType<typeof newDartsGame>, n: number, mult: number, names = AB) => { const p = at(n, mult); throwDart(g, p.x, p.y, names); };
const miss = (g: ReturnType<typeof newDartsGame>, names = AB) => throwDart(g, 0, 240, names);
const fixed = () => 0.5;

// 301, double in: nothing counts till a double.
{
  const g = newDartsGame('301', ['doubleIn', 'doubleOut'], AB, 0, fixed);
  hit(g, 20, 3); const before = g.score[0];
  hit(g, 20, 2);
  check(before === 301 && g.score[0] === 261, `301 double in: the T20 didn't count, the D20 did (${g.score[0]} left)`);
  const h = newDartsGame('501', [], AB, 0, fixed);
  h.score[0] = 20; h.from = 20; hit(h, 20, 1);
  check(h.winner === 0, `501 without double out: a single 20 on 20 finishes (${h.said})`);
}
// Cricket: three marks closes; past that, points while they're open; cut-throat puts them on the others.
{
  const g = newDartsGame('cricket', [], AB, 0, fixed);
  hit(g, 20, 3); hit(g, 20, 2);
  check(g.marks[0][0] === 3 && g.score[0] === 40, `cricket: T20 closes, D20 scores 40 (${g.said})`);
  const c = newDartsGame('cricket', ['cutThroat'], ABC, 0, fixed);
  hit(c, 19, 3, ABC); hit(c, 19, 3, ABC);
  check(c.score[0] === 0 && c.score[1] === 57 && c.score[2] === 57, `cut-throat: 57 each on B and C (${c.said})`);
  const w = newDartsGame('cricket', [], AB, 0, fixed);
  w.marks[0] = [3, 3, 3, 3, 3, 3, 1]; hit(w, 25, 2);
  check(w.winner === 0, `cricket: closing the bull last, level on points, wins (${w.said})`);
}
// Baseball: runs on the inning's number; level after nine, extra innings on the bull.
{
  const g = newDartsGame('baseball', [], AB, 0, fixed);
  hit(g, 1, 3); hit(g, 1, 1); hit(g, 2, 1);
  check(g.score[0] === 4, `baseball: T1 and a 1 in the first is 4 runs, the 2 doesn't count (${g.said})`);
  for (let t = 0; t < 17; t++) { nextTurn(g, AB); while (!turnDone(g)) miss(g); }
  g.score[1] = 4; nextTurn(g, AB);
  check(g.winner < 0 && !!g.sudden && g.round === 10, `level after nine: extra innings (${g.said})`);
  hit(g, 25, 2); miss(g); miss(g); nextTurn(g, AB); miss(g); miss(g); miss(g); nextTurn(g, AB);
  check(g.winner === 0, `the bullseye in extra innings wins it (${g.said})`);
}
// Killer: your own double makes you a killer; a killer takes lives; the last one standing wins.
{
  const g = newDartsGame('killer', [], AB, 0, fixed);
  const [a, b] = g.num;
  hit(g, b, 2);
  check(g.score[1] === 3, `not a killer yet: hitting their double does nothing (${g.said})`);
  hit(g, a, 2); hit(g, b, 2);
  check(g.flag[0] && g.score[1] === 2, `A's a killer and takes a life off B (${g.said})`);
  g.score[1] = 1; nextTurn(g, AB); miss(g); miss(g); miss(g); nextTurn(g, AB); hit(g, b, 2);
  check(g.winner === 0 && g.out[1], `B's last life: out, A wins (${g.said})`);
}
// Round the clock: in order; skips with doubles and triples; the bull finishes.
{
  const g = newDartsGame('clock', ['skip'], AB, 0, fixed);
  hit(g, 2, 1); hit(g, 1, 3);
  check(g.score[0] === 3, `the clock: a 2 out of turn doesn't count, a triple 1 skips to 4 (${g.said})`);
  g.score[0] = 20; hit(g, 25, 1);
  check(g.winner === 0, `on the bull, the outer bull finishes (${g.said})`);
}
// Shanghai: single, double and triple of the round's number in one turn wins outright.
{
  const g = newDartsGame('shanghai', [], AB, 0, fixed);
  hit(g, 1, 1); hit(g, 1, 2); hit(g, 1, 3);
  check(g.winner === 0 && g.score[0] === 6, `shanghai on the 1s (${g.said})`);
}
// Halve-It: miss the round's target with all three and your score's halved.
{
  const g = newDartsGame('halveit', [], AB, 0, fixed);
  miss(g); hit(g, 20, 3); hit(g, 16, 1);
  check(g.score[0] === 20, `halve-it: no 15s, halved from 40 to 20 (${g.said})`);
  const h = newDartsGame('halveit', [], AB, 0, fixed);
  hit(h, 15, 2); miss(h); miss(h);
  check(h.score[0] === 70, `a D15 in the 15s round: 40 + 30 (${h.said})`);
}
// Regulars play every mode out, one to six players.
for (const mode of DARTS_MODES as Mode[]) {
  const R = DARTS_RULES[mode], out: string[] = [];
  for (const n of [1, 2, 4, 6]) {
    if (n < R.min) continue;
    const names = Array.from({ length: n }, (_, i) => `P${i}`), rng = new Rng(9 + n), rand = () => rng.next();
    const g = newDartsGame(mode, R.defaults as Opt[], names, 0, rand);
    const sp = () => (rand() + rand() + rand() - 1.5) * 16;
    let turns = 0;
    while (g.winner < 0 && turns < 2000) {
      while (!turnDone(g)) { const t = dartsAim(g, g.turn, 0.8), p = aimFor(t.n, t.mult); throwDart(g, p.x + sp(), p.y + sp(), names); }
      nextTurn(g, names);
      turns++;
    }
    out.push(`${n}p ${g.winner >= 0 ? `${turns} turns` : 'UNFINISHED'}`);
    if (g.winner < 0) failures++;
  }
  console.log(`${out.some((o) => o.includes('UNFINISHED')) ? 'FAIL' : 'ok  '} ${R.name}: ${out.join(', ')}`);
}

// At the board: three players and a regular for $50 each; practice alone; walking away mid-game.
const { rmSync } = await import('node:fs');
rmSync('data-smoke/darts-modes', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, TABLES } = await import('../src/shared/packs');
const { DARTS_OPTS } = await import('../src/shared/games/dartsTypes');
const room = new Room('DART', RULES.citySeed);
room.stop();
const w = room.world;
const board = w.city.tables.find((t) => TABLES[t.spec].game === 'darts')!;
type Msg = { t: string; v?: import('../src/shared/protocol').TableView | null };
const join = (name: string) => {
  const msgs: Msg[] = [];
  const pl = room.join(name, { send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  if (typeof pl === 'string') throw new Error(pl);
  return { pl, view: () => [...msgs].reverse().find((m) => m.t === 'table')?.v ?? null };
};
const ps = [join('Ann'), join('Bo'), join('Cy')];
room.stop();
const hold = () => { for (const p of ps) { const d = w.peds.get(p.pl.pid)!; d.body.x = board.at.x; d.body.y = board.at.y; d.body.vx = d.body.vy = 0; } };
const send = (p: (typeof ps)[number], m: object) => room.onMessage(p.pl, { t: 'table', ...m } as never);
const tick = (n = 1) => { for (let i = 0; i < n; i++) { hold(); room.tick(); } };
w.gameMinutes = 21 * 60;
for (const p of ps) { p.pl.cash = 500; p.pl.bank = 0; }
hold();
send(ps[0], { op: 'sit', table: board.id, n: 50, s: 'cricket', k: [DARTS_OPTS.indexOf('cutThroat')] }); tick();
send(ps[1], { op: 'sit', table: board.id }); send(ps[2], { op: 'sit', table: board.id }); tick();
send(ps[0], { op: 'regular' }); tick();
const lobby = ps[2].view()?.bar;
check(lobby?.waiting === true && lobby.names.length === 4 && lobby.variant === 'Cricket (Cut-throat)' && !lobby.host && ps[0].view()?.bar?.host === true,
  `the board gathers: ${lobby?.names.join(', ')} for ${lobby?.variant}; Ann hosts`);
send(ps[1], { op: 'start' }); tick();
check(ps[1].view()?.bar?.waiting === true, 'only the host starts it');
send(ps[0], { op: 'start' }); tick();
check(ps.every((p) => p.pl.cash === 450) && ps[0].view()?.bar?.pot === 200, `started: $50 each in, pot ${ps[0].view()?.bar?.pot}`);
// Cy steps away mid-game (the seat's held), then forfeits; the rest play on.
send(ps[2], { op: 'leave' }); tick();
check(ps[0].view()?.bar?.away?.[2] === true && !ps[0].view()?.darts?.players[2]?.out, 'Cy steps away: still in, the seat held');
send(ps[2], { op: 'forfeit' }); tick();
const mid = ps[0].view();
check(!!mid?.darts?.players[2]?.out && mid.bar?.names[2] === 'Cy (gone)' && !mid.bar.over, `Cy forfeits: out, the game goes on (${mid?.bar?.names.join(', ')})`);
const rng = new Rng(4);
let guard = 0;
while (!ps[0].view()?.bar?.over && guard++ < 80000) {
  tick();
  for (const p of ps.slice(0, 2)) {
    const v = p.view();
    if (!v?.bar || !v.darts || v.bar.busy || v.bar.over || v.bar.turn !== v.bar.you || v.darts.darts.length >= 3 || v.darts.bust) continue;
    const t = aimFor(v.darts.aim[0], v.darts.aim[1]);
    send(p, { op: 'throw', n: Math.round(t.x + (rng.next() - 0.5) * 30), m: Math.round(t.y + (rng.next() - 0.5) * 30) });
  }
}
const end = ps[0].view()?.bar;
const total = ps[0].pl.cash + ps[1].pl.cash;
check(!!end?.over && end.names.length === 3 && (total === 900 + 200 || total === 900), `game over: ${end?.names[end.winner]} wins; Ann ${ps[0].pl.cash}, Bo ${ps[1].pl.cash}, Cy ${ps[2].pl.cash} (the pot ${total > 900 ? 'to a player' : 'to the regular'})`);
// Practice: on your own, for nothing.
send(ps[0], { op: 'leave' }); send(ps[1], { op: 'leave' }); tick();
const cash = ps[0].pl.cash;
send(ps[0], { op: 'sit', table: board.id, n: 50, s: 'clock' }); tick();
send(ps[0], { op: 'start' }); tick();
const pv = ps[0].view();
check(pv?.bar?.practice === true && !pv.bar.waiting && pv.bar.pot === 0 && ps[0].pl.cash === cash, `practice alone: ${pv?.bar?.variant}, nothing staked (cash ${ps[0].pl.cash})`);
send(ps[0], { op: 'sit', table: board.id, n: 50, s: 'killer' }); tick(); send(ps[0], { op: 'start' }); tick();
check(ps[0].view()?.bar?.waiting === true, 'killer on your own won\'t start: it needs two');

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
