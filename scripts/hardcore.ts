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
const { CHARACTER_LOOKS, RULES, SERVICES, UNARMED, UNIVERSE, weaponIndex } = await import('../src/shared/packs');
const { bust } = await import('../src/server/game/systems/players');
const { giveUp } = await import('../src/server/game/systems/revive');
const { GAME_DAY_MS, sentenceDays, uniformLook } = await import('../src/shared/hardcore');
const { jailsIn } = await import('../src/server/game/systems/jail');
const { giveGun } = await import('../src/server/game/items/gearGuns');
const { saveGear } = await import('../src/server/game/items/gearSave');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const make = (id: string, name: string, rules?: object) => sanitizeCharacter({ id, universe: UNIVERSE.id, name, look: {}, created: 1, lastPlayed: 1, cash: 800, bank: 0, garage: [], felonies: { robbery: 2 }, crimes: {}, deaths: 0, respect: {}, played: 3000, rules })!;

const room = new Room('HARD', RULES.citySeed);
room.stop();
const w = room.world;
type Sent = { t: string; [k: string]: unknown };
const join = (c: ReturnType<typeof make>) => {
  const sent: Sent[] = [];
  let closed = false;
  const pl = room.join('x', { send: (s: string) => sent.push(JSON.parse(s)), close: () => { closed = true; room.leave(pl as never); } }, c);
  return { pl, sent, closed: () => closed };
};
/** Dies (down, and nobody comes: systems/revive.ts, scripts/revive.ts) and lies there until their time's up. */
const die = (pl: Exclude<ReturnType<typeof join>['pl'], string>, by: Parameters<typeof killPed>[2] = null) => {
  killPed(w, w.peds.get(pl.pid)!, by);
  giveUp(w, pl);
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

// Jail Time: a bust is a sentence, served in a cell of the county jail in its uniform, what they
// carry held at the desk; back in the cell when they come back; out at the gate when it's served.
check(sentenceDays(0, 0) === 1 && sentenceDays(3, 6) === 6 && sentenceDays(6, 100) === 14, 'sentences: a day, a day a star, a day per three felonies, two weeks at most');
const jails = jailsIn(w);
check(jails.length > 0, `this town keeps prisoners (${jails.length} places)`);
const cellOf = (x: number, y: number) => { for (const k of jails) { const c = w.city.interiors[k].cells!.findIndex((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1); if (c >= 0) return { k, c }; } return null; };
const j = join(make('jail01', 'Jailbird', { jailTime: true }));
if (typeof j.pl === 'string') throw new Error(j.pl);
const jp = j.pl, jped = w.peds.get(jp.pid)!;
giveGun(jp.gear, jped, weaponIndex('pistol'), 30, true);
const own = JSON.stringify(saveGear(jp.gear)), ownLook = { ...jp.look! };
const keep = jp.garage.length, cashBefore = jp.cash;
jp.wanted = 3; jp.pending = { robbery: 1 };
bust(w, jp, jped);
for (let i = 0; i < 400 && jp.mode === Mode.Busted; i++) room.tick();
const sent = j.sent.find((m) => m.t === 'fate' && (m.fate as { jail?: unknown })?.jail)?.fate as { jail: { until: number; days: number; at: [number, number]; cell: number } } | undefined;
check(!!sent && w.players.has(jp.id) && !j.closed(), 'a Jail Time bust: the sentence is sent, and they stay in the game');
check(sent?.jail.days === 1 + 3 + 1, `the sentence: 3 stars and 3 felonies is ${sent?.jail.days} days (want 5)`);
check(!!sent && Math.abs(sent.jail.until - Date.now() - 5 * GAME_DAY_MS) < 5000, 'it runs 5 game days of real time');
const inCell = () => { const p = w.peds.get(jp.pid)!; return cellOf(p.body.x, p.body.y); };
const here = inCell();
check(!!here && SERVICES[w.city.interiors[here.k].place.spec].verb === 'jail', 'they\'re in a cell of the county jail');
const kit = SERVICES[w.city.interiors[here!.k].place.spec].jail!.uniform;
const uniform = uniformLook(ownLook, kit);
check(JSON.stringify(jp.look) === JSON.stringify(uniform) && CHARACTER_LOOKS.topColor[jp.look!.topColor] === kit?.topColor, 'wearing the receiving facility\'s uniform');
const held = saveGear(jp.gear);
check(!Object.keys(held.slots ?? {}).length && !(held.pockets ?? []).flat().length && w.peds.get(jp.pid)!.weapons.every((h) => h.w === UNARMED), 'with nothing on them, bare hands');
for (let i = 0; i < 300; i++) room.tick(); // they can't walk out (the cells are locked: scripts/jail.ts); still there after a while
check(!!inCell(), 'still in the cell a while later');
const save = [...j.sent].reverse().find((m) => m.t === 'save')?.p as { cash: number; garage: number[]; gear: unknown } | undefined;
check(!!save && save.garage.length === keep && save.cash === cashBefore - Math.floor(cashBefore * RULES.bustedFine), 'what they own stays theirs; the police take only the fine');
check(JSON.stringify(save?.gear) === own, 'what they carried is saved as theirs (held at the desk)');
// Leave and come back while inside: the same cell, the same uniform.
room.leave(jp);
const back = join(make('jail01', 'Jailbird', { jailTime: true }));
if (typeof back.pl === 'string') throw new Error(`not let back in: ${back.pl}`);
const bp = back.pl, bpos = w.peds.get(bp.pid)!.body, there = cellOf(bpos.x, bpos.y);
check(!!there && there.k === here?.k && there.c === sent?.jail.cell && JSON.stringify(bp.look) === JSON.stringify(uniform), 'coming back while inside: in their cell again, in uniform');
// (Every join tops up the start kit, docs/INVENTORY.md: it goes to the desk with the rest.)
const atDesk = JSON.stringify(saveGear(bp.jailed!.custody));
// Served while they're on: out of the gate, their things and clothes back, off their card.
const real = Date.now;
Date.now = () => real() + 6 * GAME_DAY_MS;
for (let i = 0; i < 40; i++) room.tick();
Date.now = real;
const op = w.peds.get(bp.pid)!;
check(!bp.jailed && Math.hypot(op.body.x - sent!.jail.at[0], op.body.y - sent!.jail.at[1]) < 2.5, 'time served: they walk out of the jail\'s gate');
check(JSON.stringify(saveGear(bp.gear)) === atDesk && JSON.stringify(bp.look) === JSON.stringify(ownLook) && w.peds.get(bp.pid)!.weapons.some((h) => h.w === weaponIndex('pistol')), 'with their things and their own clothes back');
check(back.sent.some((m) => m.t === 'fate' && !(m.fate as { jail?: unknown }).jail), 'and the sentence comes off their card');
room.leave(bp);
const next = join(make('jail01', 'Jailbird', { jailTime: true }));
check(typeof next.pl !== 'string' && !next.pl.jailed, 'struck off for good: free next time');
if (typeof next.pl !== 'string') room.leave(next.pl);
// Served while away: they come back at the gate.
const k2 = join(make('jail02', 'Lifer', { jailTime: true }));
if (typeof k2.pl === 'string') throw new Error(k2.pl);
bust(w, k2.pl, w.peds.get(k2.pl.pid)!);
for (let i = 0; i < 400 && k2.pl.mode === Mode.Busted; i++) room.tick();
const gate = (k2.sent.find((m) => m.t === 'fate' && (m.fate as { jail?: unknown })?.jail)?.fate as { jail: { at: [number, number] } }).jail.at;
room.leave(k2.pl);
Date.now = () => real() + 3 * GAME_DAY_MS;
const k3 = join(make('jail02', 'Lifer', { jailTime: true }));
Date.now = real;
if (typeof k3.pl === 'string') throw new Error(k3.pl);
const kp = w.peds.get(k3.pl.pid)!;
check(!k3.pl.jailed && Math.hypot(kp.body.x - gate[0], kp.body.y - gate[1]) < 4, 'served while away: they start at the gate');
room.leave(k3.pl);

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
