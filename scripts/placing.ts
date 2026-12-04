// Putting things down (docs/GROW.md Placement; shared/placing.ts, server items/placements.ts): a pot
// goes down in a room of yours on the grid, solid to walk into and to bullets; a clamp lamp goes on a
// pot and nowhere else; nothing goes on a wall, in a doorway, on top of another, out of reach or in
// someone else's room; it comes back into your bag still bought, not while something's on it; the
// room keeps what's down when it's saved and loaded. `npx tsx scripts/placing.ts`
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ITEMS, PROPERTIES, RULES, UNIVERSE, itemIndex } from '../src/shared/packs';
import { GRID, fits } from '../src/shared/placing';
import { doorsOf } from '../src/shared/world/doors';
import type { Player } from '../src/server/game/entities';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-placing-'));
process.env.GRIDLOCK_DATA = dir;
try {
  if (itemIndex('pot_plastic') < 0) { console.log(`${UNIVERSE.id} has no grow gear: skipped.`); process.exit(0); }
  const { Room } = await import('../src/server/room');
  const G = await import('../src/server/game/items/gear');
  const inbox: { t: string; text?: string }[] = [];
  const conn = () => ({ send(s: string) { inbox.push(JSON.parse(s)); }, close() {} });

  const room = new Room('PLCE', RULES.citySeed), w = room.world, P = room.placements;
  const a = room.join('Tess', conn()) as Player, b = room.join('Bo', conn()) as Player;
  room.stop();
  const ped = (pl: Player) => w.peds.get(pl.pid)!;
  const at = (pl: Player, x: number, y: number) => { Object.assign(ped(pl).body, { x, y, vx: 0, vy: 0 }); w.rebuildHashes(); };
  const count = (pl: Player, id: string) => [...G.everything(pl.gear)].reduce((n, e) => n + (!G.isGun(e.t) && e.t.i === itemIndex(id) ? e.t.n : 0), 0);
  const uOf = (pl: Player, id: string) => [...G.everything(pl.gear)].find((e) => !G.isGun(e.t) && e.t.i === itemIndex(id))?.t.u ?? -1;
  const said = () => inbox.filter((m) => m.t === 'msg').at(-1)?.text;
  const list = () => (P.save());

  // A warehouse of Tess's: a big open room.
  const k = w.city.interiors.findIndex((i) => i.property && PROPERTIES[w.city.properties[i.place.id].spec]?.id === 'warehouse');
  assert(k >= 0, 'the city has a walk-in warehouse');
  const room0 = w.city.interiors[k], place = room0.place;
  room.econ.owners.set(place.id, a.ownerKey); a.owned.push(place.id);
  assert(P.rooms(a).includes(k), 'your property\'s room is yours to build in');
  assert(!P.rooms(b).includes(k), 'and nobody else\'s');
  for (const pl of [a, b]) G.stowItem(G.carried(pl.gear), itemIndex('daypack'), 1, { bought: true, gear: pl.gear });
  G.stowItem(G.carried(a.gear), itemIndex('pot_plastic'), 3, { bought: true, gear: a.gear });
  G.stowItem(G.carried(a.gear), itemIndex('clamp_lamp'), 1, { bought: true, gear: a.gear });
  assert.equal(count(a, 'pot_plastic'), 3);

  // A free spot in the middle of the room, clear of everything.
  const R = room0.room;
  let spot: { x: number; y: number } | null = null;
  for (let y = R.y0 + 1; y < R.y1 - 1 && !spot; y += GRID) for (let x = R.x0 + 1; x < R.x1 - 1 && !spot; x += GRID) {
    if (fits(w.city, k, itemIndex('pot_plastic'), 0, x, y, []).ok && fits(w.city, k, itemIndex('pot_plastic'), 0, x + 1, y, []).ok) spot = { x, y };
  }
  assert(spot, 'somewhere to put a pot');
  const send = (pl: Player, m: Parameters<typeof P.handle>[1]) => room.onMessage(pl, m);

  // Outside the room: no.
  at(a, place.x + 30, place.y + 30);
  send(a, { t: 'place', op: 'put', u: uOf(a, 'pot_plastic'), k, x: spot.x, y: spot.y, r: 0 });
  assert.equal(list().length, 0, 'not from outside the room');
  // In it, beside the spot: down it goes, snapped to the grid, one fewer in the bag.
  at(a, spot.x - 1.2, spot.y);
  send(a, { t: 'place', op: 'put', u: uOf(a, 'pot_plastic'), k, x: spot.x + 0.07, y: spot.y - 0.08, r: 0 });
  assert.equal(list().length, 1, `a pot down (${said()})`);
  const [, , px, py] = list()[0];
  assert(Math.abs(((px - GRID / 2) / GRID) % 1) < 1e-6 && Math.abs(((py - GRID / 2) / GRID) % 1) < 1e-6, 'its footprint on the grid');
  assert.equal(count(a, 'pot_plastic'), 2, 'out of the bag');
  assert(inbox.some((m) => m.t === 'placed'), 'everyone is sent the list');
  // Solid: someone standing in it is pushed out; a low shot is stopped, a high one isn't.
  const body = { x: px, y: py };
  assert(w.statics.resolveCircle(body, 0.3, 0, true), 'you can\'t stand in a pot');
  assert(w.statics.raycast(px - 2, py, px + 2, py, 0.2), 'a low shot hits it');
  // Another on top of it: no. Too far: no.
  send(a, { t: 'place', op: 'put', u: uOf(a, 'pot_plastic'), k, x: px, y: py, r: 0 });
  assert.equal(list().length, 1, 'not on top of another');
  assert.match(said() ?? '', /already there/);
  send(a, { t: 'place', op: 'put', u: uOf(a, 'pot_plastic'), k, x: px + 6, y: py, r: 0 });
  assert.equal(list().length, 1, 'not out of reach');
  // A lamp: on the floor no, on the pot yes.
  send(a, { t: 'place', op: 'put', u: uOf(a, 'clamp_lamp'), k, x: px + 1, y: py, r: 0 });
  assert.equal(list().length, 1, 'a lamp doesn\'t go on the floor');
  assert.match(said() ?? '', /goes on a pot/);
  send(a, { t: 'place', op: 'put', u: uOf(a, 'clamp_lamp'), k, x: px + 0.1, y: py - 0.1, r: 0 });
  assert.equal(list().length, 2, 'a lamp on the pot');
  assert.equal(list()[1][7], 0, 'standing on it');
  assert.equal(w.statics.placed.count, 1, 'the lamp isn\'t a box of its own');
  // In a doorway: no.
  const door = doorsOf(w.city).find((d) => d.k === k && d.f === 0)!;
  const dx = door.x - door.uy * 0.6, dy = door.y + door.ux * 0.6;
  const inside = Math.hypot(dx - (R.x0 + R.x1) / 2, dy - (R.y0 + R.y1) / 2) < Math.hypot(door.x + door.uy * 0.6 - (R.x0 + R.x1) / 2, door.y - door.ux * 0.6 - (R.y0 + R.y1) / 2);
  const near = inside ? { x: dx, y: dy } : { x: door.x + door.uy * 0.6, y: door.y - door.ux * 0.6 };
  assert(!fits(w.city, k, itemIndex('pot_plastic'), 0, near.x, near.y, []).ok, 'not in the doorway');

  // Bo: not his room, not his pot.
  at(b, spot.x - 1.2, spot.y + 1);
  G.stowItem(G.carried(b.gear), itemIndex('pot_plastic'), 1, { bought: true, gear: b.gear });
  send(b, { t: 'place', op: 'put', u: uOf(b, 'pot_plastic'), k, x: px + 1, y: py, r: 0 });
  assert.equal(list().length, 2, 'not in someone else\'s room');
  const ids = () => (inbox.filter((m) => m.t === 'placed').at(-1) as unknown as { list: { id: number; i: number; mine?: boolean }[] }).list;
  const potId = ids().find((p) => p.i === itemIndex('pot_plastic'))!.id, lampId = ids().find((p) => p.i === itemIndex('clamp_lamp'))!.id;
  send(b, { t: 'place', op: 'take', id: lampId });
  assert.equal(list().length, 2, 'not someone else\'s');

  // Saved with the room, and back.
  room.persist();
  const again = new Room('PLCE', RULES.citySeed);
  again.stop();
  assert.deepEqual(again.placements.save(), list(), 'kept when the room is saved and loaded');
  assert.equal(again.world.statics.placed.count, 1, 'and solid again');

  // Picking up: not the pot with the lamp on it; the lamp, then the pot, back in the bag, still bought.
  send(a, { t: 'place', op: 'take', id: potId });
  assert.equal(list().length, 2, 'not with the lamp on it');
  assert.match(said() ?? '', /lamp off it first/);
  send(a, { t: 'place', op: 'take', id: lampId });
  send(a, { t: 'place', op: 'take', id: potId });
  assert.equal(list().length, 0, 'both picked up');
  assert.equal(count(a, 'pot_plastic'), 3);
  assert.equal(count(a, 'clamp_lamp'), 1);
  assert([...G.everything(a.gear)].every((e) => G.isGun(e.t) || ITEMS[e.t.i].id !== 'pot_plastic' || e.t.bought), 'still bought');
  assert.equal(w.statics.placed.count, 0, 'nothing in the way now');

  // A home bought on the market: its ground floor is yours too.
  const h = room.housing && room.census.households.find((hh) => !hh.gone && w.city.interiors.some((i) => i.generic && i.place.lot === hh.lot));
  if (h) {
    h.owner = a.ownerKey;
    assert(P.rooms(a).some((kk) => w.city.interiors[kk].place.lot === h.lot), 'a bought home\'s room is yours to build in');
  }
  console.log('placing: ok');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
