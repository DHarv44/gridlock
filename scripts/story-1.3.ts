// Headless play-through of 1.3 "Leave With Neighbor" (content/story/act1/1.3.json) on a real room:
// the marker once 1.2's passed, Maple Court (eight houses side by side, the same row every time),
// Linda on her lawn and Kevin in her back yard, a box door to door (nobody in, a dog that goes for
// you, a door that stays shut, Linda who takes them all), Dana home wanting hers, round the back
// unseen, and the ending; then Linda catching you, docked and reported. `npx tsx scripts/story-1.3.ts`
export {};
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { seatPed, unseatPed } = await import('../src/server/game/factory');
type S2C = import('../src/shared/protocol').S2C;
type Point = { x: number; y: number };

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const got: S2C[] = [];
const room = new Room('ST13', RULES.citySeed);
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

// ── The marker, once 1.2's passed. ──
pl.met.add('story:1.1'); pl.met.add('story:1.2');
tick(20);
const m13 = (last('story')?.markers ?? []).find((m) => m[0] === '1.3');
check(!!m13, '1.3\'s marker shows once 1.2 is passed');
check(got.some((m) => m.t === 'text' && m.body.includes('Neighborhood Route')), 'Swifty texts you about a Neighborhood Route');
put({ x: m13![4] + 40, y: m13![5] }); tick(2); put({ x: m13![4], y: m13![5] }); tick(3);
check(run()?.mission.id === '1.3', '1.3 starts');

// ── Maple Court. ──
const houses = ['hollis', 'ortega', 'pruitt', 'gary', 'linda', 'dana', 'kim', 'wexler'];
{
  const lots = houses.map((h) => w.city.lots[spot(`house:${h}`).lot!]);
  const nextDoor = lots.every((l, i) => !i || (l.block === lots[0].block && l.front === lots[0].front));
  const gaps = lots.slice(1).map((l, i) => far(spot(`house:${houses[i + 1]}`), spot(`house:${houses[i]}`)));
  check(nextDoor && gaps.every((g) => g > 8 && g < 40), `eight houses side by side on one street (${gaps.map(Math.round).join(', ')} m apart)`);
  const depot = w.city.services.find((s) => s.verb === 'depot')!;
  check(far(spot('house:hollis'), depot) >= 250, `a drive from the depot (${Math.round(far(spot('house:hollis'), depot))} m)`);
  const linda = w.peds.get(run()!.actors.get('linda')!);
  check(!!linda && far(linda.body, spot('lawn:linda')) < 2.5, 'Linda is out on her lawn');
  const kevin = w.vehicles.get(run()!.vehicles.get('kevin')!);
  check(kevin?.spec.id === 'camel' && far(kevin.body, spot('yard:linda')) < 4, 'Kevin, a camel, is in her back yard');
}

const van = w.vehicles.get(run()!.vehicles.get('van')!)!;
seatPed(w, me, van, 0); tick(3);
check(run()!.objective === 'Drive to Maple Court', `"${run()!.objective}"`);
check(said('103.3 Linda Live', 'boundaries'), 'Linda Live is on the radio');
Object.assign(van.body, { ...spot('kerb:hollis'), vx: 0, vy: 0 }); tick(3);
unseatPed(w, me, true); tick(2);

/** A door step: a box from the van if you've none, carried to the door, the knock waited out. */
function door(h: string, knock: number): void {
  check(step()?.do === 'door', `on to ${h}'s door (${step()?.do})`);
  if (!me.carrying) { put(run()!.point!.hint ?? run()!.point!); tick(2); }
  check(!!me.carrying, `${h}: carrying a box ("${run()!.objective}")`);
  put(spot(`house:${h}`)); tick(2);
  secs(knock + 0.5);
}

