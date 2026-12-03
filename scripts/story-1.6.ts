// Headless play-through of 1.6 "How's My Driving?" (content/story/act1/1.6.json) on a real room: the
// marker once 1.5's passed, the sticker, a Standard Route of four that the app keeps adding to (two
// more, then one), Linda Live's caller and the bucket hat, the van back in its bay, both phones
// buzzing (fired), Benny getting out (one of him), security, paid off; and no more shifts after.
// `npx tsx scripts/story-1.6.ts`
import { rmSync } from 'node:fs';
rmSync('data-smoke/story16', { recursive: true, force: true });
process.env.GRIDLOCK_DATA = 'data-smoke/story16';
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { seatPed, unseatPed } = await import('../src/server/game/factory');
type S2C = import('../src/shared/protocol').S2C;
type Point = { x: number; y: number };

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const got: S2C[] = [];
const room = new Room('ST16', RULES.citySeed);
room.stop();
const pl = room.join('Driver', { send: (s: string) => got.push(JSON.parse(s)), close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, me = w.peds.get(pl.pid)!;
const tick = (n = 1) => { for (let i = 0; i < n; i++) room.tick(); };
const last = <T extends S2C['t']>(t: T) => [...got].reverse().find((m) => m.t === t) as Extract<S2C, { t: T }> | undefined;
const put = (p: Point) => { me.body.x = p.x; me.body.y = p.y; me.body.vx = me.body.vy = 0; };
const run = () => pl.storyRun;
const step = () => run()?.mission.steps[run()!.step];
const said = (who: string, bit: string) => got.some((m) => (m.t === 'storyLines' ? m.lines : m.t === 'storyPlay' ? m.scene?.lines ?? [] : []).some(([n, t]) => n === who && t.includes(bit)));
const ack = () => { const p = last('storyPlay'); if (p) room.onMessage(pl, { t: 'storyAck', id: p.id }); tick(2); };

for (const id of ['1.1', '1.2', '1.3', '1.4', '1.5']) pl.met.add(`story:${id}`);
tick(20);
const m16 = (last('story')?.markers ?? []).find((m) => m[0] === '1.6');
check(!!m16 && m16[2] === 'Swifty', '1.6\'s marker shows once 1.5 is passed (from Swifty)');
check(got.some((m) => m.t === 'text' && m.from === 'Swifty' && m.body.includes('Standard Route')), 'Swifty texts: a Standard Route');
put({ x: m16![4] + 40, y: m16![5] }); tick(2); put({ x: m16![4], y: m16![5] }); tick(3);
check(run()?.mission.id === '1.6', '1.6 starts');
check(last('storyPlay')?.panels?.[0]?.text?.includes('HOW\'S MY DRIVING') === true, 'the sticker on the van\'s back door');
ack();
check(!!last('storyPlay')?.scene && said('Benny', 'Nobody has ever called that'), 'Benny: nobody calls that');
ack();
const van = w.vehicles.get(run()!.vehicles.get('van')!)!, bennyId = run()!.actors.get('benny')!;
seatPed(w, me, van, 0); tick(3);
check(van.seats.includes(bennyId) && said('103.3 Linda Live', 'back from my break'), 'Benny rides along; Linda Live is back from her break');

/** Every drop of the current `deliver` step: pull up, take the box, carry it to the door (or in). */
function route(): number {
  let n = 0;
  const at = run()!.step;
  for (let k = 0; k < 12 && run()?.step === at && step()?.do === 'deliver'; k++) {
    const s = run()!.s as { drops: { door: Point; street: Point; entry?: Point; what: string }[]; i: number };
    const drop = s.drops[s.i];
    if (me.vehicle !== van.id) seatPed(w, me, van, 0);
    Object.assign(van.body, { x: drop.street.x, y: drop.street.y, vx: 0, vy: 0 }); tick(2);
    unseatPed(w, me, true); tick(2);
    put(run()!.point!.hint ?? run()!.point!); tick(2);
    if (drop.entry) { put(drop.entry); tick(2); }
    put(drop.door); tick(3);
    n++;
  }
  return n;
}
check(route() === 4, 'four drops: a Standard Route');
check(said('Swifty', 'Two drops have been added') && said('Benny', 'not what standard means'), 'the app adds two');
check(route() === 2, 'two more delivered');
check(said('Caller, on 103.3', 'driving like a MANIAC') && said('Caller, on 103.3', 'calling it right now'), 'a caller on Linda Live: the van, the bucket hat, the sticker');
check(said('Swifty', 'One more drop'), 'and one more');
check(route() === 1, 'the last one delivered');
check(step()?.do === 'go' && run()!.objective.startsWith('Park the van back at the depot'), `"${run()!.objective}"`);

// Back in the bay: fired.
seatPed(w, me, van, 0);
Object.assign(van.body, { x: run()!.point!.x, y: run()!.point!.y, vx: 0, vy: 0 }); tick(3);
check(got.some((m) => m.t === 'text' && m.from === 'Swifty' && m.body.includes('excessive customer feedback')), 'Swifty fires you by text: excessive customer feedback');
check(said('Benny', 'didn\'t even change the font'), 'Benny\'s phone too');
const benny = w.peds.get(bennyId)!;
const bennies = [...w.peds.values()].filter((p) => p.npcName === 'Benny' && !p.dead).length;check(!benny.vehicle && run()!.actors.get('benny') === bennyId && bennies === 1, `Benny gets out of the van (${bennies} of him)`);
check(!!last('storyPlay')?.scene && said('Depot security', 'I\'ll walk you out'), 'security walks you out');
ack();
check(said('Benny', 'Seven. That\'s a personal best'), 'Benny: seven, a personal best');
const cash = pl.cash;
for (let k = 0; k < 20 * 30 && run(); k++) tick();
check(!run() && pl.met.has('story:1.6') && pl.cash === cash + 120, `1.6 passed, paid $${pl.cash - cash}`);
tick(40);
check(!(last('story')?.markers ?? []).some((m) => m[0] === 'shift'), 'fired: no more Swiftbox shifts');

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
