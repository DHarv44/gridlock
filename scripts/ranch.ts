// Headless checks of the horse ranches (world/ranch.ts): placed on the edge of town, every paddock
// stocked and its horses still inside after a while; a horse bought at the barn door is delivered in
// the yard, owned, in its bridle and answers the whistle; a paddock horse ridden out of its
// paddock and left stays where it's left.
// `npx tsx scripts/ranch.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/ranch';
rmSync('data-smoke/ranch', { recursive: true, force: true }); // no horse bought last run on the pad
const { Room } = await import('../src/server/room');
const { RULES, SERVICES } = await import('../src/shared/packs');
const { cheat } = await import('../src/server/game/systems/cheats');
const { seatPed, unseatPed } = await import('../src/server/game/factory');
const { rectContains } = await import('../src/shared/math');
const { VF } = await import('../src/shared/protocol');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('RANCH', RULES.citySeed);
room.stop();
const pl = room.join('Rider', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = Math.max(me.hp, 1); room.tick(); } };
/** A vehicle's row in a full snapshot (nothing taken as already sent). */
const flagsOf = (id: number) => { pl.sent.clear(); return (buildSnapshot(w, pl) as { e: (number | string)[][] }).e?.find((e) => e[0] === id); };

const ranches = (w.city.grounds ?? []).filter((g) => g.kind === 'ranch');
check(ranches.length > 0, `the city has ranches (${ranches.length})`);
const xs = w.city.lots.map((l) => [l.rect.x0, l.rect.x1]).flat(), ys = w.city.lots.map((l) => [l.rect.y0, l.rect.y1]).flat();
const [mx, my] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
const [hw, hh] = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2];
for (const g of ranches) {
  const place = w.city.services[g.place], r = g.rect;
  const out = Math.max(Math.abs((r.x0 + r.x1) / 2 - mx) / hw, Math.abs((r.y0 + r.y1) / 2 - my) / hh);
  console.log(`${place.name}: ${(r.x1 - r.x0).toFixed(0)} x ${(r.y1 - r.y0).toFixed(0)} m at (${r.x0.toFixed(0)}, ${r.y0.toFixed(0)}), ${g.pens.length} paddocks, ${g.barriers.length} fence runs, ${g.props.length} props, ${out.toFixed(2)} out`);
  check(out >= 0.5, `${place.name} is on the edge of town`);
  check(g.pens.length >= 3, `${place.name} has paddocks`);
}

const g = ranches[0];
if (g) {
  const place = w.city.services[g.place];
  // Horses are stocked while nobody's within 60 m (systems/population.ts): wait 110 m off toward
  // town, then go in.
  const c = { x: (g.rect.x0 + g.rect.x1) / 2, y: (g.rect.y0 + g.rect.y1) / 2 }, d = Math.hypot(mx - c.x, my - c.y);
  me.body.x = c.x + ((mx - c.x) / d) * 110; me.body.y = c.y + ((my - c.y) / d) * 110;
  tick(30 * 10);
  console.log(cheat(w, pl, `tp ${place.x.toFixed(1)} ${place.y.toFixed(1)}`));
  tick(30 * 40);
  const horses = [...w.vehicles.values()].filter((v) => v.spec.grazes && v.spec.comesWhenCalled);
  for (const pen of g.pens) {
    const mine = horses.filter((v) => v.spec.id === pen.animal && rectContains(pen.rect, v.body.x, v.body.y, 0.5));
    check(mine.length === pen.count, `${pen.animal}: ${mine.length}/${pen.count} in their paddock`);
  }

  // Buy a horse at the barn door.
  pl.cash = 100000;
  const spec = SERVICES[place.spec];
  const err = room.econ.buy(pl, 'vehicle', 'quarter_horse', place.id);
  check(err === null, `bought a quarter horse (${err ?? 'ok'})`);
  const mine = w.vehicles.get(pl.garageCar);
  check(!!mine && mine.spec.id === 'quarter_horse' && mine.owner === pl.id, 'it is delivered, and mine');
  check(pl.mount === mine?.id, 'it answers my whistle');
  if (mine) {
    check(Math.hypot(mine.body.x - place.pad!.x, mine.body.y - place.pad!.y) < 3, 'it waits in the yard');
    // Tack is gear in Bayhaven (packs TACK; scripts/horse-tack.ts): it comes in a bridle.
    check(mine.tack?.head?.id === 'bridle', 'it comes in its bridle');
  }
  check(!!spec.stock?.includes('quarter_horse'), 'the ranch stocks quarter horses');

  // Ride a paddock horse out of its paddock and leave it there.
  const pen = g.pens[0];
  const loose = horses.find((v) => v.spec.id === pen.animal && rectContains(pen.rect, v.body.x, v.body.y, 0.5));
  if (loose) {
    seatPed(w, me, loose, 0);
    tick(5);
    const ox = (g.yard.x0 + g.yard.x1) / 2, oy = (g.yard.y0 + g.yard.y1) / 2;
    loose.body.x = ox; loose.body.y = oy; loose.body.vx = loose.body.vy = 0;
    tick(5);
    unseatPed(w, me, true);
    tick(30 * 20);
    check(!rectContains(pen.rect, loose.body.x, loose.body.y, 0.5) && Math.hypot(loose.body.x - ox, loose.body.y - oy) < 30, 'a paddock horse ridden out stays where it is left');
    const row = flagsOf(loose.id);
    check(!!row && ((row[7] as number) & VF.tack) === 0, 'a horse taken from a paddock is bareback');
  } else check(false, 'found a paddock horse to ride');
}

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
