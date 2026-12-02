// Headless check of the connection reports behind the performance panel's player lines: the client
// (client/net/netStats.ts) gathers pulls, input gaps and snapshot gaps between pings; the room counts
// the ticks it held a player for a late input or ran them on a stale one, keeps the report (ping,
// junk clamped) and sends it out with the next performance sample. `npx tsx scripts/netstats.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/netstats';
const { Room } = await import('../src/server/room');
const { NetStats } = await import('../src/client/net/netStats');
const { BTN } = await import('../src/shared/protocol');
type Perf = import('../src/shared/protocol').RoomPerformance;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// The client's side: two pulls (one big), inputs 33 ms apart but one 400 ms stall, snapshots
// 66 ms apart but one 250 ms wait.
const ns = new NetStats();
let t = 0;
for (let k = 0; k < 10; k++) ns.input(t += k === 5 ? 400 : 33);
t = 0;
for (const [gap, pulled] of [[66, 0], [66, 0.2], [250, 1.6], [66, 0.7], [66, 0]] as const) ns.snapshot(pulled, t += gap);
const r = ns.report(118.4, 131.6);
check(r.rtt === 118 && r.delay === 132, `ping and delay rounded (${r.rtt}, ${r.delay})`);
check(r.snap === 1.6 && r.snaps === 2, `largest pull and pulls over half a metre (${r.snap} m, ${r.snaps}×)`);
check(r.stall === 400 && r.gap === 250, `longest input gap and snapshot gap (${r.stall}, ${r.gap} ms)`);
const r2 = ns.report(118, 130);
check(r2.snap === 0 && r2.snaps === 0 && r2.stall === 0 && r2.gap === 0, 'each report starts afresh');

// The room's side.
const room = new Room('NETS', 4242);
room.stop();
const out: string[] = [];
const pl = room.join('Vic', { send: (d: string) => out.push(d), close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
let seq = 0;
const feed = (ticks: number) => { for (let k = 0; k < ticks; k++) { pl.queue.push([++seq, 0, 0, 0, 0, 0, 0, -1]); room.tick(); } };
feed(10);
// Inputs stop for 20 ticks: held for the first 8, then run on the last one.
for (let k = 0; k < 20; k++) room.tick();
feed(5);
check(pl.held === 8 && pl.stale === 12, `the room held them 8 ticks, then ran 12 on a stale input (${pl.held}, ${pl.stale})`);
room.onMessage(pl, { t: 'ping', ts: 1, net: { rtt: 140, delay: 130, snap: 1.6, snaps: 2, stall: 700, gap: 250 } });
check(pl.ping === 140, `their ping is recorded for the scoreboard (${pl.ping})`);
check(pl.net?.held === 8 && pl.net.stale === 12 && pl.net.name === 'Vic', 'the report carries the held and stale ticks, and their name');
check(pl.held === 0 && pl.stale === 0, 'and the counts start again for the next report');
room.onMessage(pl, { t: 'ping', ts: 2, net: { rtt: -5, delay: 'x', snap: 1e9, snaps: NaN, stall: Infinity, gap: 3 } as never });
check(pl.net?.rtt === 0 && pl.net.delay === 0 && pl.net.snap === 1e4 && pl.net.snaps === 0 && pl.net.stall === 1e6, 'junk in a report is clamped');
room.onMessage(pl, { t: 'ping', ts: 3 });
check(pl.net?.gap === 3, 'a ping without a report (an older client) leaves the last one');

// The next performance sample (a second of the room's own clock) carries it.
out.length = 0;
room.start();
await new Promise((res) => setTimeout(res, 1300));
room.stop();
const perf = out.map((d) => JSON.parse(d) as { t: string; room?: Perf }).find((m) => m.t === 'perf')?.room;
check(!!perf?.net?.some((n) => n.name === 'Vic'), 'the performance sample lists their connection');

console.log(failures ? `${failures} check(s) failed` : 'all netstats checks passed');
process.exit(failures ? 1 : 0);
