// Headless check that a Jail Time sentence outlives the server (server/fate.ts admit, characters.ts
// sanitizeCharacter): busted with gear on them, the server's files wiped (a new deploy), a fresh room,
// and the character rejoins with the save its browser kept. Still inside, in uniform, nothing on them,
// the same time left and the same charges; a tampered save is held to the longest sentence; out at
// the end with their clothes and every held thing back, once. `npx tsx scripts/jail-restart.ts`
export {};
import { rmSync } from 'node:fs';
const DATA = 'data-smoke/jail-restart';
process.env.GRIDLOCK_DATA = DATA;
rmSync(DATA, { recursive: true, force: true });
const { sanitizeCharacter } = await import('../src/server/characters');
const { Room } = await import('../src/server/room');
const { Mode } = await import('../src/shared/protocol');
const { RULES, SERVICES, UNARMED, UNIVERSE, weaponIndex } = await import('../src/shared/packs');
const { bust } = await import('../src/server/game/systems/players');
const { GAME_DAY_MS, MAX_SENTENCE, chargeLines, uniformLook } = await import('../src/shared/hardcore');
const { jailsIn } = await import('../src/server/game/systems/jail');
const { giveGun } = await import('../src/server/game/items/gearGuns');
const { saveGear } = await import('../src/server/game/items/gearSave');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

type Sent = { t: string; [k: string]: unknown };
type Jail = { until: number; days: number; at: [number, number]; jail: number; cell: number; charges: Record<string, number>; stars: number };
/** The character as the browser keeps it (lobby/characterStore.ts): what it was made as, every 'save'
 *  and 'fate' the server sent applied in order, round-tripped through JSON like local storage. */
let browser: Record<string, unknown> = { id: 'jr01', universe: UNIVERSE.id, name: 'Jailbird', look: {}, created: 1, lastPlayed: 1, cash: 500, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {}, rules: { jailTime: true } };
const keep = (sent: Sent[]) => {
  for (const m of sent) {
    if (m.t === 'save') browser = { ...browser, ...(m.p as object) };
    if (m.t === 'fate') { const f = m.fate as { jail?: Jail; dead?: unknown }; if (f?.jail || f?.dead) browser.fate = f; else delete browser.fate; }
  }
  sent.length = 0;
  browser = JSON.parse(JSON.stringify(browser));
};

