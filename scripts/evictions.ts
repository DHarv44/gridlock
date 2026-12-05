// Headless check of losing a home and finding one (game/homelessness.ts): a household with nobody
// earning falls behind with the rent and, evictDays behind, grown-ups go to a homeless camp (a
// family with children moves out of town) and the home goes on the market; someone in a camp who
// finds work takes a listed home they can afford and moves out. `npx tsx scripts/evictions.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-evictions-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { Rng } = await import('../src/shared/rng');
const { homeless } = await import('../src/server/game/campCensus');
const { professionOf } = await import('../src/server/game/professions');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('EVICT', RULES.citySeed);
room.stop();
const w = room.world, census = room.census, city = w.city, moves = room.homelessness!;
const camps = (room as unknown as { pop: { camps: import('../src/server/game/campLife').CampLife } }).pop.camps;
const lotOf = (r: { household: number }) => census.households[r.household - 1].lot;
const living = (id: number) => census.residents.filter((r) => r.household === id && !r.deceased);
const earns = (r: (typeof census.residents)[number]) => !!(r.job || r.side || professionOf(r)?.life === 'retired');
const { settleProfession } = await import('../src/server/game/professions');
const { PROFESSIONS } = await import('../src/shared/packs');
const broke = census.households.filter((h) => room.housing!.market(h) && living(h.id).length && !living(h.id).some(earns));
console.log(`      ${broke.length} households have nobody earning (the services hire most who're out of work)`);
/** Laid off: everyone in the household out of work (as a firm letting its people go does, firmBook.ts). */
const layOff = (id: number) => { for (const r of living(id)) { r.job = null; r.side = null; settleProfession(r, PROFESSIONS.find((p) => p.life === (r.age! < 18 ? 'child' : 'unemployed'))); } };
const plain = (h: (typeof census.households)[number]) => room.housing!.market(h) && !h.sale && !h.let && living(h.id).length > 0 &&
  living(h.id).every((r) => !r.job?.role && !r.side && !r.commuteVin && !r.pickupVin && r.occupiedLot === undefined && !r.walk && (r.age ?? 30) < 65);

// 1. Grown-ups with nobody earning: behind, then out to a camp near them.
RULES.homeless.behindPerDay = 1;
const adults = census.households.find((h) => plain(h) && living(h.id).every((r) => (r.age ?? 30) >= 18))!;
layOff(adults.id);
const them = living(adults.id), before = camps.residents().length;
adults.behind = RULES.listings.rent.evictDays - 2;
moves.rent(new Rng(1));
check(adults.behind === RULES.listings.rent.evictDays - 1 && them.every((r) => !homeless(r)), `a day behind (${adults.behind}), still at home`);
moves.rent(new Rng(2));
camps.refresh();
check(them.every((r) => homeless(r) && city.lots[lotOf(r)].use === 'camp' && !r.deceased), `evicted: ${them.map((r) => r.identity?.name).join(', ')} now live in a camp`);
check(them.every((r) => r.history?.some((n) => n.includes('moved into a camp'))), 'they remember losing their home');
check(!!(adults.sale || adults.let) && !living(adults.id).length, 'and the home is on the market');
check(camps.residents().length === before + them.length, `the camps have ${them.length} more (${camps.residents().length})`);
const units = new Set(camps.residents().map((r) => lotOf(r) + ':' + census.households[r.household - 1].unit));
check(units.size === camps.residents().length, 'each in a spot of their own');
const s = camps.spot(them[0]);
check(!!s, 'with a spot in the camp to sleep at');

// 2. A family with children moves out of town instead.
const family = census.households.find((h) => h !== adults && plain(h) && living(h.id).some((r) => (r.age ?? 30) < 18));
if (family) {
  layOff(family.id);
  const kin = living(family.id);
  family.behind = RULES.listings.rent.evictDays - 1;
  moves.rent(new Rng(3));
  check(kin.every((r) => r.deceased && r.moved) && !!(family.sale || family.let), `a family with children (${kin.length}) moves out of town`);
} else console.log('     (no family with children and nobody earning on this seed)');

// 3. Someone with work in town now takes a home and leaves the camp.
RULES.homeless.behindPerDay = 0;
RULES.homeless.hiredPerDay = 1;
const was = camps.residents().length, campHome = new Map(camps.residents().map((r) => [r, r.household]));
moves.hire(new Rng(4));
camps.refresh();
const left = census.residents.filter((r) => r.history?.some((n) => n.includes('found work and a place to live')));
check(left.length > 0, `${left.length} found work and moved out (${camps.residents().length} of ${was} still in camps)`);
const one = left[0];
check(!!one && !!one.job && !homeless(one) && city.lots[lotOf(one)].use !== 'camp', `${one?.identity?.name}: ${professionOf(one!)?.title}, living at lot ${one && lotOf(one)}`);
check(left.every((r) => { const h = census.households[r.household - 1]; return !h.sale && !h.let && !h.gone; }), 'their new homes are off the market');
check(camps.residents().every((r) => !r.job && homeless(r)), 'nobody left in a camp has a job');
check(left.every((r) => census.households[campHome.get(r)! - 1].gone), "and their camp spot's record is closed (gone), not left behind");
// Fresh out of a camp, no car: traffic never puts them in one of their own (residentPool householdCar).
const pool = (room as unknown as { pop: { residents: { householdCar(r: unknown, rng: InstanceType<typeof Rng>, fits: (id: string) => boolean): string | null | undefined } } }).pop.residents;
check(left.every((r) => census.households[r.household - 1].carless && [1, 2, 3, 4, 5].every((k) => pool.householdCar(r, new Rng(k), () => true) === null)),
  'and no car of their own (none to inherit, none handed them)');

// 4. The dev commands (room.ts "/layoff lot", "/evict lot"): losing a home, seen in play.
const next = census.households.find((h) => plain(h) && living(h.id).every((r) => (r.age ?? 30) >= 18) && living(h.id).some((r) => r.job && !r.job.role))!;
const work = living(next.id).find((r) => r.job && !r.job.role)!.job!.lot;
const laid = moves.devLayoff(work);
check(/^[1-9]\d* laid off at lot/.test(laid) && !living(next.id).some((r) => r.job?.lot === work), `/layoff ${work}: "${laid}"`);
const turnedOut = living(next.id), said = moves.devEvict(next.lot);
check(/household\(s\) on lot \d+ evicted/.test(said) && turnedOut.every((r) => homeless(r) || r.moved), `/evict ${next.lot}: "${said}"`);
// Someone holding a post (a clerk: their counter keeps them) is said so, not "out just now", and kept.
const clerk = census.residents.find((r) => !r.deceased && r.job?.role === 'clerk');
if (clerk) {
  const at = clerk.job!.lot, said2 = moves.devLayoff(at);
  check(clerk.job?.lot === at && /hold a post there/.test(said2), `a clerk keeps their post, and it says why (/layoff ${at}: "${said2}")`);
  const home = census.households[clerk.household - 1], said3 = moves.devEvict(home.lot);
  check(!homeless(clerk) && /holds a post/.test(said3), `nor are they evicted (/evict ${home.lot}: "${said3}")`);
} else console.log('     (no clerk in town)');
check(/Nobody/.test(moves.devEvict(camps.residents().length ? lotOf(camps.residents()[0]) : -1)), 'nobody to evict from a camp');

console.log(failures ? `${failures} check(s) failed` : 'all eviction checks passed');
process.exit(failures ? 1 : 0);
