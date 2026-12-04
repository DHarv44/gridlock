// Headless checks of the hardcore rules (shared/hardcore.ts, server/fate.ts): a character keeps the
// rules it was made with (a browser dropping them doesn't), One Life ends a character at its death
// (memorial recorded, the connection cut, never let in again), a character without it respawns,
// and the host's setting puts everyone under it. `npx tsx scripts/hardcore.ts`
export {};
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/hardcore';
rmSync('data-smoke/hardcore', { recursive: true, force: true });
const { sanitizeCharacter } = await import('../src/server/characters');
const { Room } = await import('../src/server/room');
const { killPed } = await import('../src/server/game/combat/damage');
const { Mode } = await import('../src/shared/protocol');
const { RULES, UNIVERSE } = await import('../src/shared/packs');
const { bust } = await import('../src/server/game/systems/players');
const { GAME_DAY_MS, sentenceDays } = await import('../src/shared/hardcore');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const make = (id: string, name: string, rules?: object) => sanitizeCharacter({ id, universe: UNIVERSE.id, name, look: {}, created: 1, lastPlayed: 1, cash: 800, bank: 0, garage: [], felonies: { robbery: 2 }, crimes: {}, deaths: 0, respect: {}, played: 3000, rules })!;

const room = new Room('HARD', 4242);
room.stop();
const w = room.world;
type Sent = { t: string; [k: string]: unknown };
const join = (c: ReturnType<typeof make>) => {
  const sent: Sent[] = [];
  let closed = false;
  const pl = room.join('x', { send: (s: string) => sent.push(JSON.parse(s)), close: () => { closed = true; room.leave(pl as never); } }, c);
  return { pl, sent, closed: () => closed };
};
/** Dies and lies there until their time's up. */
const die = (pl: Exclude<ReturnType<typeof join>['pl'], string>, by: Parameters<typeof killPed>[2] = null) => {
  killPed(w, w.peds.get(pl.pid)!, by);
  for (let i = 0; i < 400 && w.players.has(pl.id) && pl.mode === Mode.Dead; i++) room.tick();
};

check(make('r1', 'Rules', { oneLife: true, jailTime: 'yes' }).rules?.oneLife === true && !make('r1', 'Rules', { jailTime: 'yes' }).rules, 'rules are cleaned (only true counts)');

// Without One Life: dies, comes back.
const a = join(make('soft01', 'Softy'));
if (typeof a.pl === 'string') throw new Error(a.pl);
die(a.pl);
check(w.players.has(a.pl.id) && a.pl.mode === Mode.Foot && !a.closed(), 'a character without One Life respawns');
room.leave(a.pl);

// One Life: dies for good.
const b = join(make('hard01', 'Hardy', { oneLife: true }));
if (typeof b.pl === 'string') throw new Error(b.pl);
check(b.sent.some((m) => m.t === 'fate' && (m.rules as { oneLife?: boolean })?.oneLife), 'joining sends the rules as the server keeps them');
const npc = [...w.peds.values()].find((p) => !p.player && !p.dead)!;
die(b.pl, npc);
const fate = b.sent.find((m) => m.t === 'fate' && (m.fate as { dead?: unknown })?.dead)?.fate as { dead: { cause: string; days: number; cash: number; felonies: Record<string, number> } } | undefined;
check(!!fate && b.closed() && !w.players.has(b.pl.id), 'a One Life death: the memorial is sent and they\'re out of the game');
check(!!fate && fate.dead.cause.startsWith('Killed by a ') && fate.dead.days === 3 && fate.dead.cash === 800 && fate.dead.felonies.robbery === 2,
  `the memorial: ${fate?.dead.cause}, ${fate?.dead.days} days, $${fate?.dead.cash}, record kept`);
check(b.sent.some((m) => m.t === 'save'), 'their last progress is sent to be saved');
const again = room.join('x', { send: () => {}, close: () => {} }, make('hard01', 'Hardy', { oneLife: true }));
check(typeof again === 'string' && again.includes('dead'), `they can't come back: "${again}"`);
const dropped = room.join('x', { send: () => {}, close: () => {} }, make('hard01', 'Hardy'));
check(typeof dropped === 'string', 'not even with the rules dropped from the browser\'s copy');

