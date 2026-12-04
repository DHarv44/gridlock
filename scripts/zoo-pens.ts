// Headless checks of the zoo's pens (docs/ZOO.md slice 2a; server game/zoo/zooPens.ts, zooStock.ts):
// the pens start as the city lays them out; the owner buys animals in and sells them back, but not a
// dangerous one behind a railing nor more than a pen holds; works change how the animals are and so
// how many come; the animals in the world follow the book; and a dead animal in an owned zoo is gone.
// `npx tsx scripts/zoo-pens.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/zoo-pens';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/zoo-pens', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { perDay } = await import('../src/shared/zoo/attendance');
const { rectContains } = await import('../src/shared/math');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ZPEN', RULES.citySeed);
room.stop();
const pl = room.join('Keeper', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, z = room.zoos;
const gk = w.city.grounds!.findIndex((x) => x.office), g = w.city.grounds![gk];
type Pen = { animal: string; count: number; ground: string; pool: boolean; shelter: boolean; glass: boolean; well: number };
const book = () => (z as unknown as { books: { till: number; ticket: number; spec: Parameters<typeof perDay>[0]; pens: Pen[] }[] }).books[0];
const me = w.peds.get(pl.pid)!;
me.body.x = g.office!.x; me.body.y = g.office!.y;
const send = (op: string, p?: number, s?: string, n?: number) => z.handle(pl, { op, g: gk, p, s, n });
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = Math.max(me.hp, 1); room.tick(); } };
const inPen = (p: number, animal: string) => [...w.vehicles.values()].filter((v) => v.spec.id === animal && !v.wrecked && rectContains(g.pens[p].rect, v.body.x, v.body.y, 3)).length;

const pens = book().pens;
check(pens.length === g.pens.length && pens.every((p, k) => p.animal === g.pens[k].animal && p.count === g.pens[k].count), 'pens start as laid out');
const ele = pens.findIndex((p) => p.animal === 'elephant'), pen = pens.findIndex((p) => p.animal === 'penguin'), zeb = pens.findIndex((p) => p.animal === 'zebra');
check(pens[pen].glass && pens[pen].pool, 'the penguins have their pool and glass');
check(pens[ele].well < 1, `the elephants want something (${Math.round(pens[ele].well * 100)}% well)`);
check(send('animal', zeb, 'zebra', 1) === 'Only the owner runs the zoo.', 'only the owner changes the pens');

pl.cash = 3_000_000;
check(send('buy') === null, 'bought the zoo');
const ticket = book().ticket, before = perDay(book().spec, book().pens, ticket);
// Works: a pool for the elephants makes them happier, and more come.
const was = pens[ele].well, cash0 = pl.cash;
check(send('habitat', ele, 'pool') === null && pens[ele].pool, 'dug the elephants a pool');
check(pl.cash === cash0 - 25000, 'paid $25,000 for it');
check(pens[ele].well > was, `the elephants are better (${Math.round(was * 100)}% → ${Math.round(pens[ele].well * 100)}%)`);
check(perDay(book().spec, book().pens, ticket) > before, 'and draw more visitors');
check(send('habitat', ele, 'ground:nowhere') === 'No such ground.', 'no such floor');
// Sell the zebras out, try lions behind a railing, glaze, then lions.
const zebras = pens[zeb].count, till0 = book().till;
check(send('animal', zeb, 'zebra', -zebras) === null && pens[zeb].count === 0, `sold all ${zebras} zebras`);
check(book().till === till0 + zebras * 6000, 'half their price into the till');
check(send('animal', zeb, 'lion', 2) === 'Too dangerous behind a railing: glaze the front first.', 'no lions behind a railing');
check(send('habitat', zeb, 'glass') === null && pens[zeb].glass, 'glazed the front');
check(send('animal', zeb, 'lion', 2) === null && pens[zeb].animal === 'lion' && pens[zeb].count === 2, 'two lions in');
check(send('habitat', zeb, 'glass') === 'Not with dangerous animals in.', 'the glass stays with lions in');
check(send('animal', zeb, 'camel', 1) === 'Sell what\'s in this pen first.', 'one kind to a pen');
check(send('animal', pen, 'penguin', 999)!.startsWith('There\'s no room'), 'no more than a pen holds');

// The world follows: stand by the pens and let the keepers work.
me.body.x = (g.pens[zeb].rect.x0 + g.pens[zeb].rect.x1) / 2; me.body.y = (g.pens[zeb].rect.y0 + g.pens[zeb].rect.y1) / 2;
tick(30 * 6);
check(inPen(zeb, 'lion') === 2 && inPen(zeb, 'zebra') === 0, `the pen in the world has ${inPen(zeb, 'lion')} lions, ${inPen(zeb, 'zebra')} zebras`);
check(inPen(ele, 'elephant') === pens[ele].count, `${inPen(ele, 'elephant')} elephants in theirs`);

// A lion dies: gone from the book (the zoo's owned).
const lion = [...w.vehicles.values()].find((v) => v.spec.id === 'lion' && rectContains(g.pens[zeb].rect, v.body.x, v.body.y, 3))!;
lion.hp = 0; lion.wrecked = true;
tick(30 * 3);
check(pens[zeb].count === 1, `a dead lion's off the book (${pens[zeb].count} left)`);
tick(30 * 3);
check(inPen(zeb, 'lion') === 1, 'one live lion in the pen');

// Saved and reloaded: the pens as they were left.
room.persist();
const again = new Room('ZPEN', RULES.citySeed);
again.stop();
const p2 = (again.zoos as unknown as { books: { pens: Pen[] }[] }).books[0].pens;
check(p2[zeb].animal === 'lion' && p2[zeb].count === 1 && p2[zeb].glass && p2[ele].pool, 'pens kept over a reload');
again.stop();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
