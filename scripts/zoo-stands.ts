// Headless checks of the zoo's stands (docs/ZOO.md slice 4a; shared/world/groundsStalls.ts,
// shared/zoo/stands.ts, server game/zoo/zooStands.ts, zooBook.ts, zooCrew.ts):
// - The promenade has slots in its verges, clear of the pens, bays, paths, lamps and each other.
// - Only the owner puts stands up; they cost their price; one at a time in a slot.
// - A stand collides (the world's placed boxes, layer 'zoo'), a counter with room behind it.
// - A counter's vendor is a census resident with the trade; pulling the stand down lets them go.
// - Stands draw visitors and lengthen the stay; counters take money while their vendor's in.
// - The vendors' wages come out at midnight with the staff's.
// - Stands are kept over a reload, and solid again.
// `npx tsx scripts/zoo-stands.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/zoo-stands';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/zoo-stands', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { perDay } = await import('../src/shared/zoo/attendance');
const { wageBill } = await import('../src/shared/zoo/staff');
const { standBoxes, standOf } = await import('../src/shared/zoo/stands');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
type R = { x0: number; y0: number; x1: number; y1: number };
const hit = (a: R, b: R, pad = 0) => a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;

const room = new Room('ZSTN', RULES.citySeed);
room.stop();
const pl = room.join('Vendor', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, z = room.zoos;
const gk = w.city.grounds!.findIndex((x) => x.office), g = w.city.grounds![gk];
type Book = { till: number; spec: Parameters<typeof wageBill>[0]; pens: { animal: string; count: number; well: number }[]; staff: Record<string, number>;
  stands: (string | null)[]; arrivals: number[]; today: { stands?: number }; yesterday: { wages?: number } | null; ticket: number };
const book = () => (z as unknown as { books: Book[] }).books[0];
const spec = book().spec;
const me = w.peds.get(pl.pid)!;
me.body.x = g.office!.x; me.body.y = g.office!.y;
const send = (op: string, p?: number, s?: string) => z.handle(pl, { op, g: gk, p, s });
const hour = (h: number) => { w.gameMinutes = h * 60 + 1; z.update(); };

// The slots: in the verges, clear of everything and each other.
const slots = g.stalls ?? [];
check(slots.length >= 8, `${slots.length} stand slots along the promenade`);
const biggest = spec.stands.reduce((a, s) => (s.size[0] > a.size[0] ? s : a));
const prom = g.paths[2], lamps = g.pieces.filter((p) => p.kind === 'lamp');
let clear = true;
slots.forEach((slot, k) => {
  const foot = standBoxes({ ...biggest, sell: undefined }, slot)[0];
  const bad = g.pens.some((p) => hit(foot, p.rect, 0.3)) || hit(foot, prom, -0.02) || g.paths.slice(3).some((p) => hit(foot, p, -0.02))
    || lamps.some((l) => hit(foot, { x0: l.x, x1: l.x, y0: l.y, y1: l.y }, 0.3)) || !hit(foot, g.rect, -2)
    || slots.some((o, j) => j !== k && hit(foot, standBoxes({ ...biggest, sell: undefined }, o)[0], 0.5));
  if (bad) { clear = false; console.log('  slot', k, JSON.stringify(slot)); }
});
check(clear, 'each clear of the pens, the paving, the bays, the lamps and the others');
check(slots.every((s) => hit(standBoxes(biggest, s)[0], prom, 0.1)), 'each with its counter at the promenade\'s edge');

// Only the owner, and it costs.
check(send('stand', 0, 'food') === 'Only the owner runs the zoo.', 'only the owner puts stands up');
pl.cash = 2_000_000; pl.bank = 0;
check(send('buy') === null, 'bought the zoo');
const placed0 = w.statics.placed.count, cash0 = pl.cash;
check(send('stand', 0, 'food') === null && book().stands[0] === 'food' && cash0 - pl.cash === standOf(spec, 'food')!.price, 'a food stand up in spot 1, paid for');
check(send('stand', 0, 'drinks') === 'Pull down what\'s there first.', 'one stand to a spot');
check(send('stand', 99, 'drinks') === 'No such spot.' && send('stand', 1, 'bandstand') === 'No such stand.', 'no such spot, no such stand');
check(w.statics.placed.count === placed0 + 5, `it collides: a counter, its sides and its back (${w.statics.placed.count - placed0} boxes)`);
let walls = 0;
const s0 = slots[0];
w.statics.placed.near(s0.x - 0.05, s0.y - 0.05, s0.x + 0.05, s0.y + 0.05, (b) => { if (s0.x > b.x0 && s0.x < b.x1 && s0.y > b.y0 && s0.y < b.y1) walls++; });
check(walls === 0, 'and the vendor\'s room behind the counter is clear');

// Its vendor: a resident with the trade.
const lot = w.city.services[g.place].lot;
const vendor = () => w.services!.posts.get(`${lot}/zoo/stand/0`)?.staff[0];
const v0 = vendor();
check(!!v0 && v0.profession === 'stand_vendor' && v0.job?.title === 'Stand vendor' && v0.job.lot === lot, `its vendor is a resident: ${v0?.identity?.name} · ${v0?.job?.title}`);

// The stands draw, and keep people longer.
const plain = perDay(spec, book().pens, book().ticket);
check(send('stand', 1, 'toilets') === null, 'toilets in spot 2');
check(perDay(spec, book().pens, book().ticket, book().stands) > plain, `the stands draw (${Math.round(plain)} → ${Math.round(perDay(spec, book().pens, book().ticket, book().stands))} a day)`);
check(send('stand', 2, 'food') === null && perDay(spec, book().pens, book().ticket, book().stands) === perDay(spec, book().pens, book().ticket, ['food', 'toilets']), 'a second of a kind draws no more');
check(send('stand', 2, '') === null && book().stands[2] === null && !w.services!.posts.get(`${lot}/zoo/stand/2`), 'pulled down again, and no post left');

// Counters take money while their vendor's in.
w.gameMinutes = 10 * 60 + 30; z.update();
v0!.occupiedLot = undefined;
const till0 = book().till;
hour(11);
check(!book().today.stands && book().till - till0 === (book().arrivals.at(-1) ?? 0) * book().ticket, 'the vendor not in: nothing sold at the counter');
v0!.occupiedLot = lot;
hour(12);
const sold = book().today.stands ?? 0, n = book().arrivals.at(-1) ?? 0, food = standOf(spec, 'food')!.sell!;
check(sold === Math.min(Math.round(n * food.share), food.serves) * food.spend && sold > 0, `the vendor in: $${sold} at the food stand from ${n} visitors`);
for (let h = 13; h < 18; h++) hour(h);
check(book().arrivals.length === Math.ceil(2.5 + 0.5 + 0.75), `they stay longer (${book().arrivals.length} hours of arrivals in)`);

// Midnight: the vendor's wage with the staff's.
const bill = wageBill(spec, book().staff) + food.wage;
w.gameMinutes = 23 * 60 + 30; z.update();
book().till = 1_000_000;
hour(0);
check(book().yesterday?.wages === bill, `wages $${book().yesterday?.wages} take in the vendor's $${food.wage}`);

// Saved and reloaded.
room.persist();
const again = new Room('ZSTN', RULES.citySeed);
again.stop();
const b2 = (again.zoos as unknown as { books: Book[] }).books[0];
check(b2.stands[0] === 'food' && b2.stands[1] === 'toilets' && again.world.statics.placed.count === 6, 'stands kept over a reload, and solid');
again.stop();

// Pulled down: the vendor's out of work, the counter gone.
check(send('stand', 0, '') === null && w.statics.placed.count === placed0 + 1, 'the food stand pulled down');
check(!v0!.job && v0!.profession === 'unemployed', `${v0!.identity?.name} is out of work`);
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
