// Headless checks of the pool rules and english (shared/games/pool.ts, eightBall.ts, nineBall.ts,
// poolAi.ts): side spin off a cushion, draw and follow; eight-ball's break (legal, illegal, the 8 on it,
// a scratch on it), the kitchen, the open table, the called 8; nine-ball's rack, lowest ball first, the
// 9 on the break and on a combination, a 9 down on a foul, the push out, three fouls; regulars play
// nine-ball out. `npx tsx scripts/pool-rules.ts`
export {};
const { simulate, strike, rack, R, W, HEAD_X, FOOT_X } = await import('../src/shared/games/pool');
type Ball = import('../src/shared/games/pool').Ball;
type ShotEvents = import('../src/shared/games/pool').ShotEvents;
const { newPoolGame } = await import('../src/shared/games/poolRules');
const { POOL_RULES, newPool } = await import('../src/shared/games/poolGames');
const { choosePush } = await import('../src/shared/games/nineBall');
const { aiShot, aiPlace, aiTakes } = await import('../src/shared/games/poolAi');
const { Rng } = await import('../src/shared/rng');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const EIGHT = POOL_RULES['8ball'], NINE = POOL_RULES['9ball'], AB: [string, string] = ['A', 'B'];
const ev = (o: Partial<ShotEvents>): ShotEvents => ({ first: 1, potted: [], pockets: [], railAfter: true, railed: [], cueReach: 0, time: 1, ...o, ...(o.potted && !o.pockets ? { pockets: o.potted.map(() => 5) } : {}) });
const cueAt = (x: number, y: number): Ball => ({ n: 0, x, y, on: true });

// English: straight up the table into the cushion, the cue ball comes back where it went (none), to
// the shooter's right (right english), to their left (left).
{
  const off = (side: number) => { const b = [cueAt(0.4, 0.3)]; simulate(b, strike(-Math.PI / 2, 0.35, 0, side)); return b[0].x - 0.4; };
  const [none, right, left] = [off(0), off(1), off(-1)];
  check(Math.abs(none) < 0.01 && right > 0.08 && left < -0.08, `english off the cushion: none ${none.toFixed(3)}, right ${right.toFixed(2)}, left ${left.toFixed(2)} m across`);
  // Draw, stun, follow into a full ball.
  const after = (spin: number) => { const b = [cueAt(-0.45, 0), { n: 3, x: 0, y: 0, on: true }]; simulate(b, strike(0, 0.3, spin)); return b[0].x; };
  const [draw, stun, follow] = [after(-1), after(0), after(1)];
  check(draw < -0.2 && follow > 0.1 && stun > draw && stun < follow, `draw comes back to ${draw.toFixed(2)}, stun stops at ${stun.toFixed(2)}, follow runs on to ${follow.toFixed(2)}`);
}

