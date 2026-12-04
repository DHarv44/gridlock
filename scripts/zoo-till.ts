// Headless checks of holding up the zoo office's till (docs/ZOO.md slice 3c; server game/zoo/zooTill.ts):
// - The ticket seller (a census resident, on shift) works the office window.
// - The owner covering their own staff is nothing.
// - Anyone else covering them with a gun gets the till, a little at a time.
// - The alarm puts the robber on the police's books, and the zoo's guards come for them.
// - The owner hears what was taken.
// `npx tsx scripts/zoo-till.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/zoo-till';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/zoo-till', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, WANTED, weaponIndex } = await import('../src/shared/packs');
const { giveWeapon } = await import('../src/server/game/factory');
const { BTN } = await import('../src/shared/protocol');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ZTIL', RULES.citySeed);
room.stop();
const texts: string[] = [];
const join = (name: string) => {
  const pl = room.join(name, { send: (m: string | object) => { const o = (typeof m === 'string' ? JSON.parse(m) : m) as { t: string; text?: string; body?: string }; if (o.text || o.body) texts.push(`${name}: ${o.text ?? o.body}`); }, close: () => {} });
  if (typeof pl === 'string') throw new Error(pl);
  return pl;
};
const owner = join('Owner'), robber = join('Robber');
room.stop();
const w = room.world, z = room.zoos;
const gk = w.city.grounds!.findIndex((x) => x.office), g = w.city.grounds![gk], o = g.office!;
const book = () => (z as unknown as { books: { till: number; owner: string | null }[] }).books[0];
const ped = (pl: typeof owner) => w.peds.get(pl.pid)!;
const stand = (pl: typeof owner, x: number, y: number) => { const p = ped(pl); p.body.x = x; p.body.y = y; p.body.vx = 0; p.body.vy = 0; };
const keepAlive = () => { for (const pl of [owner, robber]) ped(pl).hp = Math.max(ped(pl).hp, 50); };
const tick = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { keepAlive(); each?.(); room.tick(); } };
const zb = () => (z as unknown as { books: Parameters<typeof z.crew.atWork>[0][] }).books.find((b) => b.k === gk)!;
const clerk = () => z.crew.atWork(zb(), 'sell')[0];

// Mid-morning: the ticket seller (09:00) and the first guard (06:00) are on shift.
w.gameMinutes = 10 * 60;
stand(owner, o.x, o.y);
owner.cash = 1_000_000;
check(z.handle(owner, { op: 'buy', g: gk }) === null, 'bought the zoo');
// Away, so the ticket seller comes on at the window.
const mx = (g.rect.x0 + g.rect.x1) / 2, my = (g.rect.y0 + g.rect.y1) / 2, len = Math.hypot(g.gate.x - mx, g.gate.y - my);
const away = { x: g.gate.x + ((g.gate.x - mx) / len) * 80, y: g.gate.y + ((g.gate.y - my) / len) * 80 };
stand(owner, away.x, away.y); stand(robber, away.x + 3, away.y);
tick(30 * 2);
const c = clerk();
check(!!c && Math.hypot(c.body.x - o.x, c.body.y - o.y) < 1.5, 'a ticket seller works the office window');
check(!!c?.resident && c.resident.job?.title === 'Ticket seller', `a census resident: ${c?.resident?.identity?.name} · ${c?.resident?.job?.title}`);
// Covering them: aim held, a loaded gun, pointed at them.
// One input a tick, queued as the client sends them (scripts/robbery.ts does the same).
const cover = (pl: typeof owner) => () => {
  const p = ped(pl), k = clerk();
  if (!k) return;
  const input = [...pl.last] as typeof pl.last;
  input[0] = pl.last[0] + 1;
  input[1] = 0; input[2] = 0; input[3] = 0; input[4] = 0; input[5] = Math.atan2(k.body.y - p.body.y, k.body.x - p.body.x); input[6] = BTN.aim; input[7] = -1;
  pl.queue.push(input);
};
for (const pl of [owner, robber]) { const p = ped(pl); p.wi = giveWeapon(p, weaponIndex('pistol'), 60); }
w.rng.next = () => 0.99; // nobody goes for a gun

book().till = 5000;
stand(owner, o.x - (c!.body.x - o.x) * 3, o.y - (c!.body.y - o.y) * 3);
tick(30 * 2, cover(owner));
check(!z.tills.holdUps.size && book().till === 5000, 'the owner covering their own staff is nothing');
stand(owner, away.x, away.y);

const cash0 = robber.cash;
stand(robber, o.x - (c!.body.x - o.x) * 3, o.y - (c!.body.y - o.y) * 3);
tick(30, cover(robber));
check(z.tills.holdUps.size === 1 && clerk()?.ai?.task === 'surrender', 'hands up');
tick(30 * 4, cover(robber));
check(robber.heat >= WANTED[RULES.robWanted - 1].heat, `the alarm: ${robber.heat} heat`);
const guards = [...w.peds.values()].filter((p) => p.spec.id === 'guard' && p.ai?.task === 'attack' && p.ai.target === ped(robber).id);
check(guards.length === 1, `the zoo's guard comes for the robber (${guards.length})`);
tick(30 * 8, cover(robber));
check(book().till < 1 && robber.cash - cash0 === 5000, `the till emptied: +$${robber.cash - cash0}`);
check(!z.tills.holdUps.size, 'and it\'s over');
check(texts.some((t) => t.startsWith('Owner:') && t.includes('$5,000')), 'the owner hears what was taken');
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
