// Headless check of the vet's offices (PROPERTIES vet_office, interiorPlans.ts `vet`):
// - The town has some, each walked into: a front desk and a consulting room.
// - The vet and the vet nurse are census residents, hired post by post as their trade, on its shift,
//   their household living on it; inspecting one shows "Name · Vet".
// - The receptionist on the front desk is a census hire too (a counter trade).
// - On shift, with someone about, the vet stands at the exam table; off shift, nobody's there.
// - Owned, the owner pays all three while they're on.
// `npx tsx scripts/vet-office.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/vet-office';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/vet-office', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { PROPERTIES, RULES } = await import('../src/shared/packs');
const { counterWages } = await import('../src/server/game/shopStaff');
const { shownName } = await import('../src/server/game/professions');
const { workingShift } = await import('../src/shared/shopHours');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('VETS', RULES.citySeed);
room.stop();
const pl = room.join('Owner', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, roster = w.services!;

const offices = w.city.interiors.filter((i) => i.property && PROPERTIES[i.place.spec].id === 'vet_office');
check(offices.length >= 1, `${offices.length} vet's offices in town (${offices.map((i) => w.city.lots[i.place.lot].name).join('; ')})`);
const office = offices[0], lot = office.place.lot;
check(office.layout === 'vet' && office.clerkArch === 'vet_reception' && office.guards.length === 2, 'laid out with a front desk and a consulting room');

const vetPost = roster.posts.get(`${lot}/interior-guard/0`), nursePost = roster.posts.get(`${lot}/interior-guard/1`);
const vet = vetPost?.staff[0], nurse = nursePost?.staff[0];
check(vet?.profession === 'vet' && vet.job?.lot === lot && vet.job.title === 'Vet' && workingShift(vet.job.start, 8 * 60) && !workingShift(vet.job.start, 19 * 60), `a vet on the day shift (from ${vet!.job!.start / 60}:00): ${vet && shownName(vet.identity!.name, vet)}`);
check(nurse?.profession === 'vet_nurse' && nurse.job?.title === 'Vet nurse', `a vet nurse: ${nurse && shownName(nurse.identity!.name, nurse)}`);
const means = (r: typeof vet) => (room.census.households[r!.household - 1].means ?? 0);
check(means(vet) >= 3, `the vet's household lives on it (means ${means(vet)})`);
const desk = room.census.residents.filter((r) => r.job?.role === 'clerk' && r.job.lot === lot);
check(desk.length >= 1 && desk.every((r) => r.profession === 'vet_receptionist' && r.job!.title === 'Vet receptionist'), `the front desk: ${desk.map((r) => shownName(r.identity!.name, r)).join(', ')}`);

// On shift, with someone about: the vet at the exam table.
const me = w.peds.get(pl.pid)!;
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = 999; room.tick(); } };
const spot = office.guards[0].spot;
me.body.x = office.place.x; me.body.y = office.place.y;
w.gameMinutes = 10 * 60;
vet!.occupiedLot = lot; delete vet!.walk;
tick(30 * 3);
const atTable = [...w.peds.values()].find((p) => p.resident === vet && !p.dead);
check(!!atTable && Math.hypot(atTable.body.x - spot.x, atTable.body.y - spot.y) < 1 && atTable.ai?.task === 'stand', 'on shift, the vet\'s at the exam table');
// Evening: they've gone home.
w.gameMinutes = 19 * 60;
tick(30 * 3);
const still = [...w.peds.values()].find((p) => p.resident === vet && !p.dead && Math.hypot(p.body.x - spot.x, p.body.y - spot.y) < 1 && p.ai?.task === 'stand');
check(!still, 'off shift, nobody at the table');

// Owned: the owner pays them while they're on, none at night.
const place = w.city.properties.find((p) => p.lot === lot)!;
room.econ.owners.set(place.id, pl.ownerKey);
const day = counterWages(room.census, lot, 10 * 60), night = counterWages(room.census, lot, 3 * 60);
const deskOnly = counterWages({ ...room.census, residents: desk } as never, lot, 10 * 60);
check(day > deskOnly && deskOnly > 0 && night === 0, `wages an hour: $${Math.round(day)} by day (front desk $${Math.round(deskOnly)}), none at 3 AM`);

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
