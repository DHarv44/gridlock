// Headless checks of the zoo's visitors (docs/ZOO.md slice 4b; server game/zoo/zooVisitors.ts, zooTour.ts):
// - With a player near and the gates open, visitors come in at the gate, one a second, up to as many
//   as the book has in (at most the pack's `visitors.most`).
// - A resident whose day out is at the zoo comes as themselves; the rest are out-of-towners.
// - They keep to the paving: along the promenade, then a while at a pen's front looking in.
// - Their day out over, a resident heads for the gate; at closing everyone does.
// - With nobody near, nobody's drawn.
// `npx tsx scripts/zoo-visitors.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/zoo-visitors';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/zoo-visitors', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { outAlone } = await import('../src/server/game/census');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ZVIS', RULES.citySeed);
room.stop();
const pl = room.join('Looker', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, z = room.zoos;
const gk = w.city.grounds!.findIndex((x) => x.office), g = w.city.grounds![gk], lot = w.city.services[g.place].lot;
type Visitor = { ped: number; resident?: { id: number }; leaving: boolean };
const vz = z.visitors as unknown as { walking: Map<number, Visitor[]>; regularsAt: number };
const list = () => vz.walking.get(gk) ?? [];
const book = () => (z as unknown as { books: { arrivals: number[] }[] }).books[0];
const me = w.peds.get(pl.pid)!;
const prom = g.paths[2];
const stand = (x: number, y: number) => { me.body.x = x; me.body.y = y; me.body.vx = 0; me.body.vy = 0; };
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = Math.max(me.hp, 50); room.tick(); } };

// Noon, a player on the promenade, a resident's day out at the zoo now.
w.gameMinutes = 12 * 60 + 2;
stand((prom.x0 + prom.x1) / 2, (prom.y0 + prom.y1) / 2);
const census = w.services!.census;
const r = census.residents.find((x) => !x.deceased && !x.walk && outAlone(x) && !w.services!.pool.live(x) && !x.job?.role && !x.side)!;
r.outings = [{ lot, at: 12 * 60, stay: 30 }];
vz.regularsAt = -Infinity;
book().arrivals = [60];
tick(30 * 2);
const first = list()[0], fp = first && w.peds.get(first.ped);
check(!!first && first.resident === r && fp?.resident === r && fp.npcName === r.identity?.name, `the first in is the resident on their day out: ${fp?.npcName}`);
tick(30 * 30);
const n = list().length, peds = list().map((v) => w.peds.get(v.ped)!).filter(Boolean), staying = list().filter((v) => !v.leaving).length;
check(staying >= 20 && staying <= 24, `${staying} visitors about, one in a second up to the pack's 24 (${n - staying} leaving)`);
check(peds.filter((p) => !p.resident).length > 0, 'the rest are out-of-towners');
const inPen = peds.filter((p) => g.pens.some((q) => p.body.x > q.rect.x0 && p.body.x < q.rect.x1 && p.body.y > q.rect.y0 && p.body.y < q.rect.y1));
const inGrounds = peds.filter((p) => p.body.x > g.rect.x0 && p.body.x < g.rect.x1 && p.body.y > g.rect.y0 && p.body.y < g.rect.y1);
check(inPen.length === 0 && inGrounds.length === peds.length, `all on the grounds, none in a pen (${inGrounds.length}/${peds.length})`);
tick(30 * 25);
const looking = list().map((v) => w.peds.get(v.ped)?.ai?.post?.doing).filter((d) => d?.startsWith('Looking'));
check(looking.length > 0, `some at a pen's front looking in ("${looking[0]}", ${looking.length} of ${list().length})`);

// The resident's day out is over (12:30): they head for the gate.
w.gameMinutes = 12 * 60 + 40;
tick(30 * 2);
const rv = list().find((v) => v.resident === r);
check(!rv || rv.leaving, 'their day out over, the resident heads for the gate');

// Closing: everyone makes for the gate, and the grounds empty.
w.gameMinutes = 17 * 60 + 59;
tick(30 * 2);
check(list().every((v) => v.leaving), 'the gates shut: everyone heads out');
tick(30 * 90);
check(list().length < n / 2, `and the grounds empty (${list().length} still on their way out)`);

// Nobody near: nobody drawn.
w.gameMinutes = 12 * 60 + 5; book().arrivals = [80];
tick(30 * 8);
const before = list().length;
stand(g.gate.x + 600, g.gate.y + 600);
tick(30 * 2);
check(before > 0 && list().length === 0, `a player away, no visitors drawn (${before} → 0)`);
room.stop();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
