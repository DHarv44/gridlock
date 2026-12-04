// Headless checks of animals getting out of an owned zoo (docs/ZOO.md slice 3b; server
// game/zoo/zooEscape.ts):
// - Content animals stay put.
// - A miserable pen's animal gets out unseen: it turns up outside the gate, off the book, and stays
//   out (nothing pens it back).
// - Not with a player watching the pen.
// - Guards make it less likely.
// `npx tsx scripts/zoo-escape.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/zoo-escape';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/zoo-escape', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { rectContains } = await import('../src/shared/math');
const { escapeChance } = await import('../src/shared/zoo/staff');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ZESC', RULES.citySeed);
room.stop();
const pl = room.join('Keeper', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, z = room.zoos;
const gk = w.city.grounds!.findIndex((x) => x.office), g = w.city.grounds![gk];
type Pen = { animal: string; count: number; well: number; sick: number; ground: string };
const book = () => (z as unknown as { books: { pens: Pen[]; staff: Record<string, number> }[] }).books[0];
const me = w.peds.get(pl.pid)!;
const stand = (x: number, y: number) => { me.body.x = x; me.body.y = y; };
const send = (op: string, p?: number, s?: string, n?: number) => z.handle(pl, { op, g: gk, p, s, n });
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = Math.max(me.hp, 1); room.tick(); } };
const hour = (h: number) => { w.gameMinutes = h * 60 + 1; z.update(); };

check(escapeChance(0.9, 0) === 0, 'content animals don\'t get out');
check(escapeChance(0.2, 1) < escapeChance(0.2, 0) && escapeChance(0.1, 0) > escapeChance(0.4, 0), 'guards and better keeping make it less likely');

stand(g.office!.x, g.office!.y);
pl.cash = 3_000_000;
check(send('buy') === null, 'bought the zoo');
// The zebras made miserable: the wrong floor, no keepers, no guards.
const zeb = book().pens.findIndex((p) => p.animal === 'zebra'), r = g.pens[zeb].rect;
send('habitat', zeb, 'ground:ice');
for (const [job, n] of Object.entries({ ...book().staff })) for (let i = 0; i < n; i++) send('staff', undefined, job, -1);
check(book().pens[zeb].well < 0.6, `the zebras are miserable (${Math.round(book().pens[zeb].well * 100)}% well)`);

const inPen = () => [...w.vehicles.values()].filter((v) => v.spec.id === 'zebra' && rectContains(r, v.body.x, v.body.y, 1)).length;
const had = book().pens[zeb].count;
w.rng.chance = () => true;
// Watching the pen: nobody gets out.
stand((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
tick(30 * 4);
hour(10);
check(book().pens[zeb].count === had, 'not with someone watching');
// Out in the street, the zoo still in view: one gets out.
const mx = (g.rect.x0 + g.rect.x1) / 2, my = (g.rect.y0 + g.rect.y1) / 2, len = Math.hypot(g.gate.x - mx, g.gate.y - my);
stand(g.gate.x + ((g.gate.x - mx) / len) * 70, g.gate.y + ((g.gate.y - my) / len) * 70);
tick(30 * 4);
check(inPen() === had, `${inPen()} zebras in their pen`);
hour(11);
const left = book().pens[zeb].count;
check(left < had, `got out: ${had - left} off the book (${left} left)`);
tick(30 * 2);
const loose = [...w.vehicles.values()].filter((v) => v.spec.id === 'zebra' && !rectContains(g.rect, v.body.x, v.body.y));
check(loose.length === had - left, `${loose.length} zebra loose outside the zoo`);
tick(30 * 8);
check(loose.every((v) => !rectContains(r, v.body.x, v.body.y)), 'and nothing puts it back in its pen');
check(inPen() === left, `${inPen()} left in the pen, as the book says`);
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
