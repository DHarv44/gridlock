// Headless check of the city's road crew (server systems/roadCrew.ts), its works yard (world/
// worksGrounds.ts) and the weather's spells (systems/weather.ts). The yard takes a block in the
// industrial district: its barn, dome, pumps and fences solid, its idle trucks parked on the apron
// clear of them; plows in a month it snows, sweepers in summer. A blizzard blows 6 to 12 game hours
// and a snow 3 to 8, and a blizzard eases off through snow and cloud. In a long blizzard the plows
// stay in the yard till the main roads average 2 inches, then go out slowly at work (blade down,
// beacons on: VF.work) and clear main roads (never a side
// street while it's snowing that hard); how much of the main roads they keep under the 6-inch cap,
// overall, near the yard and on the busiest roads, is printed, and a blizzard beats them more than
// a steady snow does. Once it stops they clear what's left and come back to the yard. The plows
// count as traffic. A player driving a plow with its blade down clears the street too.
// `npx tsx scripts/snow-plows.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-plows-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, SERVICES, VEHICLES } = await import('../src/shared/packs');
const { calendarSpec, shiftToMonth } = await import('../src/shared/calendar');
const { ROAD_CAP, SNOW_STEP_IN } = await import('../src/shared/sim/snow');
const { WEATHER_KINDS } = await import('../src/shared/world/weather');
const { setWeather, tickWeather } = await import('../src/server/game/systems/weather');
const { setSnow } = await import('../src/server/game/systems/roadSnow');
const { lengthOf, mainDepth, seasonWork, worksPositions } = await import('../src/server/game/systems/roadCrew');
const { yardVans } = await import('../src/server/game/systems/depotYard');
const { ZONES } = await import('../src/shared/packs');
const { deterministic } = await import('../src/server/game/determinism');
const { seatPed, spawnVehicle } = await import('../src/server/game/factory');
const { vehicleIndex } = await import('../src/shared/packs');
import type { World } from '../src/server/game/world';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
deterministic();
const K = (k: string) => WEATHER_KINDS.indexOf(k as (typeof WEATHER_KINDS)[number]);

function newRoom(code: string) {
  const room = new Room(code, RULES.citySeed);
  room.stop();
  const pl = room.join('Watcher', { send: () => {}, close: () => {} });
  if (typeof pl === 'string') throw new Error(pl);
  const w = room.world;
  w.calendarShift += shiftToMonth(w.calendarDay, 1, calendarSpec()); // January
  const tick = (seconds: number, each?: () => void) => {
    for (let s = 0; s < seconds; s++) {
      for (let k = 0; k < 30; k++) { pl.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick(); }
      each?.();
    }
  };
  return { room, w, tick };
}
const hours = (w: World, until: number) => (until - w.time) * RULES.gameMinutesPerSecond / 60;

// 0. The yard: on a block of the industrial district, solid where its buildings are, trucks on its
// apron clear of them and inside its fence; plows in January, sweepers in July.
{
  const { w } = newRoom('YARD');
  const place = w.city.services.find((p) => SERVICES[p.spec].roadCrew)!;
  const g = w.city.grounds?.find((x) => x.place === place.id), y = g?.depot;
  check(!!y && y.bays.length === 8 && ZONES[w.city.lots[place.lot].zone].id === 'industrial', 'the works yard stands in the industrial district, eight bays in its barn');
  if (y) {
    const solids = w.city.obstacles.filter((o) => o.kind === 'depot');
    const inside = (p: { x: number; y: number }, r: { x0: number; y0: number; x1: number; y1: number }) => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1;
    check(solids.length >= y.solids.length + y.fences.length && !w.city.lots.some((l) => l.building && inside({ x: (l.building.rect.x0 + l.building.rect.x1) / 2, y: (l.building.rect.y0 + l.building.rect.y1) / 2 }, g!.rect)),
      `its barn, dome, pumps, sign and fences are solid (${solids.length}), no other building on its block`);
    const vans = yardVans(w).filter((v) => inside(v, g!.rect));
    const clear = vans.every((v) => solids.every((o) => Math.max(o.rect.x0 - v.x, v.x - o.rect.x1, o.rect.y0 - v.y, v.y - o.rect.y1) > 1.2));
    console.log(`     yard ${Math.round(g!.rect.x1 - g!.rect.x0)} x ${Math.round(g!.rect.y1 - g!.rect.y0)} m at ${Math.round(place.x)}, ${Math.round(place.y)}; ${vans.length} trucks on the apron`);
    const crew = SERVICES[place.spec].roadCrew!;
    check(vans.length === crew.count && clear && vans.every((v) => v.home?.()), 'each truck has its bay, its spot on the apron clear of the barn and the fences, and stands there while its crew\'s home');
    check(seasonWork(w) === 'plow' && vans.every((v) => VEHICLES[v.typeOf!()].id === crew.plow), 'in January the yard runs plows, and they\'re what stands in it');
    w.calendarShift += shiftToMonth(w.calendarDay, 7, calendarSpec());
    check(seasonWork(w) === 'sweep' && vans.every((v) => VEHICLES[v.typeOf!()].id === crew.sweeper), 'in July, sweepers');
  }
}

