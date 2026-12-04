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
const { UNIVERSE } = await import('../src/shared/packs');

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
