// Headless play-through of 1.4 "Special Handling" (content/story/act1/1.4.json) on a real room: the
// marker once 1.3's passed, Benny's three boxes with no stickers, his house on the suburb row nearest
// Brickfield (one you can walk into), each box carried into his front room, the kid next door filming,
// Benny turning up to pay the kid in sneakers, the stash and the tour, paid. `npx tsx scripts/story-1.4.ts`
import { rmSync } from 'node:fs';
rmSync('data-smoke/story14', { recursive: true, force: true });
process.env.GRIDLOCK_DATA = 'data-smoke/story14';
const { Room } = await import('../src/server/room');
const { DISTRICTS, RULES } = await import('../src/shared/packs');
const { seatPed, unseatPed } = await import('../src/server/game/factory');
const { roomAt } = await import('../src/server/game/ai/doors');
type S2C = import('../src/shared/protocol').S2C;
type Point = { x: number; y: number };

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const got: S2C[] = [];
const room = new Room('ST14', RULES.citySeed);
room.stop();
const pl = room.join('Driver', { send: (s: string) => got.push(JSON.parse(s)), close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, me = w.peds.get(pl.pid)!;
const tick = (n = 1) => { for (let i = 0; i < n; i++) room.tick(); };
const secs = (s: number) => tick(Math.ceil(s * 30) + 2);
const last = <T extends S2C['t']>(t: T) => [...got].reverse().find((m) => m.t === t) as Extract<S2C, { t: T }> | undefined;
const put = (p: Point) => { me.body.x = p.x; me.body.y = p.y; me.body.vx = me.body.vy = 0; };
const run = () => pl.storyRun;
const step = () => run()?.mission.steps[run()!.step];
const spot = (ref: string) => run()!.spots![ref];
const said = (who: string, bit: string) => got.some((m) => m.t === 'storyLines' && m.lines.some(([n, t]) => n === who && t.includes(bit)));
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const actor = (id: string) => w.peds.get(run()!.actors.get(id) ?? 0);

pl.met.add('story:1.1'); pl.met.add('story:1.2'); pl.met.add('story:1.3');
tick(20);
const m14 = (last('story')?.markers ?? []).find((m) => m[0] === '1.4');
check(!!m14 && m14[2] === 'Benny', '1.4\'s marker shows once 1.3 is passed (from Benny)');
check(got.some((m) => m.t === 'text' && m.from === 'Benny' && m.body.includes('favour')), 'Benny texts you for a favour');
put({ x: m14![4] + 40, y: m14![5] }); tick(2); put({ x: m14![4], y: m14![5] }); tick(3);
check(run()?.mission.id === '1.4', '1.4 starts');

// Benny's place: the suburb row nearest Brickfield, a house you can walk into.
{
  const inside = spot('inside:benny'), lot = w.city.lots[spot('house:benny').lot!];
  const r = roomAt(w, inside.x, inside.y);
  check(!!r && r.place.lot === lot.id, 'Benny\'s house has a front room to carry the boxes into');
  const brick = DISTRICTS.findIndex((d) => d.name === 'Brickfield');
  const blocks = w.city.blocks.filter((b) => b.district === brick);
  const near = Math.min(...blocks.map((b) => far(spot('house:benny'), { x: (b.rect.x0 + b.rect.x1) / 2, y: (b.rect.y0 + b.rect.y1) / 2 })));
  check(near < 700, `by Brickfield (${Math.round(near)} m from its nearest block)`);
}
const scene = last('storyPlay');
check(!!scene?.scene && said('Benny', 'Special handling') === false, 'the scene at the depot plays first');
room.onMessage(pl, { t: 'storyAck', id: scene!.id }); tick(2);
const van = w.vehicles.get(run()!.vehicles.get('van')!)!;
seatPed(w, me, van, 0); tick(3);
check(!actor('benny') && said('Swifty', 'Unscheduled trip'), 'Benny goes; Swifty notices the trip');
check(run()!.objective.startsWith('Take the boxes to Benny\'s place'), `"${run()!.objective}"`);
Object.assign(van.body, { ...spot('kerb:benny'), vx: 0, vy: 0 }); tick(3);
unseatPed(w, me, true); tick(2);

function carryIn(n: number): void {
  check(step()?.do === 'door', `box ${n}: ${step()?.do}`);
  put(run()!.point!.hint ?? run()!.point!); tick(2);
  check(!!me.carrying, `box ${n}: out of the van ("${run()!.objective}")`);
  put(spot('inside:benny')); tick(3);
  check(!me.carrying, `box ${n}: carried into his front room`);
}
carryIn(1);
check(said('', 'Floor to ceiling'), 'his front room is full of boxes');
tick(2);
check(!!actor('kid') && said('Kid next door', 'my channel'), 'the kid next door films you');
carryIn(2);
tick(3);
const benny = actor('benny');
check(!!benny && far(benny.body, spot('kerb:benny')) < 6 && said('Benny', 'What size'), 'Benny turns up and talks to the kid');
carryIn(3);
check(said('Benny', 'two pairs') && said('Kid next door', 'What van'), 'he pays the kid in sneakers');
tick(3);
const panels = last('storyPlay');
check(!!panels?.panels?.length && panels.panels[0].art === 'stash', `the stash (${panels?.panels?.length} panels)`);
check(!!actor('benny') && roomAt(w, actor('benny')!.body.x, actor('benny')!.body.y)?.place.lot === spot('house:benny').lot, 'Benny\'s inside for the tour');
room.onMessage(pl, { t: 'storyAck', id: panels!.id }); tick(2);
check(said('Benny', 'I just help gravity') && said('Benny', 'I take a quarter'), 'the tour');
const cash = pl.cash;
secs(22);
check(!run() && pl.met.has('story:1.4') && pl.cash === cash + 100, `1.4 passed, paid $${pl.cash - cash}`);

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