// Eight-ball's break.
{
  const rng = new Rng(5), soft = newPool('8ball', () => rng.next(), 0);
  EIGHT.afterShot(soft, simulate(soft.balls, strike(0, 0.04, 0)), AB);
  check(soft.rerack && soft.breakShot && soft.turn === 1 && soft.hand === 'kitchen', `a soft break: ${soft.said}`);
  const s = newPool('8ball', () => 0.5, 0), eight = s.balls.find((b) => b.n === 8)!;
  eight.on = false;
  EIGHT.afterShot(s, ev({ potted: [8], railed: [1, 2, 3] }), AB);
  check(s.turn === 0 && eight.on && Math.abs(eight.y) < 1e-9 && s.winner < 0, `the 8 on the break: ${s.said}`);
  const t = newPool('8ball', () => 0.5, 0);
  t.balls[0].on = false;
  EIGHT.afterShot(t, ev({ potted: [0, 3], railed: [1, 2, 4, 5] }), AB);
  check(t.turn === 1 && t.hand === 'kitchen' && !t.groups[0], `a scratch on the break: ${t.said}`);
  // From the kitchen at a ball behind the line, without leaving it: a foul.
  t.balls.find((b) => b.n === 5)!.x = HEAD_X - 0.3;
  EIGHT.afterShot(t, ev({ first: 5, cueReach: HEAD_X - 0.2 }), AB);
  check(t.turn === 0 && (t.hand as string) === 'anywhere', `shooting into the kitchen: ${t.said}`);
}
// The open table, the 8 called.
{
  const s = newPoolGame('8ball', [cueAt(-0.5, 0), { n: 3, x: 0, y: 0, on: true }, { n: 11, x: 0.4, y: 0.2, on: true }, { n: 8, x: 0.5, y: -0.2, on: true }, { n: 12, x: -0.6, y: 0.3, on: true }], 0);
  s.breakShot = false; s.hand = '';
  EIGHT.afterShot(s, ev({ first: 8 }), AB);
  check(s.turn === 1 && (s.hand as string) === 'anywhere', `the 8 first on an open table: ${s.said}`);
  s.balls[2].on = false;
  EIGHT.afterShot(s, ev({ first: 11, potted: [11] }), AB);
  check(s.groups[1] === 'stripes' && s.groups[0] === 'solids' && s.turn === 1 && !EIGHT.mustCall(s), `a stripe down: ${s.said}`);
  s.balls[1].on = false; s.turn = 0;
  check(EIGHT.mustCall(s), 'solids cleared: the 8 has to be called');
  const won = { ...s, balls: s.balls.map((b) => ({ ...b })) }, lost = { ...s, balls: s.balls.map((b) => ({ ...b })) };
  won.balls[3].on = lost.balls[3].on = false;
  EIGHT.afterShot(won, ev({ first: 8, potted: [8], pockets: [2] }), AB, { pocket: 2 });
  EIGHT.afterShot(lost, ev({ first: 8, potted: [8], pockets: [2] }), AB, { pocket: 5 });
  check(won.winner === 0 && lost.winner === 1, `the 8 in the called pocket: "${won.said}"; in another: "${lost.said}"`);
}

// Nine-ball's rack and rules.
{
  const s = newPool('9ball', () => 0.3, 0), at = (n: number) => s.balls.find((b) => b.n === n)!;
  const rows = R * Math.sqrt(3) + 0.0004;
  check(s.balls.length === 10 && at(1).x === FOOT_X && Math.abs(at(9).x - (FOOT_X + 2 * rows)) < 1e-9 && at(9).y === 0, 'the diamond: the 1 on the spot, the 9 in the middle');
  const brk = (o: Partial<ShotEvents>) => { const g = newPool('9ball', () => 0.3, 0); for (const n of o.potted ?? []) g.balls.find((b) => b.n === n)!.on = false; NINE.afterShot(g, ev(o), AB); return g; };
  check(brk({ first: 1, potted: [9], railed: [2, 3] }).winner === 0, 'the 9 on the break wins');
  const bad = brk({ first: 1, railed: [2, 3] });
  check(bad.turn === 1 && bad.hand === 'anywhere' && bad.push === 'may', `a break with too few to the cushion: ${bad.said}`);
  const ok = brk({ first: 1, potted: [4], railed: [2] });
  check(ok.turn === 0 && ok.push === 'may', `a ball down on the break: ${ok.said}`);
  // A push out: any shot, the other side hands it back.
  const pushed = { ...ok, balls: ok.balls.map((b) => ({ ...b })) };
  NINE.afterShot(pushed, ev({ first: -1, railAfter: false }), AB, { push: true });
  check(pushed.turn === 1 && pushed.push === 'choose' && !pushed.hand, `a push out: ${pushed.said}`);
  choosePush(pushed, false, AB);
  check(pushed.turn === 0 && !pushed.push, `handed back: ${pushed.said}`);
  // Wrong ball first; a 9 down on it is spotted; three in a row lose.
  ok.push = '';
  at(9).on = true;
  const g = ok, nine = g.balls.find((b) => b.n === 9)!;
  nine.on = false;
  NINE.afterShot(g, ev({ first: 5, potted: [9] }), AB);
  check(g.turn === 1 && g.hand === 'anywhere' && nine.on && g.winner < 0, `the 5 before the 1, the 9 down: ${g.said}`);
  g.turn = 0; NINE.afterShot(g, ev({ first: -1 }), AB);
  g.turn = 0; NINE.afterShot(g, ev({ first: -1 }), AB);
  check(g.winner === 1, `three fouls: ${g.said}`);
  // A combination: the 1 into the 9.
  const c = newPoolGame('9ball', [cueAt(-0.5, 0), { n: 1, x: 0, y: 0, on: true }, { n: 9, x: 0.3, y: 0, on: false }], 0);
  c.breakShot = false;
  NINE.afterShot(c, ev({ first: 1, potted: [9] }), AB);
  check(c.winner === 0, `the 1 into the 9: ${c.said}`);
}

