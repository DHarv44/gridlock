// Headless checks of a ranch as a business (ServiceSpec staff + owned): its hands and stable hand are
// residents hired from the census, titled and dressed by their trade, on its shifts (nobody at
// night, working the yard by day); a player buys it at the barn door, a cut of each horse sold and
// its hourly income go in the till, wages are settled at midnight, and the owner empties the till.
// `npx tsx scripts/ranch-business.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/ranch-business';
rmSync('data-smoke/ranch-business', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, SERVICES, VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { cheat } = await import('../src/server/game/systems/cheats');
const { residentTitle } = await import('../src/server/game/professions');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('RANCHBIZ', RULES.citySeed);
room.stop();
const texts: string[] = [];
const pl = room.join('Owner', { send: (m: unknown) => { const t = m as { t: string; text?: string; body?: string }; if (t.t === 'text' || t.t === 'sms') texts.push(JSON.stringify(t)); }, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = Math.max(me.hp, 1); room.tick(); } };
const at = (h: number) => { w.gameMinutes = h * 60; tick(2); };

const g = (w.city.grounds ?? []).find((x) => x.kind === 'ranch');
if (!g) { check(false, 'the city has a ranch'); process.exit(1); }
const place = w.city.services[g.place];
const posts = [...w.services!.posts.values()].filter((p) => p.lot === place.lot && p.profession);
check(posts.length === 4, `${place.name} has 4 staff posts (${posts.length})`);
check(posts.filter((p) => p.title === 'Ranch hand').length === 2 && posts.some((p) => p.title === 'Stable hand') && posts.some((p) => p.title === 'Vet'),
  'two ranch hands, a stable hand and a vet');
const people = posts.flatMap((p) => p.staff).filter((r) => !!r);
check(people.length === posts.reduce((n, p) => n + p.starts.length, 0), `every shift filled from the census (${people.length})`);
const trades = ['Ranch hand', 'Stable hand', 'Vet'];
check(people.every((r) => trades.includes(residentTitle(r!) ?? '')),`they go by their trade (${people.map((r) => residentTitle(r!)).join(', ')})`);
check(people.every((r) => ['ranch_hand', 'stable_hand', 'vet'].includes(r!.profession ?? '')), 'their trade is their profession');

at(3);
check(posts.every((p) => !w.services!.current(p)), 'nobody on shift at 3 am');
at(9);
check(posts.every((p) => !!w.services!.current(p)), 'all on shift at 9 am');

// Go to the barn door by day: the staff turn up at their places in the yard.
console.log(cheat(w, pl, `tp ${place.x.toFixed(1)} ${place.y.toFixed(1)}`));
w.gameMinutes = 9 * 60;
tick(30 * 30);
const working = [...w.peds.values()].filter((p) => p.duty?.startsWith('staff/') && Math.hypot(p.body.x - place.x, p.body.y - place.y) < 120);
console.log(`staff about: ${working.map((p) => `${p.resident?.identity?.name} · ${p.resident ? residentTitle(p.resident) : '?'}`).join(', ')}`);
check(working.length >= 1, 'staff are working the yard');

// Buy it, sell a horse, an hour's income, midnight's wages, empty the till.
pl.cash = 0; pl.bank = 400000;
const spec = SERVICES[place.spec].owned!;
check(room.econ.buy(pl, 'own', '', place.id) === null, `bought ${place.name} for $${spec.price}`);
check(room.owned.save().some((b) => b.place === place.id && b.owner === pl.ownerKey), 'it is mine');
check(room.econ.buy(pl, 'own', '', place.id) !== null, 'it cannot be bought twice');
const horse = VEHICLES[vehicleIndex('quarter_horse')];
check(room.econ.buy(pl, 'vehicle', 'quarter_horse', place.id) === null, 'sold a quarter horse');
const till = () => room.owned.save().find((b) => b.place === place.id)!.till;
const cut = Math.round(horse.price * spec.cut);
check(till() === cut, `its cut is in the till ($${till()} of $${cut})`);
at(10);
check(till() === cut + spec.income, `an hour's income with staff on ($${till()})`);
const before = till(), bank = pl.bank;
at(23); at(0);
const after = till();
console.log(`till before midnight $${before}+, after $${after}; bank ${bank} -> ${pl.bank}`);
check(after < before + 14 * spec.income, 'wages came out at midnight');
const cash = pl.cash;
if (after > 0) {
  check(room.econ.buy(pl, 'till', '', place.id) === null && pl.cash === cash + after && till() === 0, 'emptied the till');
} else check(false, 'something left in the till to empty');

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
