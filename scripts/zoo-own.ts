// Headless checks of owning the zoo (docs/ZOO.md slice 1, server game/zoo/zooBook.ts): it's for sale
// at the office and only there; bought, its owner sets the ticket and nobody else can; visitors come
// by day and none by night; the gate's takings go in the till while the owner's in town; the feed
// comes out at midnight; the till's collected; and it all survives a save and reload.
// `npx tsx scripts/zoo-own.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/zoo-own';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/zoo-own', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { perDay } = await import('../src/shared/zoo/attendance');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ZOWN', RULES.citySeed);
room.stop();
const join = (name: string) => { const pl = room.join(name, { send: (m: string | object) => { last.set(name, typeof m === 'string' ? JSON.parse(m) : m); }, close: () => {} }); if (typeof pl === 'string') throw new Error(pl); return pl; };
const last = new Map<string, unknown>();
const owner = join('Keeper'), other = join('Visitor');
room.stop();
const w = room.world, z = room.zoos;
// The zoo's grounds (a ranch's are grounds too).
const gk = w.city.grounds!.findIndex((x) => x.office), g = { ...w.city.grounds![gk], office: w.city.grounds![gk].office! };
const ped = (pl: typeof owner) => w.peds.get(pl.pid)!;
const stand = (pl: typeof owner, x: number, y: number) => { const p = ped(pl); p.body.x = x; p.body.y = y; };
const send = (pl: typeof owner, op: 'buy' | 'ticket' | 'collect', n?: number) => z.handle(pl, { op, g: gk, n });
const view = () => (z as unknown as { books: { owner: string | null; ticket: number; till: number; today: { visitors: number; takings: number; feed: number }; yesterday: unknown; arrivals: number[] }[] }).books[0];

owner.cash = 1_000_000; owner.bank = 0;
stand(owner, g.gate.x, g.gate.y);
check(send(owner, 'buy') === 'Go to the zoo office first.', 'not for sale away from the office');
stand(owner, g.office.x, g.office.y);
stand(other, g.office.x + 1, g.office.y);
check(send(owner, 'ticket', 30) === 'Only the owner sets the prices.', 'no prices before it is bought');
check(send(owner, 'buy') === null && view().owner === owner.ownerKey, 'bought at the office');
check(owner.cash === 100_000, `paid $900,000 (cash left $${owner.cash})`);
check(send(other, 'buy') === 'It\'s not for sale.', 'nobody else can buy it now');
check(send(other, 'ticket', 5) === 'Only the owner sets the prices.', 'only the owner sets the ticket');
check(send(owner, 'ticket', 999) === 'No such price.', 'no ticket over the most');
check(send(owner, 'ticket', 18) === null && view().ticket === 18, 'ticket set to $18');

// A day: midnight to midnight, hour by hour.
const hour = (h: number) => { w.gameMinutes = h * 60 + 1; z.update(); };
w.gameMinutes = 23 * 60 + 30; z.update();
hour(0);
check(view().till < 0, 'the first midnight pays the feed');
view().till = 0;
let night = 0, day = 0;
for (let h = 1; h < 24; h++) {
  const before = view().today.visitors;
  hour(h);
  const came = view().today.visitors - before;
  if (h < 9 || h >= 18) night += came; else day += came;
}
const want = perDay(z['books'][0].spec, z['books'][0].pens, 18);
check(night === 0, 'nobody comes at night');
check(Math.abs(day - want) <= 1, `${day} came by day (the book says ${want.toFixed(1)})`);
check(view().today.takings === day * 18 && view().till === day * 18, `takings $${view().today.takings} in the till`);
check(view().arrivals.length === 0, 'everyone out after closing');
hour(0);
const { feed, wages } = view().yesterday as { feed: number; wages: number };
check(feed > 0 && wages > 0 && view().till === day * 18 - feed - wages, `feed $${feed} and wages $${wages} paid out of the till at midnight`);

// Collect: the owner only.
check(send(other, 'collect') === 'That\'s not your till.', 'nobody else empties the till');
const cash = owner.cash, till = view().till;
check(send(owner, 'collect') === null && owner.cash === cash + till && view().till === 0, `collected $${till}`);

// The owner away: visitors still come, but nothing's taken.
room.leave(owner);
for (let h = 1; h < 24; h++) hour(h);
check(view().today.visitors > 0 && view().today.takings === 0, 'with the owner out of town, no takings');

// Saved and reloaded.
view().till = 1234;
room.persist();
const again = new Room('ZOWN', RULES.citySeed);
again.stop();
const b = (again.zoos as unknown as { books: { owner: string | null; ticket: number; till: number }[] }).books[0];
check(b.owner === owner.ownerKey && b.ticket === 18 && b.till === 1234, 'owner, ticket and till kept over a reload');
again.stop();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
