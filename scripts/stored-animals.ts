// Headless check that a player's horses and trailers come through a city restart (server/reset.ts)
// and can be had with no home to take them out at: a horse in storage comes around a corner to the
// whistle (systems/horseboxes.ts storedHorse), and a second, one that was riding in a trailer now in
// storage, when it's picked in the phone's Cars app (systems/mounts.ts callHorse); a truck with its horse trailer is driven up from the phone's Cars app, and a rig left
// unhitched comes in its two pieces, the cab driven up and the trailer dropped off at the curb
// (systems/carDelivery.ts), with no second rig made for it. The owner's told how on joining.
// `npx tsx scripts/stored-animals.ts`
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-stables-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { SAVE_VERSION } = await import('../src/server/persist');
const { callMount } = await import('../src/server/game/systems/mounts');
const { callCar, carComing } = await import('../src/server/game/systems/carDelivery');
const { deterministic } = await import('../src/server/game/determinism');
type Player = import('../src/server/game/entities').Player;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
deterministic();

// The old world's save: a rider with two horses, one riding in the trailer of their dually rig, and
// a gooseneck rig they'd left unhitched (its cab and its trailer apart).
const first = new Room('STBL', RULES.citySeed);
first.stop();
first.persist();
const file = join(dir, 'room-STBL.json'), old = JSON.parse(readFileSync(file, 'utf8'));
const owner = 'player:guest:rider', vi = vehicleIndex;
const V = { horse: '1000000a-0000-4000-8000-000000000001', boxed: '1000000a-0000-4000-8000-000000000002', rig: '1000000a-0000-4000-8000-000000000003',
  box: '1000000a-0000-4000-8000-000000000004', cab: '1000000a-0000-4000-8000-000000000005', goose: '1000000a-0000-4000-8000-000000000006' };
const reg = (vin: string, model: string, extra = {}) => ({ vin, model, color: 2, hp: VEHICLES[vi(model)].hp, angle: 0, at: { x: 900, y: 900 },
  parked: { x: 900, y: 900 }, owner, taken: false, reported: false, disguised: false, ...extra });
Object.assign(old, {
  profiles: { ...old.profiles, 'guest:rider': { cash: 100, bank: 0, garage: [vi('quarter_horse'), vi('paint_horse'), vi('horse_rig'), vi('goose_rig')], owned: [], felonies: {}, deaths: 0 } },
  vehicles: [...(old.vehicles ?? []), reg(V.horse, 'quarter_horse'), reg(V.boxed, 'paint_horse', { stored: true, boxedIn: V.box }),
    reg(V.rig, 'horse_rig', { freight: { vin: V.box, owner, color: 2, hp: 400, taken: false, reported: false, disguised: false } }),
    reg(V.cab, 'dually'), reg(V.goose, 'goose_rig_trailer')],
});
writeFileSync(file, JSON.stringify({ ...old, version: SAVE_VERSION - 1 }));

// The city restarts: all five kept in storage, the boxed horse still in its (stored) trailer.
const room = new Room('STBL', RULES.citySeed);
room.stop();
const w = room.world, registry = w.registry;
const all = Object.values(V).filter((v) => v !== V.box).map((v) => registry.find(v));
check(all.every((r) => r?.stored && r.owner === owner), `the horses, the rig and the unhitched rig's pieces are kept in storage (${all.filter((r) => r?.stored).length} of 5)`);
check(registry.find(V.boxed)?.boxedIn === V.box, 'the horse in the trailer stays in it');

// They join, and are told where everything is and how to get it.
const said: string[] = [];
const pl = room.join('Rider', { send: (s: string) => { if (s.includes('city changed')) said.push(s); }, close: () => {} }) as Player;
room.stop();
const told = said.join(' ');
check(told.includes('Whistle') && told.includes(VEHICLES[vi('quarter_horse')].name) && told.includes(VEHICLES[vi('paint_horse')].name), 'told their horses come to the whistle');
check(told.includes('Cars app') && told.includes(VEHICLES[vi('horse_rig')].name) && told.includes(VEHICLES[vi('goose_rig_trailer')].name), 'told the rig and the trailer come from the Cars app');
check(!told.includes('garage'), 'with no home\'s garage needed');
const mine = () => [...registry.owned(owner) ?? []];
check(!mine().some((r) => r.model === 'goose_rig'), `the unhitched rig isn't made again on joining (${mine().map((r) => r.model).join(', ')})`);

// Out in the street, on foot.
const me = w.peds.get(pl.pid)!;
const node = w.city.nodes[Math.floor(w.city.nodes.length / 3)];
me.body.x = node.x; me.body.y = node.y;
w.rebuildHashes();
const run = (s: number) => { for (let t = 0; t < s * 30; t++) { pl.wanted = 0; pl.heat = 0; room.tick(); } };
const far = (v: { body: { x: number; y: number } }) => Math.hypot(v.body.x - me.body.x, v.body.y - me.body.y);

// The whistle: a horse in storage comes around a corner out of sight, and on to them.
callMount(w, pl);
const horse = w.vehicles.get(pl.mount ?? 0);
const r1 = horse && registry.get(horse);
check(!!horse && !!r1 && !r1.stored && horse.calledBy === pl.id && far(horse) > 40 && far(horse) < 90,
  `a whistle brings one of their horses out of storage, out of sight (${r1?.model} at ${horse ? Math.round(far(horse)) : '-'} m)`);
const d0 = horse ? far(horse) : 0;
run(20);
check(!!horse && far(horse) < d0 * 0.6, `and it comes to them (${Math.round(d0)} m, then ${horse ? Math.round(far(horse)) : '-'} m)`);
// The other, picked in the Cars app, out of the trailer that's in storage.
pl.callT = 0;
callCar(w, pl, vi('paint_horse'));
const second = w.vehicles.get(pl.mount ?? 0), r2 = second && registry.get(second);
check(!!second && second !== horse && !!r2 && !r2.stored && !r2.boxedIn && r2.vin === V.boxed && second.calledBy === pl.id,
  `the Cars app brings the other, out of the stored trailer (${r2?.model}, ${r2?.boxedIn ? 'still boxed' : 'out'})`);
run(20);
check(!!second && far(second) < 20, `and it comes too (${second ? Math.round(far(second)) : '-'} m)`);

// The Cars app: the rig is driven up by a valet.
pl.callT = 0;
callCar(w, pl, vi('horse_rig'));
check(!!carComing(w, pl), 'the dually and its horse trailer are driven up from storage (on the map)');
run(100);
const rig = registry.liveVehicle(V.rig);
check(!!rig && !registry.find(V.rig)!.stored && far(rig) < 130, `and parked near them (${rig ? Math.round(far(rig)) : '-'} m)`);
// The unhitched gooseneck: the cab driven up, then the trailer left at the curb.
const got: string[] = [];
for (let n = 0; n < 2; n++) {
  pl.callT = 0;
  callCar(w, pl, vi('goose_rig'));
  run(100);
  got.push(...[V.cab, V.goose].filter((v) => registry.liveVehicle(v) && !registry.find(v)!.stored && !got.includes(v)));
}
const trailer = registry.liveVehicle(V.goose);
check(got.length === 2 && !!trailer && far(trailer) < 130, `the unhitched rig comes in its two pieces, the trailer dropped off (${got.length} of 2; trailer ${trailer ? Math.round(far(trailer)) : '-'} m)`);

console.log(failures ? `${failures} stored-animal check(s) FAILED` : 'all stored-animal checks passed');
process.exit(failures ? 1 : 0);