// Two regulars play nine-ball out: every game finishes; the hustler wins most.
{
  let hustler = 0, shots = 0, unfinished = 0, pushes = 0;
  const games = 10;
  for (let k = 0; k < games; k++) {
    const rng = new Rng(300 + k), rand = () => rng.next();
    const s = newPool('9ball', rand, k % 2), skill = [0.95, 0.15];
    let n = 0;
    for (; n < 300 && s.winner < 0; n++) {
      if (s.push === 'choose') { choosePush(s, aiTakes(s), AB); pushes++; continue; }
      if (s.hand) { const at = aiPlace(s, rand), cue = s.balls.find((b) => b.n === 0)!; cue.x = at.x; cue.y = at.y; cue.on = true; }
      const p = aiShot(s, skill[s.turn], rand);
      NINE.afterShot(s, simulate(s.balls, strike(p.angle, p.power, p.spin, p.side)), AB);
    }
    shots += n;
    if (s.winner < 0) unfinished++;
    if (s.winner === 0) hustler++;
  }
  check(!unfinished && hustler >= games * 0.6, `nine-ball regulars: the hustler wins ${hustler} of ${games}, ${(shots / games).toFixed(0)} shots a game${unfinished ? `, ${unfinished} unfinished` : ''}`);
}
void W; void rack;