// Rules are sticky: made with Jail Time, joined later without it, still under it.
const s1 = join(make('sticky1', 'Sticky', { jailTime: true }));
if (typeof s1.pl === 'string') throw new Error(s1.pl);
room.leave(s1.pl);
const s2 = join(make('sticky1', 'Sticky'));
if (typeof s2.pl === 'string') throw new Error(s2.pl);
check(!!s2.pl.hard?.rules.jailTime, 'rules once recorded stay (a browser dropping them doesn\'t)');
room.leave(s2.pl);

// Jail Time: a bust is a sentence; locked out till it's served, then out at the station's gate.
check(sentenceDays(0, 0) === 1 && sentenceDays(3, 6) === 6 && sentenceDays(6, 100) === 14, 'sentences: a day, a day a star, a day per three felonies, two weeks at most');
const j = join(make('jail01', 'Jailbird', { jailTime: true }));
if (typeof j.pl === 'string') throw new Error(j.pl);
const jp = j.pl, jped = w.peds.get(jp.pid)!;
const keep = jp.garage.length, cashBefore = jp.cash;
jp.wanted = 3; jp.pending = { robbery: 1 };
bust(w, jp, jped);
for (let i = 0; i < 400 && w.players.has(jp.id) && jp.mode === Mode.Busted; i++) room.tick();
const sent = j.sent.find((m) => m.t === 'fate' && (m.fate as { jail?: unknown })?.jail)?.fate as { jail: { until: number; days: number; at: [number, number] } } | undefined;
check(!!sent && j.closed() && !w.players.has(jp.id), 'a Jail Time bust: the sentence is sent and they\'re out of the game');
check(sent?.jail.days === 1 + 3 + 1, `the sentence: 3 stars and 3 felonies is ${sent?.jail.days} days (want 5)`);
check(!!sent && Math.abs(sent.jail.until - Date.now() - 5 * GAME_DAY_MS) < 5000, 'it runs 5 game days of real time');
const save = [...j.sent].reverse().find((m) => m.t === 'save')?.p as { cash: number; garage: number[] } | undefined;
check(!!save && save.garage.length === keep && save.cash === cashBefore - Math.floor(cashBefore * RULES.bustedFine), 'what they own stays theirs; the police take only the fine');
const locked = room.join('x', { send: () => {}, close: () => {} }, make('jail01', 'Jailbird', { jailTime: true }));
check(typeof locked === 'string' && locked.includes('inside until'), `locked out while inside: "${locked}"`);
// Served (the clock moved on): out, at the gate.
const real = Date.now;
Date.now = () => real() + 6 * GAME_DAY_MS;
const out = join(make('jail01', 'Jailbird', { jailTime: true }));
Date.now = real;
if (typeof out.pl === 'string') throw new Error(`not let out: ${out.pl}`);
const op = w.peds.get(out.pl.pid)!;
check(Math.hypot(op.body.x - sent!.jail.at[0], op.body.y - sent!.jail.at[1]) < 4, 'time served: they start at the station\'s gate');
check(out.sent.some((m) => m.t === 'fate' && !(m.fate as { jail?: unknown }).jail), 'and the sentence comes off their card');
room.leave(out.pl);
const next = join(make('jail01', 'Jailbird', { jailTime: true }));
check(typeof next.pl !== 'string', 'struck off for good: in again next time');
if (typeof next.pl !== 'string') room.leave(next.pl);

// A bust without Jail Time: back out of the station as before.
const f = join(make('free01', 'Freebird'));
if (typeof f.pl === 'string') throw new Error(f.pl);
bust(w, f.pl, w.peds.get(f.pl.pid)!);
for (let i = 0; i < 400 && f.pl.mode === Mode.Busted; i++) room.tick();
check(w.players.has(f.pl.id) && f.pl.mode === Mode.Foot && !f.closed(), 'a bust without Jail Time: out again straight away');
room.leave(f.pl);

// The host's setting: everyone's under One Life.
w.settings.oneLife = true;
const c = join(make('plain01', 'Plain'));
if (typeof c.pl === 'string') throw new Error(c.pl);
die(c.pl);
check(c.closed() && !w.players.has(c.pl.id), 'the host\'s One Life ends a character made without it');
check(typeof room.join('x', { send: () => {}, close: () => {} }, make('plain01', 'Plain')) === 'string', 'and they stay dead, whatever the next game\'s rules');
w.settings.oneLife = false;

console.log(failures ? `${failures} FAILED` : 'all ok');
process.exit(failures ? 1 : 0);
