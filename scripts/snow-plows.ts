// Headless check of the city's road crew (server systems/roadCrew.ts) and the weather's spells
// (systems/weather.ts). A blizzard blows 6 to 12 game hours and a snow 3 to 8, and a blizzard eases
// off through snow and cloud. In a long blizzard the plows stay in the yard till the main roads
// average 2 inches, then go out slowly with their beacons on and clear main roads (never a side
// street while it's snowing that hard); how much of the main roads they keep under the 6-inch cap,
// overall, near the yard and on the busiest roads, is printed, and a blizzard beats them more than
// a steady snow does. Once it stops they clear what's left and come back to the yard. The plows
// count as traffic. `npx tsx scripts/snow-plows.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-plows-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, SERVICES } = await import('../src/shared/packs');
const { calendarSpec, shiftToMonth } = await import('../src/shared/calendar');
const { ROAD_CAP, SNOW_STEP_IN } = await import('../src/shared/sim/snow');
const { WEATHER_KINDS } = await import('../src/shared/world/weather');
const { setWeather, tickWeather } = await import('../src/server/game/systems/weather');
const { setSnow } = await import('../src/server/game/systems/roadSnow');
const { lengthOf, mainDepth } = await import('../src/server/game/systems/roadCrew');
const { deterministic } = await import('../src/server/game/determinism');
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

// 1. Spells: a blizzard (a January storm falls as one) 6-12 hours, a snow 3-8, and a blizzard tapers.
{
  const { w } = newRoom('SPELL');
  const span = (kind: string) => {
    let lo = Infinity, hi = 0;
    for (let n = 0; n < 300; n++) { setWeather(w, kind); const h = hours(w, w.weather.until); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    return [lo, hi];
  };
  const [bl, bh] = span('blizzard'), [sl, sh] = span('storm'), [nl, nh] = span('snow'), [cl, ch] = span('cloudy');
  console.log(`     spells in January, game hours: blizzard ${bl.toFixed(1)}-${bh.toFixed(1)}, storm (as a blizzard) ${sl.toFixed(1)}-${sh.toFixed(1)}, snow ${nl.toFixed(1)}-${nh.toFixed(1)}, cloudy ${cl.toFixed(1)}-${ch.toFixed(1)}`);
  check(bl >= 6 && bh <= 12 && bh - bl > 4 && sl >= 6, 'a blizzard blows 6 to 12 hours (a winter storm too)');
  check(nl >= 3 && nh <= 8, 'a snow falls 3 to 8 hours');
  check(cl >= 4 && ch <= 10, 'other weather keeps its 4 to 10 hours');
  setWeather(w, 'blizzard');
  const seen: string[] = [];
  for (let n = 0; n < 3; n++) { w.weather.until = w.time; tickWeather(w, 0.01); seen.push(WEATHER_KINDS[w.weather.to]); }
  console.log(`     after a blizzard: ${seen.join(' → ')}`);
  check(seen[0] === 'snow' && seen[1] === 'cloudy', 'a blizzard eases off into snow, then cloud');
}

// 2. A long blizzard over bare roads: when the plows go out, what they clear, what they keep open.
interface Run { deployH: number; deployIn: number; main: number; side: number; out: number; cars: number; open: { all: number; yard: number; busy: number } }
function storm(kind: 'blizzard' | 'snow', H: number): Run & { w: World; tick: (s: number, each?: () => void) => void } {
  const { w, tick } = newRoom(kind.toUpperCase());
  const yard = w.city.services.find((p) => SERVICES[p.spec].roadCrew)!;
  const mains = w.city.segs.filter((g) => g.lanes > 1 && !g.alley && !g.trail);
  const near = new Set(mains.filter((g) => Math.hypot((g.x0 + g.x1) / 2 - yard.x, (g.y0 + g.y1) / 2 - yard.y) < 1000).map((g) => g.id));
  const busy = new Map<number, number>();
  w.weather = { from: K(kind), to: K(kind), t: 1, until: w.time + 1e9 };
  const was = Float32Array.from(w.snow.depth);
  const r: Run = { deployH: -1, deployIn: 0, main: 0, side: 0, out: 0, cars: 0, open: { all: 0, yard: 0, busy: 0 } };
  const samples: Float32Array[] = [];
  let sec = 0;
  tick(H * 60, () => {
    sec++;
    const out = [...w.vehicles.values()].filter((v) => v.crawl);
    if (out.length && r.deployH < 0) { r.deployH = sec / 60; r.deployIn = mainDepth(w); }
    r.out = Math.max(r.out, out.length);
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
check(bz.main > 20 && bz.side <= bz.main * 0.05, 'they plow main roads, not side streets, while the main roads need it');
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
  let back = -1;
  tick(6 * 60, () => { if (back < 0 && ![...w.vehicles.values()].some((v) => v.crawl) && left.every((g) => w.snow.depth[g.id] * SNOW_STEP_IN < 1)) back = w.time; });
  const cleared = left.filter((g) => w.snow.depth[g.id] <= 1.05).length;
  console.log(`     after it stops: ${cleared} of ${left.length} side streets plowed, trucks all back ${back < 0 ? 'never' : 'in time'}`);
  check(cleared >= 5, 'the side streets left get plowed once the main roads are done');
  check(back >= 0, 'with nothing left to plow the trucks go back to the yard');
}

// 4. The plows take cars' places in the traffic (systems/population.ts): never more than the cap.
check(bz.cars <= RULES.carCap, `plows and traffic together stay under the car cap (${bz.cars} of ${RULES.carCap})`);

console.log(failures ? `${failures} snow-plow check(s) FAILED` : 'all snow-plow checks passed');
process.exit(failures ? 1 : 0);
