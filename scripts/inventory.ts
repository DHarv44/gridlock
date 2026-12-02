// The bag (server game/items): a saved character's bag comes along; items are used, bought over
// counters, fenced, given and sold between players, stashed at a property, taken out of a trunk;
// a death leaves the bag on the body for anyone, a bust loses the contraband, strangers' bodies
// and the street have things on them, and stashes outlive the room.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ITEMS, PROPERTIES, RULES, SERVICES, UNIVERSE, VEHICLES, itemIndex, pedWith, weaponIndex } from '../src/shared/packs';
import { PK } from '../src/shared/protocol';
import type { Player } from '../src/server/game/entities';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-items-'));
process.env.GRIDLOCK_DATA = dir;
try {
  const { Room } = await import('../src/server/room');
  const { sanitizeCharacter, progressOf } = await import('../src/server/characters');
  const { spawnPed, spawnVehicle } = await import('../src/server/game/factory');
  const { killPed } = await import('../src/server/game/combat/damage');
  const { put, holdsKey, saveBag, loadBag } = await import('../src/server/game/items/bag');
  const { giveWeapon } = await import('../src/server/game/factory');
  const { trunkAt } = await import('../src/server/game/items/itemUse');
  if (!ITEMS.length) { console.log(`${UNIVERSE.id} has no items: skipped.`); process.exit(0); }

  const inbox = new Map<string, { t: string }[]>();
  const conn = (name: string) => ({ send(s: string) { const m = JSON.parse(s); (inbox.get(name) ?? inbox.set(name, []).get(name)!).push(m); }, close() {} });
  const char = sanitizeCharacter({ id: 'tess-items', universe: UNIVERSE.id, name: 'Tess Tester', look: {}, cash: 5000, bank: 0, garage: [], felonies: {}, deaths: 0, respect: {},
    bag: [['sandwich', 2], ['lockpicks', 1], ['nonsense', 4], ['carkey', 1]] })!;
  assert.deepEqual(char.bag, [['sandwich', 2], ['lockpicks', 1]], 'unknown items and keys without a car are dropped');

  const room = new Room('ITEM', RULES.citySeed), w = room.world, items = room.items;
  const a = room.join('Tess', conn('a'), char) as Player, b = room.join('Bo', conn('b')) as Player;
  room.stop();
  assert.equal(typeof a, 'object'); assert.equal(typeof b, 'object');
  assert(inbox.get('a')!.some((m) => m.t === 'bag'), 'the bag is sent on joining');
  const ped = (pl: Player) => w.peds.get(pl.pid)!;
  const at = (pl: Player, x: number, y: number) => { Object.assign(ped(pl).body, { x, y, vx: 0, vy: 0 }); w.rebuildHashes(); };
  const count = (pl: Player, id: string) => pl.bag.filter((s) => s.i === itemIndex(id)).reduce((n, s) => n + s.n, 0);
  w.gameMinutes = 12 * 60;

  // Eating.
  ped(a).hp = 40;
  items.handle(a, { t: 'item', op: 'use', slot: 0 });
  assert.equal(ped(a).hp, 60); assert.equal(count(a, 'sandwich'), 1);

  // Over the counter: a service (gas kiosk) and a property's (corner store); a fence (chop shop).
  const gas = w.city.services.find((s) => SERVICES[s.spec].verb === 'gas' && s.counter)!;
  at(a, gas.counter!.x, gas.counter!.y);
  const cash = a.cash;
  assert.equal(room.items.buy(a, 'item', 'candy', gas.id), null);
  assert.equal(count(a, 'candy'), 1); assert.equal(a.cash, cash - ITEMS[itemIndex('candy')].price!);
  assert.equal(room.items.buy(a, 'item', 'medkit', gas.id), 'Not sold here.');
  const store = w.city.properties.find((p) => PROPERTIES[p.spec].id === 'corner_store')!;
  at(a, (store.counter ?? store).x, (store.counter ?? store).y);
  assert.equal(room.items.buy(a, 'goods', 'bandages', store.id), null);
  const chop = w.city.services.find((s) => SERVICES[s.spec].verb === 'chopshop')!;
  put(a.bag, itemIndex('watch'), 2, RULES.bagCapacity);
  at(a, chop.x, chop.y);
  const before = a.cash;
  assert.equal(room.items.buy(a, 'fence', String(a.bag.findIndex((s) => s.i === itemIndex('watch'))), chop.id), null);
  assert.equal(a.cash, before + 2 * ITEMS[itemIndex('watch')].value!); assert.equal(count(a, 'watch'), 0);

  // Between players: given, then sold.
  at(b, chop.x + 1.5, chop.y);
  items.handle(a, { t: 'item', op: 'give', slot: a.bag.findIndex((s) => s.i === itemIndex('candy')), to: b.id });
  assert.equal(count(b, 'candy'), 1);
  put(a.bag, itemIndex('phone'), 1, RULES.bagCapacity);
  const [ca, cb] = [a.cash, b.cash];
  items.handle(a, { t: 'item', op: 'offer', slot: a.bag.findIndex((s) => s.i === itemIndex('phone')), to: b.id, price: 50 });
  assert.equal(items.view(b).offer?.price, 50);
  items.handle(b, { t: 'item', op: 'accept' });
  assert.equal(count(b, 'phone'), 1); assert.equal(a.cash, ca + 50); assert.equal(b.cash, cb - 50);
  const row = (pl: Player, id: string) => pl.bag.find((s) => s.i === itemIndex(id));
  assert(row(b, 'phone')?.bought && row(b, 'candy')?.bought, 'paid for (from a player, or a counter and then given): bought');

  // The stash at a place of yours.
  room.econ.owners.set(store.id, a.ownerKey); a.owned.push(store.id);
  at(a, store.x, store.y);
  assert.equal(items.view(a).stash?.name, store.name);
  items.handle(a, { t: 'item', op: 'stash', slot: a.bag.findIndex((s) => s.i === itemIndex('bandages')) });
  assert.equal(count(a, 'bandages'), 0); assert.equal(items.view(a).stash!.items[0].id, 'bandages');

  // A parked car's trunk: with picks; then its key opens another without any.
  const car = VEHICLES.findIndex((v) => v.movement === 'wheels' && v.seats <= 4 && v.price > 0);
  const road = w.map.nearestNode(store.x + 60, store.y);
  const v = spawnVehicle(w, car, road.x, road.y, 0);
  at(a, road.x - v.spec.length / 2 - 0.6, road.y);
  assert.equal(trunkAt(w, a, ped(a))?.id, v.id, 'standing at the trunk with picks');
  items.handle(a, { t: 'item', op: 'trunk', vid: v.id });
  assert.equal(trunkAt(w, a, ped(a)), null, 'a trunk is gone through once');
  const v2 = spawnVehicle(w, car, road.x, road.y + 12, 0);
  a.bag = a.bag.filter((s) => !ITEMS[s.i].use || !('open' in ITEMS[s.i].use!));
  put(a.bag, itemIndex('carkey'), 1, RULES.bagCapacity, v2.vin);
  at(a, road.x - v2.spec.length / 2 - 0.6, road.y + 12);
  assert(holdsKey(a.bag, v2.vin) && trunkAt(w, a, ped(a))?.id === v2.id, 'its key opens it');

  // Busted: the contraband goes. Killed: the bag's left on the body, for anyone.
  put(a.bag, itemIndex('weed'), 1, RULES.bagCapacity);
  w.onBusted(a);
  assert.equal(count(a, 'weed'), 0);
  // What they bought (an item, a gun) stays with them through death; what they picked up doesn't.
  put(a.bag, itemIndex('sandwich'), 1, RULES.bagCapacity, undefined, true);
  const pistol = weaponIndex('pistol'), smg = weaponIndex('smg');
  giveWeapon(ped(a), pistol, 30, true); giveWeapon(ped(a), smg, 60);  assert(loadBag(saveBag(a.bag), RULES.bagCapacity).some((s) => s.bought), 'bought is saved with the bag');
  const carrying = a.bag.filter((s) => !s.bought).length;
  assert(carrying > 0);
  const { x, y } = ped(a).body;
  a.cash = 1000;
  const body = ped(a);
  killPed(w, body, null);
  assert.deepEqual(a.bag.map((s) => [ITEMS[s.i].id, !!s.bought]), [['sandwich', true]], 'the bought sandwich is kept, the rest left');
  assert(body.weapons.some((h) => h.w === pistol) && !body.weapons.some((h) => h.w === smg), 'the bought pistol is kept, the found SMG not');
  const guns = [...w.pickups.values()].filter((p) => p.type === PK.weapon && Math.hypot(p.x - x, p.y - y) < 4).map((p) => p.weapon);
  assert(guns.includes(smg) && !guns.includes(pistol), 'the found SMG lies on the body');
  assert.equal([...w.pickups.values()].filter((p) => p.type === PK.item && Math.hypot(p.x - x, p.y - y) < 4).length, carrying);
  // Marked on the dead player's map: the bag, the cash and the gun all lie there longer.
  const grave = [...w.pickups.values()].filter((p) => p.grave === a.ownerKey);
  assert(grave.some((p) => p.type === PK.cash) && grave.length >= carrying + 1, 'the cash is marked too');
  assert(grave.every((p) => p.life === RULES.graveLife));
  const g = items.view(a).grave!;
  assert(g && Math.hypot(g[0] - x, g[1] - y) < 4, 'the grave is where they fell');
  assert.equal(items.view(b).grave, null, 'only on their own map');
  // Walking over it: the economy leaves the items for the bag, takes the cash; then it's gone.
  at(b, x, y); room.econ.update(); items.update();
  assert(b.bag.length > 2, 'the other player picked it up');
  for (const p of [...w.pickups.values()].filter((p) => p.grave === a.ownerKey)) at(b, p.x, p.y), room.econ.update(), items.update();
  assert.equal(items.view(a).grave, null, 'collected: the marker goes');
  // The SMG Bo picked up is Bo's to lose, till Bo buys it outright at a gun shop.
  assert(ped(b).weapons.some((h) => h.w === smg && !h.bought), 'picked up: not bought');
  const guns2 = w.city.services.find((s) => SERVICES[s.spec].verb === 'gunshop' && s.counter)!;
  at(b, guns2.counter!.x, guns2.counter!.y);
  b.cash = 1e6;
  assert.equal(room.econ.buy(b, 'weapon', 'smg', guns2.id), null);
  assert(ped(b).weapons.some((h) => h.w === smg && h.bought), 'bought outright at the counter: kept from now on');
  assert.equal(room.econ.buy(b, 'weapon', 'smg', guns2.id), 'You have one.');

  // Strangers carry things; the street has some lying about.
  let dropped = 0;
  for (let k = 0; k < 30; k++) {
    const n = spawnPed(w, pedWith('civilian'), x + 30, y + k, 0, false);
    const was = w.pickups.size;
    killPed(w, n, null);
    dropped += [...w.pickups.values()].filter((p) => p.type === PK.item).length > 0 && w.pickups.size > was ? 1 : 0;
  }
  assert(dropped > 3, `bodies with things on them: ${dropped} / 30`);
  w.time += 10; items.update();
  assert([...w.pickups.values()].some((p) => p.street), 'items lie about in the street');

  // Saved: the character's bag, and the stash with the room.
  const saved = progressOf(b).bag!;
  assert.equal(sanitizeCharacter({ ...char, bag: saved })!.bag!.length, saved.length);
  room.persist();
  const again = new Room('ITEM', RULES.citySeed);
  assert.deepEqual(again.items.stashes.save(), room.items.stashes.save());
  again.stop();
  console.log('Use, counters, fence, give and sell, stash, trunks and keys, bust, death drop, bodies, street and saves passed.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
