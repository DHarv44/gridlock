// Headless checks of the zoo's staff and sick animals (docs/ZOO.md slice 3a; server game/zoo/zooBook.ts,
// zooNight.ts, shared/zoo/staff.ts):
// - The zoo comes with its staff, and only the owner takes people on or lets them go.
// - Short of keepers, every pen fares worse.
// - Wages come out at midnight: from the till, then the owner. With nothing to pay them, staff walk out.
// - Vets treat the sick; untreated, the sick may die and come off the book and out of the pen.
// - Staff and the sick are kept over a reload.
// `npx tsx scripts/zoo-staff.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/zoo-staff';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/zoo-staff', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { overnight } = await import('../src/server/game/zoo/zooNight');
const { wageBill } = await import('../src/shared/zoo/staff');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ZSTF', RULES.citySeed);
room.stop();
const pl = room.join('Keeper', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, z = room.zoos;
const gk = w.city.grounds!.findIndex((x) => x.office), g = w.city.grounds![gk];
type Pen = { animal: string; count: number; well: number; sick: number };
type Book = { till: number; spec: Parameters<typeof wageBill>[0]; pens: Pen[]; staff: Record<string, number>; yesterday: { wages?: number } | null };
const book = () => (z as unknown as { books: Book[] }).books[0];
const me = w.peds.get(pl.pid)!;
me.body.x = g.office!.x; me.body.y = g.office!.y;
const send = (op: string, s?: string, n?: number) => z.handle(pl, { op, g: gk, s, n });
const hour = (h: number) => { w.gameMinutes = h * 60 + 1; z.update(); };
const wellAvg = () => book().pens.reduce((a, p) => a + p.well, 0) / book().pens.length;

check(send('staff', 'keeper', 1) === 'Only the owner runs the zoo.', 'only the owner hires');
pl.cash = 1_000_000; pl.bank = 0;
check(send('buy') === null, 'bought the zoo');
const staff = book().staff;
check(staff.keeper === 4 && staff.vet === 1 && staff.guard === 1, `came with its staff (${JSON.stringify(staff)})`);
// They're census residents, each on a post of the city's roster with the job's trade.
const lot = w.city.services[g.place].lot;
const holder = (key: string) => w.services!.posts.get(`${lot}/zoo/${key}`)?.staff[0];
const keeper3 = holder('keeper/3'), vet = holder('vet/0');
check(!!keeper3 && keeper3.job?.lot === lot && keeper3.profession === 'zookeeper' && keeper3.job.title === 'Zookeeper', `a keeper is a resident: ${keeper3?.identity?.name} · ${keeper3?.job?.title}`);
check(vet?.profession === 'vet' && ((w.services as unknown as { census: { households: { means?: number }[] } }).census.households[vet.household - 1].means ?? 0) >= 3, `the vet's a vet, and their household lives on it (${vet?.identity?.name})`);
const fine = wellAvg();
// Short of keepers: everyone fares worse.
check(send('staff', 'keeper', -1) === null && send('staff', 'keeper', -1) === null && staff.keeper === 2, 'let two keepers go');
check(!holder('keeper/3') && !keeper3!.job && keeper3!.profession === 'unemployed', `let go, ${keeper3!.identity?.name} is out of work`);
check(wellAvg() < fine, `the animals fare worse (${Math.round(fine * 100)}% → ${Math.round(wellAvg() * 100)}%)`);
check(send('staff', 'keeper', 1) === null && send('staff', 'keeper', 1) === null && wellAvg() === fine, 'two back on, and they\'re as they were');
check(send('staff', 'vet', 5) === 'No such job.', 'one at a time');
for (let i = 0; i < 3; i++) send('staff', 'guard', 1);
check(send('staff', 'guard', 1) === 'The zoo has work for 4 at most.' && staff.guard === 4, 'no more than the zoo has work for');
check(send('staff', 'guard', -1) === null && send('staff', 'guard', -1) === null && send('staff', 'guard', -1) === null && staff.guard === 1, 'back to one guard');

// Midnight: the wages from the till, then the owner.
const bill = wageBill(book().spec, staff);
w.gameMinutes = 23 * 60 + 30; z.update();
book().till = 1_000_000; // enough for the feed and the wages
const till0 = book().till;
hour(0);
check(book().yesterday?.wages === bill && book().till < till0 - bill, `$${bill} wages out of the till`);
book().till = 0; pl.cash = 50_000; pl.bank = 0;
hour(1); hour(0);
check(pl.cash < 50_000 && book().yesterday?.wages === bill, `the till empty, the owner paid them (cash $${pl.cash})`);
book().till = 0; pl.cash = 0; pl.bank = 0;
hour(1); hour(0);
check(wageBill(book().spec, staff) === 0, 'nothing to pay them with: they all walked out');
check(wellAvg() < fine, 'and with no keepers the animals suffer');

// The night's rule itself, with the dice loaded.
const spec = book().spec;
const pens = (): Pen[] => [{ ...book().pens[0], count: 4, sick: 3, well: 1 }, { ...book().pens[1], count: 2, sick: 0, well: 0.5 }] as Pen[];
let ps = pens() as never[];
let r = overnight(spec, ps, { keeper: 4, vet: 1, guard: 1 }, 1e9, () => true);
check(r.cured === 3 && r.died.length === 0, 'a vet treats three sick in a night');
check(r.fell === 6, `and the rest may fall sick (${r.fell})`);
ps = pens() as never[];
r = overnight(spec, ps, { keeper: 4, vet: 0, guard: 1 }, 1e9, () => true);
check(r.died.length === 3 && (ps[0] as Pen).count === 1, 'no vet: the sick die');
ps = pens() as never[];
r = overnight(spec, ps, { keeper: 4, vet: 0, guard: 1 }, 1e9, () => false);
check(r.died.length === 0 && r.fell === 0, 'luck holds: nobody dies, nobody falls sick');
r = overnight(spec, pens() as never[], { keeper: 4, vet: 1, guard: 1 }, 400, () => false);
check(r.quit[0]?.[0] === 'vet' && r.wages <= 400 && r.wages > 0, `short of money, the dearest walk out first (${r.quit.map(([j, n]) => `${n} ${j}`).join(', ')})`);

// A sick animal dies at the zoo: off the book, out of the pen.
for (let i = 0; i < 4; i++) send('staff', 'keeper', 1);
const p0 = book().pens.findIndex((p) => p.count >= 2), had = book().pens[p0].count;
book().pens[p0].sick = had;
book().till = 1_000_000;
w.rng.chance = () => true;
hour(1); hour(0);
check(book().pens[p0].count < had, `untreated, a sick ${book().pens[p0].animal} died (${had} → ${book().pens[p0].count})`);

// Saved and reloaded.
book().pens[p0].sick = 1;
room.persist();
const again = new Room('ZSTF', RULES.citySeed);
again.stop();
const b2 = (again.zoos as unknown as { books: Book[] }).books[0];
check(b2.staff.keeper === 4 && b2.pens[p0].sick === 1, 'staff and sick kept over a reload');
again.stop();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
