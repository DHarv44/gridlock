// Headless check of checking out early (server/checkOut.ts): only a prisoner can; then the character's
// done for good: everyone's told "<name> checked out.", their browser's told to delete the card, and
// as they leave nothing of theirs is left in the game (their places back on the market, their
// profile cleared, no "left" line); no death is counted; they can't come back into a game or be
// started over; every other game clears up after them the next time it opens.
// `npx tsx scripts/check-out.ts`
export {};
import { rmSync } from 'node:fs';
const DATA = 'data-smoke/check-out';
process.env.GRIDLOCK_DATA = DATA;
rmSync(DATA, { recursive: true, force: true });
const { sanitizeCharacter } = await import('../src/server/characters');
const { Room } = await import('../src/server/room');
const { Mode } = await import('../src/shared/protocol');
const { RULES, UNIVERSE } = await import('../src/shared/packs');
const { bust } = await import('../src/server/game/systems/players');
const { fateOf } = await import('../src/server/fate');
const { startOver, startedOverAt } = await import('../src/server/startOver');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

type Sent = { t: string; [k: string]: unknown };
const room = new Room('CHKOUT', RULES.citySeed);
room.stop();
const w = room.world;
const make = (id: string, name: string) => sanitizeCharacter({ id, universe: UNIVERSE.id, name, look: {}, created: 1, lastPlayed: 1, cash: 900, bank: 5000, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {}, rules: { jailTime: true } })!;
const join = (id: string, name: string) => {
  const sent: Sent[] = [];
  const pl = room.join('x', { send: (s: string) => sent.push(JSON.parse(s)), close: () => {} }, make(id, name));
  if (typeof pl === 'string') throw new Error(pl);
  return { pl, sent };
};
const lines = (sent: Sent[]) => sent.filter((m) => m.t === 'msg').map((m) => String(m.text ?? ''));
const tick = (n: number) => { for (let i = 0; i < n; i++) room.tick(); };

const a = join('outA', 'Alice Price'), b = join('outB', 'Bruno Hale');
const key = a.pl.ownerKey, prop = 0;
room.econ.owners.set(prop, key);

// Not a prisoner: nothing happens.
room.onMessage(b.pl, { t: 'checkOut' });
check(!b.pl.gone && !fateOf('outB').gone, 'a free player can\'t check out');

// A's sent down, then checks out.
a.pl.wanted = 2; a.pl.pending = { assault: 1 };
bust(w, a.pl, w.peds.get(a.pl.pid)!);
for (let i = 0; i < 400 && a.pl.mode === Mode.Busted; i++) room.tick();
check(!!a.pl.jailed, 'Alice is inside');
const deaths0 = a.pl.deaths, frags0 = b.pl.frags;
let closed = false;
a.pl.close = () => { closed = true; };
b.sent.length = 0;
room.onMessage(a.pl, { t: 'checkOut' });
tick(2);
const fate = a.sent.find((m) => m.t === 'fate' && (m.fate as { gone?: unknown })?.gone);
check(!!fate, 'her browser is told she\'s gone (it deletes the card)');
check(closed, 'and her connection is closed');
check(lines(b.sent).includes('Alice Price checked out.'), `everyone's told: "${lines(b.sent).find((t) => t.includes('checked out')) ?? 'nothing'}"`);
check(!!fateOf('outA').gone && !fateOf('outA').jail, 'kept on the server: gone, the sentence off');
check(startedOverAt('outA') === a.pl.gone, 'marked started over (every game clears up after her)');

// She leaves (the closed connection): nothing of hers stays.
b.sent.length = 0;
room.leave(a.pl);
tick(2);
check(!w.players.has(a.pl.id) && !w.peds.has(a.pl.pid), 'out of the game, her body too');
check(!room.econ.owners.has(prop), 'her place back on the market');
const p = room['profiles'][key];
check(!!p && p.cash === RULES.startCash && !p.garage.length && !p.owned.length && p.reset === a.pl.gone, 'her profile here cleared');
check(!lines(b.sent).some((t) => t.includes('left')), 'no "left" line after it');
check(a.pl.deaths === deaths0 && (p?.deaths ?? 0) === 0 && b.pl.frags === frags0, 'no death counted, nobody credited');

// Gone for good.
const back = room.join('x', { send: () => {}, close: () => {} }, make('outA', 'Alice Price'));
check(typeof back === 'string' && back.includes('checked out'), `turned away at the door: "${typeof back === 'string' ? back : 'let in'}"`);
check((startOver('outA', UNIVERSE.id) ?? '').includes('checked out'), 'and can\'t be started over');

console.log(failures ? `${failures} FAILED` : 'all ok');
process.exit(failures ? 1 : 0);