// Skill: levels from XP, a cue from the pawn shop counts as levels more; the guide reads further and
// the english goes further off center with them; darts sway less and the meter slows.
{
  const { knackOf, poolGuide, poolSpin, dartsSway, dartsMeter, skillXpFor, skillLevel } = await import('../src/shared/games/barSkill');
  const { ITEMS } = await import('../src/shared/packs');
  const idx = (id: string) => ITEMS.findIndex((i) => i.id === id);
  check(skillLevel(0) === 1 && skillLevel(skillXpFor(3)) === 3 && skillLevel(skillXpFor(3) - 1) === 2, `levels: 2 at ${skillXpFor(2)} XP, 3 at ${skillXpFor(3)}, 10 at ${skillXpFor(10)}`);
  const sold = ['cue_maple', 'cue_inlaid', 'cue_carbon', 'darts_brass', 'darts_tungsten', 'darts_pro'].filter((id) => ITEMS[idx(id)]?.sold?.includes('verb:pawnshop'));
  check(sold.length === 6, `the pawn shops sell ${sold.length} cues and darts`);
  const raw = knackOf('pool', 0, []), cued = knackOf('pool', 0, [idx('cue_maple'), idx('cue_carbon'), idx('darts_pro')]), pro = knackOf('pool', skillXpFor(10), []);
  const [g1, g2, g10] = [poolGuide(raw), poolGuide(cued), poolGuide(pro)];
  check(cued.gear === 'Carbon-fiber cue' && g1.bounces === 0 && g1.after < 0.2 && g2.after > g1.after && g2.bounces === 0 && g2.after < 0.5 && g10.bounces === 3 && g10.after > 2,
    `the guide: level 1 reads ${g1.after} m and ${g1.bounces} cushions; with a carbon cue ${g2.after.toFixed(2)} m, ${g2.bounces}; level 10 ${g10.after.toFixed(1)} m, ${g10.bounces}`);
  check(poolSpin(raw) < poolSpin(cued) && poolSpin(pro) <= 1, `english: ${poolSpin(raw)} of the face at level 1, ${poolSpin(cued).toFixed(2)} with the cue, ${poolSpin(pro).toFixed(2)} at 10`);
  const d1 = knackOf('darts', 0, []), d2 = knackOf('darts', skillXpFor(6), [idx('darts_tungsten')]);
  check(dartsSway(d2) < dartsSway(d1) && dartsMeter(d2) < dartsMeter(d1), `darts: sway ${dartsSway(d1)} → ${dartsSway(d2).toFixed(1)} mm, meter ${dartsMeter(d1)} → ${dartsMeter(d2).toFixed(2)} sweeps/s`);
}
// The guide is the shot: what it says the object ball does, it does.
{
  const { trace } = await import('../src/client/hud/poolGuide');
  const { knackOf, skillXpFor } = await import('../src/shared/games/barSkill');
  const rows: [number, number, number][] = [[0, -0.5, 0.1], [5, 0.1, 0.05], [9, 0.6, -0.3]];
  const aim = Math.atan2(0.05 - 0.1, 0.1 - 2 * R - -0.5), t = trace(rows, aim, 0.5, 0.3, 0.4, knackOf('pool', skillXpFor(10), []));
  const balls = rows.map(([n, x, y]) => ({ n, x, y, on: true }));
  const real = simulate(balls, strike(aim, 0.5, 0.3, 0.4));
  const five = balls.find((b) => b.n === 5)!, end = t?.objAfter[t.objAfter.length - 1];
  const close = !!end && (real.potted.includes(5) ? t!.drops.length > 0 : Math.hypot(end[0] - five.x, end[1] - five.y) < 0.02);
  check(t?.hit === 5 && close, `the level-10 guide ends the 5 where the shot does (${real.potted.includes(5) ? 'in a pocket' : `${five.x.toFixed(2)}, ${five.y.toFixed(2)}`})`);
}
// Nothing leaves the table: a ball through a corner's mouth near the jaw (past the line of the short
// cushion, wide of the pocket's middle) drops in that corner, and the 8 in it, called, wins.
{
  const b: Ball[] = [cueAt(0.9, 0.42)];
  const e = simulate(b, strike(0, 0.3, 0, 0));
  check(e.potted.includes(0) && e.pockets[0] === 5, `a ball through the corner's mouth by the jaw drops in that corner (pocket ${e.pockets[0]})`);
  let off = 0, n = 0, seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let k = 0; k < 4000; k++) {
    const r = [cueAt((rnd() - 0.5) * 1.88, (rnd() - 0.5) * 0.89)];
    const ev2 = simulate(r, strike(rnd() * Math.PI * 2, 0.1 + rnd() * 0.8, 0, 0));
    n += ev2.potted.length; off += ev2.pockets.filter((p) => p < 0 || p > 5).length;
  }
  check(off === 0 && n > 500, `4000 random rolls: ${n} dropped, every one in a pocket (${off} elsewhere)`);
  const s = newPoolGame('8ball', [cueAt(0.5, 0.3), { n: 8, x: 0.94, y: 0.43, on: true }, { n: 12, x: -0.5, y: 0, on: true }], 0);
  s.breakShot = false; s.hand = ''; s.groups = ['solids', 'stripes'];
  const ballsNow = s.balls.map((q) => ({ ...q }));
  const ang = Math.atan2(0.43 - 0.3, 0.94 - 0.5);
  const shot = simulate(ballsNow, strike(ang, 0.35, 0, 0));
  s.balls = ballsNow;
  EIGHT.afterShot(s, shot, AB, { pocket: shot.pockets[shot.potted.indexOf(8)] });
  check(shot.potted.includes(8) && s.winner === 0, `the 8 into a corner on the last shot wins it: "${s.said}"`);
}
// The aim's line is smooth: a thin cut swept a hair at a time moves the ghost ball and the object
// ball's line a little each time, never in jumps (the hit is where they touched, not where a step left them).
{
  const base = Math.atan2(0.05 + 2 * R * 0.95, 0.5);
  let prevG: [number, number] | null = null, prevD = 0, worstG = 0, worstD = 0;
  for (let k = 0; k < 200; k++) {
    const balls: Ball[] = [cueAt(-0.5, 0), { n: 3, x: 0, y: 0.05, on: true }];
    let g: [number, number] | null = null, dir = 0;
    simulate(balls, strike(base - k * 0.00002, 0.4, 0, 0), undefined, (kind, _s, _t, at) => {
      if (kind !== 'ball' || g) return;
      const c = at.find((q) => q[0] === 0)!, o = at.find((q) => q[0] === 3)!;
      g = [c[1], c[2]]; dir = Math.atan2(o[2] - c[2], o[1] - c[1]);
    }, 2);
    if (!g) continue;
    const gg = g as [number, number];
    if (prevG) { worstG = Math.max(worstG, Math.hypot(gg[0] - prevG[0], gg[1] - prevG[1])); worstD = Math.max(worstD, Math.abs(dir - prevD)); }
    prevG = gg; prevD = dir;
  }
  check(worstG < 0.0002 && worstD < 0.002, `thin cut swept by 0.001°: the ghost moves at most ${(worstG * 1000).toFixed(3)} mm, the object ball's line ${(worstD * 180 / Math.PI).toFixed(3)}° a step`);
}

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