let room = new Room('JAIL', RULES.citySeed);
room.stop();
const join = (c: unknown = browser) => {
  const sent: Sent[] = [];
  const pl = room.join('x', { send: (s: string) => sent.push(JSON.parse(s)), close: () => {} }, sanitizeCharacter(c)!);
  if (typeof pl === 'string') throw new Error(`not let in: ${pl}`);
  return { pl, sent };
};
const w = () => room.world;
const cellOf = (x: number, y: number) => {
  for (const k of jailsIn(w())) { const c = w().city.interiors[k].cells!.findIndex((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1); if (c >= 0) return { k, c }; }
  return null;
};
/** Pistols in a saved kit (a gun saves as `{ g: id, ... }`: items/gearSave.ts). */
const pistols = (g: ReturnType<typeof saveGear>) => JSON.stringify(g).split('"g":"pistol"').length - 1;

// Busted with a pistol on them and charges to answer for.
const a = join();
const ped = w().peds.get(a.pl.pid)!;
giveGun(a.pl.gear, ped, weaponIndex('pistol'), 30, true);
const ownLook = { ...a.pl.look! };
const carried = JSON.stringify(saveGear(a.pl.gear));
a.pl.wanted = 2; a.pl.pending = { assault: 2, robbery: 1 };
bust(w(), a.pl, ped);
for (let i = 0; i < 400 && a.pl.mode === Mode.Busted; i++) room.tick();
const sentence = (a.sent.find((m) => m.t === 'fate' && (m.fate as { jail?: unknown })?.jail)?.fate as { jail: Jail } | undefined)?.jail;
check(!!sentence && !!a.pl.jailed, 'busted under Jail Time: inside');
check(sentence?.charges.assault === 2 && sentence?.charges.robbery === 1 && sentence?.stars === 2, `the sentence carries this bust's charges: ${JSON.stringify(sentence?.charges)} at ${sentence?.stars} stars`);
check(chargeLines(sentence?.charges).map((c) => `${c.label} ×${c.n}`).join(', ').length > 0, `the charge sheet reads: ${chargeLines(sentence?.charges).map((c) => `${c.label} ×${c.n}`).join(', ')}`);
keep(a.sent);
check(JSON.stringify((browser.gear)) === carried && !!(browser.fate as { jail?: Jail })?.jail, 'the browser keeps the sentence and what they carried (held at the desk)');
const uniform = JSON.stringify(a.pl.look);
check(uniform !== JSON.stringify(ownLook), 'in uniform');

// A new deploy: the server's files gone, a fresh room, and the browser's save brought back.
room.leave(a.pl);
room = new Room('JAIL', RULES.citySeed);
room.stop();
rmSync(DATA, { recursive: true, force: true });
const b = join();
const bp = b.pl, bped = w().peds.get(bp.pid)!;
const there = cellOf(bped.body.x, bped.body.y);
check(!!bp.jailed && !!there && SERVICES[w().city.interiors[there.k].place.spec].jail !== undefined, 'after the restart: still inside, in a cell');
check(JSON.stringify(bp.look) === JSON.stringify(uniformLook(ownLook, SERVICES[w().city.interiors[there?.k ?? 0].place.spec].jail?.uniform)), 'still in uniform');
const onThem = saveGear(bp.gear);
check(!Object.keys(onThem.slots ?? {}).length && !(onThem.pockets ?? []).flat().length && bped.weapons.every((h) => h.w === UNARMED), 'with nothing on them');
check(bp.jailed?.until === sentence?.until, 'the time left goes on from where it was (not started again, not dropped)');
const rejoined = (b.sent.find((m) => m.t === 'fate')?.fate as { jail?: Jail } | undefined)?.jail;
check(rejoined?.charges.assault === 2 && rejoined?.days === sentence?.days, 'the charge sheet comes back with it');
check(pistols(saveGear(bp.jailed!.custody)) === 1, 'the pistol is held at the desk, once');
keep(b.sent);

// The server's file now decides: a browser that drops the sentence doesn't walk out.
room.leave(bp);
const dropped = { ...browser }; delete dropped.fate;
const c = join(dropped);
check(!!c.pl.jailed, 'a save with the sentence dropped is still inside (the server kept it again)');
keep(c.sent); // (the server sends the sentence back to the browser)
check(!!(browser.fate as { jail?: Jail })?.jail, 'and its sentence is on the browser\'s card again');
room.leave(c.pl);

// A tampered save on a wiped server: held to the longest sentence from now; unknown charges dropped.
rmSync(DATA, { recursive: true, force: true });
const forged = sanitizeCharacter({ ...browser, id: 'jr02', fate: { jail: { until: Date.now() + 365 * GAME_DAY_MS, days: 99, charges: { robbery: 'lots', made_up: 4, assault: 3 } } } });
const fj = forged?.fate?.jail;
check(!!fj && fj.until <= Date.now() + MAX_SENTENCE * GAME_DAY_MS && fj.days === MAX_SENTENCE && fj.charges?.assault === 3 && !('made_up' in (fj.charges ?? {})) && !('robbery' in (fj.charges ?? {})), 'a forged sentence is cleaned');
check(sanitizeCharacter({ ...browser, id: 'jr03', fate: { jail: { until: 'soon' } } })?.fate === undefined, 'nonsense isn\'t a sentence');

// Time served on the new server while they're on: their clothes and everything held back, once.
rmSync(DATA, { recursive: true, force: true });
const d = join();
const desk = JSON.stringify(saveGear(d.pl.jailed!.custody));
const real = Date.now;
Date.now = () => real() + (MAX_SENTENCE + 1) * GAME_DAY_MS;
for (let i = 0; i < 40; i++) room.tick();
Date.now = real;
const dped = w().peds.get(d.pl.pid)!;
check(!d.pl.jailed && Math.hypot(dped.body.x - sentence!.at[0], dped.body.y - sentence!.at[1]) < 2.5, 'served: out of the gate');
check(JSON.stringify(saveGear(d.pl.gear)) === desk && JSON.stringify(d.pl.look) === JSON.stringify(ownLook), 'with their own clothes and what was held');
check(pistols(saveGear(d.pl.gear)) === 1 && dped.weapons.some((h) => h.w === weaponIndex('pistol')), 'the pistol back in hand, once');
keep(d.sent);
check(!browser.fate && pistols(browser.gear as ReturnType<typeof saveGear>) === 1, 'the browser\'s card: sentence off, the pistol saved once');
room.leave(d.pl);
const e = join();
check(!e.pl.jailed && pistols(saveGear(e.pl.gear)) === 1, 'free next time, nothing doubled');
room.leave(e.pl);

// Served while the server was down: they come back at the gate with their things.
rmSync(DATA, { recursive: true, force: true });
browser.id = 'jr04';
const f = join();
f.pl.wanted = 1;
bust(w(), f.pl, w().peds.get(f.pl.pid)!);
for (let i = 0; i < 400 && f.pl.mode === Mode.Busted; i++) room.tick();
keep(f.sent);
const gate = (browser.fate as { jail: Jail }).jail.at;
room.leave(f.pl);
room = new Room('JAIL', RULES.citySeed);
room.stop();
rmSync(DATA, { recursive: true, force: true });
Date.now = () => real() + (MAX_SENTENCE + 1) * GAME_DAY_MS;
const g = join();
Date.now = real;
const gped = w().peds.get(g.pl.pid)!;
check(!g.pl.jailed && Math.hypot(gped.body.x - gate[0], gped.body.y - gate[1]) < 4 && pistols(saveGear(g.pl.gear)) === 1, 'served while the server was gone: at the gate, the pistol back once');
keep(g.sent);
check(!browser.fate, 'and off the browser\'s card');

console.log(failures ? `${failures} FAILED` : 'all ok');
process.exit(failures ? 1 : 0);
