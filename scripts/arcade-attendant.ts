// Headless check of the arcade's attendant (a counter trade, shared/counterTrade.ts): each arcade's
// counter is staffed from the census by shift as an Arcade attendant in their own clothes, shown as
// "Name · Arcade attendant", and an owner pays their wages at the night pickup. `npx tsx scripts/arcade-attendant.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/arcade-attendant';
const { Room } = await import('../src/server/room');
const { PROPERTIES } = await import('../src/shared/packs');
const { SHOP_SHIFTS } = await import('../src/shared/shopHours');
const { counterWages } = await import('../src/server/game/shopStaff');
const { shownName } = await import('../src/server/game/professions');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const msgs: { t: string; from?: string; body?: string }[] = [];
const room = new Room('ARCA', 405);
room.stop();
const pl = room.join('Owner', { send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;

const arcades = w.city.interiors.filter((i) => i.property && PROPERTIES[i.place.spec].id === 'arcade');
check(arcades.length > 0, `${arcades.length} arcades in town`);
check(arcades.every((i) => i.clerkArch === 'arcade_staff'), 'their counters are staffed in the attendant\'s clothes');
const crew = room.census.residents.filter((r) => r.job?.role === 'clerk' && arcades.some((i) => i.place.lot === r.job!.lot));
check(crew.length === arcades.length * SHOP_SHIFTS.extended.length, `an attendant a shift at each (${crew.length})`);
check(crew.every((r) => r.profession === 'arcade_attendant' && r.archetype === 'arcade_staff' && !!r.identity), 'hired from the census as Arcade attendants');
const first = crew[0];
check(shownName(first.identity!.name, first) === `${first.identity!.name} · Arcade attendant`, `shown as "${shownName(first.identity!.name, first)}"`);

// Owned: an hour on shift costs the attendant's wage, paid out at the night pickup.
const lot = first.job!.lot, place = w.city.properties.find((p) => p.lot === lot)!;
room.econ.owners.set(place.id, pl.ownerKey);
pl.owned.push(place.id);
check(counterWages(room.census, lot, 10 * 60) > 0 && counterWages(room.census, lot, 3 * 60) === 0, 'wages while the counter\'s open, none at 3 AM');
const biz = room.business as unknown as { hourly: (h: number) => void };
const bank = pl.bank;
const k = msgs.length;
for (const h of [22, 23, 0]) { w.gameMinutes = h * 60; biz.hourly(h); }
const note = msgs.slice(k).find((m) => m.t === 'text' && m.from === 'Harbor Trust');
check(!!note && /in wages/.test(note.body ?? ''), `the pickup pays them: "${note?.body}"`);
check(pl.bank !== bank, `the bank moved (${bank} -> ${pl.bank})`);

console.log(failures ? `${failures} FAILED` : 'all arcade attendant checks passed');
process.exit(failures ? 1 : 0);