// 1. Spells: a blizzard 6-12 hours, a snow 3-8, and a blizzard tapers.
{
  const { w } = newRoom('SPELL');
  const span = (kind: string) => {
    let lo = Infinity, hi = 0;
    for (let n = 0; n < 300; n++) { setWeather(w, kind); const h = hours(w, w.weather.until); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    return [lo, hi];
  };
  const [bl, bh] = span('blizzard'), [nl, nh] = span('snow'), [cl, ch] = span('cloudy');
  console.log(`     spells in January, game hours: blizzard ${bl.toFixed(1)}-${bh.toFixed(1)}, snow ${nl.toFixed(1)}-${nh.toFixed(1)}, cloudy ${cl.toFixed(1)}-${ch.toFixed(1)}`);
  check(bl >= 6 && bh <= 12 && bh - bl > 4, 'a blizzard blows 6 to 12 hours');
  check(nl >= 3 && nh <= 8, 'a snow falls 3 to 8 hours');
  check(cl >= 4 && ch <= 10, 'other weather keeps its 4 to 10 hours');
  setWeather(w, 'blizzard');
  const seen: string[] = [];
  for (let n = 0; n < 3; n++) { w.weather.until = w.time; tickWeather(w, 0.01); seen.push(WEATHER_KINDS[w.weather.to]); }
  console.log(`     after a blizzard: ${seen.join(' → ')}`);
  check(seen[0] === 'snow' && seen[1] === 'cloudy', 'a blizzard eases off into snow, then cloud');
}

// 2. A long blizzard over bare roads: when the plows go out, what they clear, what they keep open.
interface Run { deployH: number; deployIn: number; main: number; side: number; out: number; working: number; onMap: number; cars: number; open: { all: number; yard: number; busy: number } }
function storm(kind: 'blizzard' | 'snow', H: number): Run & { w: World; tick: (s: number, each?: () => void) => void } {
  const { w, tick } = newRoom(kind.toUpperCase());
  const yard = w.city.services.find((p) => SERVICES[p.spec].roadCrew)!;
  const mains = w.city.segs.filter((g) => g.lanes > 1 && !g.alley && !g.trail);
  const near = new Set(mains.filter((g) => Math.hypot((g.x0 + g.x1) / 2 - yard.x, (g.y0 + g.y1) / 2 - yard.y) < 1000).map((g) => g.id));
  const busy = new Map<number, number>();
  w.weather = { from: K(kind), to: K(kind), t: 1, until: w.time + 1e9 };
  const was = Float32Array.from(w.snow.depth);
  const r: Run = { deployH: -1, deployIn: 0, main: 0, side: 0, out: 0, working: 0, onMap: 0, cars: 0, open: { all: 0, yard: 0, busy: 0 } };
  const samples: Float32Array[] = [];
  let sec = 0;
  tick(H * 60, () => {
    sec++;
    const out = [...w.vehicles.values()].filter((v) => v.crawl);
    if (out.length && r.deployH < 0) { r.deployH = sec / 60; r.deployIn = mainDepth(w); }
    r.out = Math.max(r.out, out.length);
    for (const v of out) if (v.work) r.working++;
    r.onMap = Math.max(r.onMap, worksPositions(w).length);
    for (const v of out) if (!Number.isFinite(v.body.x)) throw new Error('plow NaN');
    // Plow passes: a street dropped to the packed layer since the last second.
    for (let i = 0; i < w.snow.depth.length; i++) {
      if (was[i] > 1.5 && w.snow.depth[i] <= 1.05) { if (w.city.segs[i].lanes > 1) r.main++; else r.side++; }
      was[i] = w.snow.depth[i];
    }
    // Where the traffic is.
    if (sec % 5 === 0) {
      let cars = 0;
      for (const v of w.vehicles.values()) {
        if (!v.seats[0] || v.crawl || w.peds.get(v.seats[0])?.player) continue;
        cars++;
        const { seg } = w.map.nearestSegment(v.body.x, v.body.y);
        if (seg.lanes > 1) busy.set(seg.id, (busy.get(seg.id) ?? 0) + 1);
      }
      r.cars = Math.max(r.cars, cars + out.length);
    }
    if (sec % 60 === 0 && sec >= 3 * 60) samples.push(Float32Array.from(w.snow.depth));
  });
  // Under the cap (6 in), by length, averaged over the hours after the first three.
  const ranked = [...busy.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const busiest = new Set(ranked.slice(0, Math.max(10, Math.round(ranked.length / 4))));
  const share = (keep: (id: number) => boolean) => {
    let open = 0, all = 0;
    for (const d of samples) for (const g of mains) if (keep(g.id)) { const l = lengthOf(g); all += l; if (d[g.id] < ROAD_CAP) open += l; }
    return all ? open / all : 0;
  };
  r.open = { all: share(() => true), yard: share((id) => near.has(id)), busy: share((id) => busiest.has(id)) };
  return { ...r, w, tick };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const bz = storm('blizzard', 10);
console.log(`     blizzard, 10 game hours: plows out after ${bz.deployH.toFixed(1)} h at ${bz.deployIn.toFixed(1)} in on the main roads (${bz.out} trucks); passes ${bz.main} main, ${bz.side} side`);
console.log(`     main roads under the 6-inch cap (hours 3-10): ${pct(bz.open.all)} overall, ${pct(bz.open.yard)} within 1 km of the yard, ${pct(bz.open.busy)} on the busiest`);
check(bz.deployIn >= 2 && bz.deployIn < 2.6, 'the plows wait in the yard till the main roads average 2 inches');
check(bz.out === SERVICES.find((s) => s.roadCrew)!.roadCrew!.count, 'all eight go out');
check(bz.working > 0, 'out on the streets they work: blade down, beacons on (VF.work)');
check(bz.onMap >= bz.out, `every truck out shows on the maps (${bz.onMap} sent to players)`);
// (At least two main streets a truck: a blizzard slows them, and how many more varies with the traffic.)
check(bz.main >= bz.out * 2 && bz.side <= bz.main * 0.05, 'they plow main roads, not side streets, while the main roads need it');
check(bz.open.yard > bz.open.all, 'they keep the main roads near the yard clearer than the city at large');
const sn = storm('snow', 10);
console.log(`     steady snow, 10 game hours: passes ${sn.main} main, ${sn.side} side; under the cap ${pct(sn.open.all)} overall, ${pct(sn.open.yard)} near the yard, ${pct(sn.open.busy)} on the busiest`);
check(sn.open.all > bz.open.all, 'a blizzard beats the plows more than a steady snow');

// 3. It stops: a few side streets near the yard still deep, the rest bare. They're cleared, then
// every truck's back in the yard.
{
  const { w, tick } = bz;
  w.weather = { from: K('clear'), to: K('clear'), t: 1, until: w.time + 1e9 };
  setSnow(w, 0);
  const yard = w.city.services.find((p) => SERVICES[p.spec].roadCrew)!;
  const left = w.city.segs.filter((g) => g.lanes === 1 && !g.alley && !g.trail)
    .sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - yard.x, (a.y0 + a.y1) / 2 - yard.y) - Math.hypot((b.x0 + b.x1) / 2 - yard.x, (b.y0 + b.y1) / 2 - yard.y)).slice(0, 6);
  for (const g of left) { w.snow.depth[g.id] = 6; w.snow.field.seg[g.id] = 6; }
  w.snow.version += 2;
  // Plowed: down to the packed layer in the first 150 s (2.5 game hours), long before it'd melt
  // that far (some 5 game hours); then every truck home.
  let back = -1, sec = 0, cleared = 0;
  tick(6 * 60, () => {
    if (++sec === 150) cleared = left.filter((g) => w.snow.depth[g.id] <= 1.05).length;
    if (back < 0 && ![...w.vehicles.values()].some((v) => v.crawl) && left.every((g) => w.snow.depth[g.id] * SNOW_STEP_IN < 1)) back = w.time;
  });
  console.log(`     after it stops: ${cleared} of ${left.length} side streets plowed in 2.5 game hours, trucks all back ${back < 0 ? 'never' : 'in time'}`);
  check(cleared >= 5, 'the side streets left get plowed once the main roads are done');
  check(back >= 0, 'with nothing left to plow the trucks go back to the yard');
  check(![...w.vehicles.values()].some((v) => v.work && !w.peds.get(v.seats[0])?.player), 'none still at work once they head home');
}

// 4. The plows take cars' places in the traffic (systems/population.ts): never more than the cap.
check(bz.cars <= RULES.carCap, `plows and traffic together stay under the car cap (${bz.cars} of ${RULES.carCap})`);

// 5. A player at the wheel of a plow: blade up it leaves the snow, blade down it plows the street.
{
  const { w, tick } = newRoom('DRIVER');
  w.weather = { from: K('cloudy'), to: K('cloudy'), t: 1, until: w.time + 1e9 };
  const me = [...w.peds.values()].find((p) => p.player)!;
  const crew = SERVICES.find((s) => s.roadCrew)!.roadCrew!;
  const yard = w.city.services.find((p) => SERVICES[p.spec].roadCrew)!;
  const far = (g: { x0: number; y0: number }) => Math.hypot(g.x0 - yard.x, g.y0 - yard.y) > 600;
  const [up, down] = w.city.segs.filter((g) => g.lanes > 1 && !g.alley && !g.trail && lengthOf(g) > 60 && far(g));
  for (const g of [up, down]) { w.snow.depth[g.id] = 5; w.snow.field.seg[g.id] = 5; }
  const v = spawnVehicle(w, vehicleIndex(crew.plow), up.x0, up.y0, Math.atan2(up.y1 - up.y0, up.x1 - up.x0));
  seatPed(w, me, v, 0);
  const drive = (g: typeof up, blade: boolean) => {
    v.work = blade;
    for (let k = 0; k <= 20; k++) {
      const t = 0.02 + 0.96 * k / 20;
      v.body.x = g.x0 + (g.x1 - g.x0) * t; v.body.y = g.y0 + (g.y1 - g.y0) * t; v.body.vx = v.body.vy = 0;
      tick(1);
    }
  };
  drive(up, false); drive(down, true);
  console.log(`     a player's plow: blade up ${w.snow.depth[up.id].toFixed(1)}, blade down ${w.snow.depth[down.id].toFixed(1)} (steps of ${SNOW_STEP_IN} in)`);
  check(w.snow.depth[up.id] > 3 && w.snow.depth[down.id] <= 1.05, 'a player driving a plow clears a street with the blade down, not with it up');
}

console.log(failures ? `${failures} snow-plow check(s) FAILED` : 'all snow-plow checks passed');
process.exit(failures ? 1 : 0);