door('hollis', 3);
check(!me.carrying && said('Mrs. Hollis', 'vitamins'), 'Mrs. Hollis takes hers');
door('ortega', 6);
check(!!me.carrying && said('Swifty', 'Leave With Neighbor'), 'nobody in at the Ortegas\': still holding it');
const dog = run()!.dogs?.[0], dv = dog && w.vehicles.get(dog.vid);
check(dv?.spec.id === 'dog' && far(dv.body, spot('lawn:pruitt')) < 4, 'a dog in Mr. Pruitt\'s front yard');
const hp = me.hp, from = dv ? far(dv.body, spot('house:pruitt')) : 0;
door('pruitt', 4);
check(!!dv && far(dv.body, me.body) < 2 && me.hp < hp, `it goes for you at his door (${from.toFixed(1)} m → ${far(dv!.body, me.body).toFixed(1)} m, ${hp} → ${me.hp} hp)`);
check(said('Biscuit', 'RAWF') && !!me.carrying && said('Mr. Pruitt', 'Try Gary'), 'Biscuit barks; Mr. Pruitt won\'t open up; still holding it');
door('gary', 6);
check(!!me.carrying && said('Gary', 'podcast'), 'Gary won\'t open the door');
// Clear of the dog: it gives up and goes home.
// Wait for the return trip, bounded so a dog stuck at a fence still fails.
put(spot('kerb:wexler')); secs(6);
for (let n = 0; n < 300 && dv && far(dv.body, spot('house:pruitt')) >= 6; n++) tick();
check(!!dv && far(dv.body, spot('house:pruitt')) < 6, `well clear, the dog goes home (${far(dv!.body, spot('house:pruitt')).toFixed(1)} m from its door)`);
door('linda', 0); secs(1);
check(!me.carrying && said('Linda', 'protecting it'), 'Linda takes it, to protect it');
door('dana', 6);
check(!!me.carrying, 'nobody in at Dana\'s');
door('linda', 0);
door('kim', 6);
door('linda', 0);
check(!me.carrying && said('Linda', 'Kevin will keep an eye'), 'three with Linda');
door('wexler', 3);
check(!me.carrying && said('Wexler', 'never saw me'), 'Wexler takes his: the route\'s done');

// ── Dana's home. ──
tick(2);
const dana = w.peds.get(run()!.actors.get('dana')!);
check(!!dana && step()?.do === 'go', `Dana's home: "${run()!.objective}"`);
put(dana!.body); tick(3);
const linda = w.peds.get(run()!.actors.get('linda')!)!;
check(run()!.objective === 'Ask Linda for Dana\'s parcel', `"${run()!.objective}"`);
put(linda.body); tick(4);
const sight = last('storySight');
check(said('Linda', 'remember a parcel') && sight?.ped === linda.id && (sight.range ?? 0) > 0, 'she never had it; she\'s watching (the client draws what she sees)');
const watchStep = run()!.step - 1;
// Test arrival on the same patch of lawn, allowing up to five seconds for the walk.
secs(1);
for (let n = 0; n < 120 && far(linda.body, spot('lawn:linda')) >= 1.5; n++) tick();
check(far(linda.body, spot('lawn:linda')) < 1.5, 'back on her lawn');
// Round the back, out of her sight: the house is between you.
put(spot('yard:linda')); tick(3);
check(!!me.carrying && !run()!.vars.caught, 'round the back unseen: Dana\'s parcel');
put(spot('house:dana')); secs(2);
check(said('Dana', 'That tracks') && !me.carrying, 'Dana gets hers');
check(last('storySight')?.ped === 0, 'Linda stops watching');
seatPed(w, me, van, 0); tick(3);
check(said('103.3 Linda Live', 'Kevin knows'), 'back on the air, Linda knows something\'s gone');
for (let k = 0; k < 90 && step()?.do !== 'go'; k++) tick();
Object.assign(van.body, { x: run()!.point!.x, y: run()!.point!.y, vx: 0, vy: 0 });
const cash = pl.cash;
secs(1);
check(!run() && pl.met.has('story:1.3') && pl.cash === cash + 200, `1.3 passed, paid $${pl.cash - cash}`);

// ── Caught: in her sight on her property. ──
pl.met.delete('story:1.3');
unseatPed(w, me, true);
room.story.devStart(pl, '1.3', watchStep);
tick(3);
// (Starting part way in boards you into the van: out of it.)
if (me.vehicle) unseatPed(w, me, true);
const l2 = w.peds.get(run()!.actors.get('linda')!)!;
secs(1);
// In front of her on her front lawn: clear ground (not in a car on the drive), nothing between you.
const out = spot('lawn:linda').angle, lot = w.city.lots[spot('house:linda').lot!].rect;
const front = [0, 0.4, -0.4, 0.8, -0.8].flatMap((a) => [2, 3, 4].map((d) => ({ x: l2.body.x + Math.cos(out + a) * d, y: l2.body.y + Math.sin(out + a) * d })))
  .find((q) => q.x > lot.x0 && q.x < lot.x1 && q.y > lot.y0 && q.y < lot.y1 && !w.statics.resolveCircle({ ...q }, 0.5) && !w.statics.raycast(l2.body.x, l2.body.y, q.x, q.y, 1.3));
check(!!front, 'somewhere on her lawn in plain sight');
put(front!);
// Her sweep: wait until she's looking your way (at most one period).
for (let k = 0; k < 300 && !run()?.vars.caught; k++) tick();
check(!!run()?.vars.caught && said('Linda', 'my YARD') && run()!.docked === 40, 'seen on her property: caught, $40 docked');
check(got.some((m) => m.t === 'text' && m.body.includes('reported you')), 'she reports you to Swiftbox');

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
