// Headless check of driving in the snow (shared/sim/snow.ts, server systems/roadSnow.ts): on open
// ground through the shared physics, a car stops later and slides at a lower speed the deeper the
// snow (a dusting barely matters, packed snow holds better than fresh, a soaked road a little but
// noticeably worse than dry), a busy road better than a quiet one or an alley, the handbrake softer
// and sliding further wet and in snow, a 4x4 copes better and a bike worse, and a slide in deep
// snow still comes back. The streets fill while it snows (a blizzard fastest, a busy road least)
// up to 6 inches, 3 feet off them, and melt after; wet roads take hours to dry;
// the client's copy from the snapshots matches the server's to the number; and traffic in deep snow
// drives slower without piling up. `npx tsx scripts/snow-driving.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-snow-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { stepVehicle } = await import('../src/shared/sim/physics');
const { PACKED, RoadSnow, snowCaution, USE_ALLEY, USE_BUSY, USE_ORDINARY, USE_QUIET, USE_SHIFT } = await import('../src/shared/sim/snow');
const { stepSnow, newSnow, setSnow, snowWire } = await import('../src/server/game/systems/roadSnow');
import type { StaticWorld } from '../src/shared/world/collision';
import type { Body, Controls } from '../src/shared/sim/physics';
import type { VehicleSpec } from '../src/shared/packs/types';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const DT = 1 / 30;
const open = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null } as unknown as StaticWorld;
const ctl = (o: Partial<Controls> = {}): Controls => ({ mx: 0, my: 0, throttle: 0, steer: 0, handbrake: false, sprint: false, up: false, down: false, ...o } as Controls);
const moving = (speed: number): Body => ({ x: 0, y: 0, angle: 0, vx: speed, vy: 0, av: 0, alt: 0 });
const spec = (id: string): VehicleSpec => VEHICLES[vehicleIndex(id)];
/** A surface code: `inches` of snow (half-inch steps), packed or not, how wet. */
const surface = (inches: number, packed = false, wet = 0) => Math.round(inches * 2) | (packed ? PACKED : 0) | (wet << 6);

/** Meters to stop from `from` m/s, brakes full on. */
function stopping(s: VehicleSpec, code: number, from = 20): number {
  const b = moving(from);
  for (let i = 0; i < 30 * 20 && Math.hypot(b.vx, b.vy) > 0.3; i++) stepVehicle(b, s, ctl({ throttle: -1 }), DT, open, true, undefined, undefined, code);
  return b.x;
}
/** The worst slip angle (degrees) taking a full-lock turn at `speed` (held) for a second and a half. */
function slipAt(s: VehicleSpec, code: number, speed: number): number {
  const b = moving(speed);
  let worst = 0;
  for (let i = 0; i < 45; i++) {
    const vf = b.vx * Math.cos(b.angle) + b.vy * Math.sin(b.angle);
    stepVehicle(b, s, ctl({ throttle: Math.max(-1, Math.min(1, (speed - vf) * 0.8)), steer: 1 }), DT, open, true, undefined, undefined, code);
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 2) continue;
    const lat = -b.vx * Math.sin(b.angle) + b.vy * Math.cos(b.angle);
    worst = Math.max(worst, Math.asin(Math.min(1, Math.abs(lat) / sp)) * 180 / Math.PI);
  }
  return worst;
}
/** The fastest it takes a full-lock turn without sliding (slip under 8°), m/s. */
function cornering(s: VehicleSpec, code: number): number {
  let best = 0;
  for (let v = 2; v <= 45; v += 0.5) if (slipAt(s, code, v) < 8) best = v; else break;
  return best;
}
/** Seconds for a slide in deep snow to come back in line (slip under 4°) once the wheel's straight. */
function recovery(s: VehicleSpec, code: number): number {
  const b = moving(18);
  for (let i = 0; i < 30; i++) stepVehicle(b, s, ctl({ throttle: 0.6, steer: 1 }), DT, open, true, undefined, undefined, code);
  for (let i = 0; i < 30 * 8; i++) {
    stepVehicle(b, s, ctl({ throttle: 0.3 }), DT, open, true, undefined, undefined, code);
    const sp = Math.hypot(b.vx, b.vy), lat = -b.vx * Math.sin(b.angle) + b.vy * Math.cos(b.angle);
    if (sp < 1 || Math.abs(lat) / sp < Math.sin(4 * Math.PI / 180)) return i * DT;
  }
  return Infinity;
}

// 1. Handling, a sedan: dry, wet, a dusting, an inch, three, six fresh and six plowed and packed.
const sedan = spec('sedan');
const cases = [['dry', 0], ['wet', surface(0, false, 3)], ['dusting', surface(0.5)], ['1 in', surface(1)], ['3 in', surface(3)], ['6 in', surface(6)], ['6 in packed', surface(6, true)]] as const;
const rows = cases.map(([name, code]) => ({ name, code, stop: stopping(sedan, code), corner: cornering(sedan, code) }));
for (const r of rows) console.log(`     ${r.name.padEnd(12)} stops from 20 m/s in ${r.stop.toFixed(1).padStart(5)} m, slides above ${r.corner.toFixed(1).padStart(4)} m/s at full lock`);
const by = (n: string) => rows.find((r) => r.name === n)!;
const order = ['dry', 'dusting', '1 in', '3 in', '6 in'].map(by);
check(order.every((r, i) => i === 0 || (r.stop > order[i - 1].stop && r.corner <= order[i - 1].corner)) && by('6 in').corner < by('dry').corner,
  'deeper snow: longer to stop, and it slides at a lower speed');
check(by('dusting').stop < by('dry').stop * 1.1 && by('dusting').corner >= by('dry').corner - 1, 'a dusting barely matters');
check(by('6 in').stop > by('dry').stop * 2.2, `six inches: more than twice as far to stop (${(by('6 in').stop / by('dry').stop).toFixed(1)}x)`);
check(by('6 in packed').stop < by('6 in').stop, 'packed snow holds better than fresh');
// Rain: noticeably (a tenth further to stop at least), but only a little (better than 3 inches).
check(by('wet').stop > by('dry').stop * 1.1 && by('wet').stop < by('3 in').stop,
  `a soaked road a little worse than dry, and you notice (${(by('wet').stop / by('dry').stop).toFixed(2)}x as far to stop)`);
// By street: a busy road feels the weather less than an ordinary one, a quiet one or an alley more.
const onUse = (code: number, use: number) => code | (use << USE_SHIFT);
const wetBy = [USE_BUSY, USE_ORDINARY, USE_QUIET, USE_ALLEY].map((u) => stopping(sedan, onUse(surface(0, false, 3), u)));
const snowBy = [USE_BUSY, USE_ORDINARY, USE_QUIET, USE_ALLEY].map((u) => stopping(sedan, onUse(surface(3), u)));
console.log(`     stopping from 20 m/s, soaked / 3 in: busy ${wetBy[0].toFixed(1)} / ${snowBy[0].toFixed(1)} m, ordinary ${wetBy[1].toFixed(1)} / ${snowBy[1].toFixed(1)}, quiet ${wetBy[2].toFixed(1)} / ${snowBy[2].toFixed(1)}, alley ${wetBy[3].toFixed(1)} / ${snowBy[3].toFixed(1)}`);
check([wetBy, snowBy].every((a) => a[0] < a[1] && a[1] < a[2] && a[2] < a[3]), 'a busy road holds better in the rain and snow than a quiet street, an alley worst');
// The handbrake turn: swings round less violently than it did (the spin was 1.7× the turn rate),
// and slides further on a wet road and further still in snow.
const handbrakeTurn = (code: number) => {
  const b = moving(15);
  let path = 0, spin = 0;
  for (let i = 0; i < 30 * 6 && Math.hypot(b.vx, b.vy) > 0.3; i++) {
    const x = b.x, y = b.y;
    stepVehicle(b, sedan, ctl({ handbrake: true, steer: 1 }), DT, open, true, undefined, undefined, code);
    path += Math.hypot(b.x - x, b.y - y); spin = Math.max(spin, Math.abs(b.av));
  }
  return { path, spin };
};
const [hDry, hWet, hSnow] = [0, surface(0, false, 3), surface(3)].map(handbrakeTurn);
console.log(`     handbrake turn from 15 m/s: slides ${hDry.path.toFixed(1)} m dry, ${hWet.path.toFixed(1)} wet, ${hSnow.path.toFixed(1)} in 3 in of snow; spins at most ${(hDry.spin / sedan.turnRate).toFixed(2)}x its turn rate`);
check(hDry.spin < sedan.turnRate * 1.6 && hWet.path > hDry.path * 1.1 && hSnow.path > hWet.path, 'a handbrake turn is gentler, and slides further wet and further still in snow');
const rec = recovery(sedan, surface(6));
check(rec < 3, `a slide in six inches still comes back in line (${rec.toFixed(1)} s once the wheel's straight)`);

// 2. What it's driving: a 4x4 and a heavy truck do better, a bike worse.
const deep = surface(6);
const ratio = (id: string) => stopping(spec(id), deep) / stopping(spec(id), 0);
const [rSedan, rSuv, rTruck, rBike] = ['sedan', 'suv', 'boxtruck', 'streetbike'].map(ratio);
console.log(`     stopping in six inches against dry: sedan ${rSedan.toFixed(2)}x, SUV ${rSuv.toFixed(2)}x, box truck ${rTruck.toFixed(2)}x, streetbike ${rBike.toFixed(2)}x`);
check(rSuv < rSedan && rTruck < rSedan && rBike > rSedan, 'a 4x4 and a heavy truck cope better than a sedan, a bike worse');

// 3. The streets fill while it snows (a blizzard fastest), drift deeper off the road, and melt.
const fake = { city: { segs: Array.from({ length: 40 }, (_, i) => ({ lanes: i % 4 ? 1 : 2 })) } } as never;
const sky = (snow: number, storm = 0, rain = 0) => ({ cloud: 1, rain, storm, fog: 0, snow });
const hoursTo = (snow: number, storm: number, inches: number) => {
  const s = newSnow(40);
  for (let h = 0; h < 48 * 60; h++) { stepSnow(s, fake, sky(snow, storm), 1, 1 / 60); if (s.field.seg.every((v) => v / 2 >= inches)) return (h + 1) / 60; }
  return Infinity;
};
const steady = hoursTo(0.55, 0, 6), blizzard = hoursTo(1, 1, 6);
console.log(`     every street at six inches: a steady snow ${steady.toFixed(1)} game hours, a blizzard ${blizzard.toFixed(1)}`);
// (Every street: the busy ones, which traffic packs down, take longest.)
check(blizzard < steady && blizzard > 1 && steady < 9, 'a blizzard fills the streets faster than a steady snow');
const s = newSnow(40);
for (let h = 0; h < 24 * 60; h++) stepSnow(s, fake, sky(1, 1), 1, 1 / 60);
check(s.field.seg.every((v) => v === 12) && s.field.ground === 72, `a long blizzard: 6 inches on every street, 3 feet off them (${s.field.ground / 2} in)`);
let melted = 0;
for (; melted < 72 * 60 && s.field.seg.some((v) => v > 0); melted++) stepSnow(s, fake, sky(0), 1, 1 / 60);
const winterMelt = melted / 60;
const { coldOf, dateOf, calendarFor, calendarDayOf } = await import('../src/shared/calendar');
for (const days of [0, 1, 7, 31]) {
  const spec = calendarFor(days);
  const drift = newSnow(40);
  stepSnow(drift, fake, sky(1), 1, 3);
  const before = drift.ground;
  const jan = calendarDayOf(2028, 1, 1, spec), mar = calendarDayOf(2028, 3, 1, spec);
  const advance = (day: number) => {
    for (let hour = 0; hour < 24; hour++) stepSnow(drift, fake, sky(0), coldOf(dateOf(day, hour * 60, spec).yearT), 1);
  };
  for (let day = jan; day < mar; day++) advance(day);
  check(drift.ground === before && drift.field.live && drift.field.seg.every(v => !v), 'January and February keep snow while streets clear, days/month ' + days);
  stepSnow(drift, fake, sky(0.55), 1, 1);
  check(drift.ground > before, 'another storm adds to the old cover');
  const after = drift.ground;
  stepSnow(drift, fake, sky(0, 0, 1), 1, 1);
  check(drift.ground < after && drift.ground > 0, 'rain thaws frozen ground gradually');
  const end = calendarDayOf(2028, 7, 1, spec);
  for (let day = mar; day < end; day++) advance(day);
  check(!drift.field.live && drift.ground === 0, 'spring removes snow and returns to dry physics');
}
setSnow({ snow: s, city: fake } as never, 6);
for (melted = 0; melted < 72 * 60 && s.field.seg.some((v) => v > 0); melted++) stepSnow(s, fake, sky(0), 0.4, 1 / 60);
console.log(`     six inches melts off the streets in ${winterMelt.toFixed(1)} game hours at midwinter, ${(melted / 60).toFixed(1)} in a mild month`);
check(winterMelt > 6 && melted / 60 < winterMelt, 'it melts after, slowly at midwinter and quicker when milder');
const wet = newSnow(40);
for (let h = 0; h < 60; h++) stepSnow(wet, fake, sky(0, 0, 1), 0, 1 / 60);
check(wet.field.wet === 3 && wet.field.seg.every((v) => v === 0), 'rain leaves the roads wet, no snow');
let dried = 0;
for (; dried < 12 * 60 && wet.field.wet > 0; dried++) stepSnow(wet, fake, sky(0), 0, 1 / 60);
check(dried / 60 > 2.5 && dried / 60 < 6, `and they stay slippery a while after it stops (${(dried / 60).toFixed(1)} game hours to dry)`);
const busySnow = newSnow(40);
for (let h = 0; h < 3 * 60; h++) stepSnow(busySnow, fake, sky(0.55), 1, 1 / 60);
const depthOf = (busy: boolean) => { const d = busySnow.depth.filter((_, i) => (i % 4 === 0) === busy); return d.reduce((a, b) => a + b, 0) / d.length / 2; };
check(depthOf(true) < depthOf(false) * 0.85, `traffic keeps a busy road clearer (${depthOf(true).toFixed(1)} in against ${depthOf(false).toFixed(1)} after three hours)`);

// 4. The client's copy from the snapshots is the server's, number for number, and small.
const { World } = await import('../src/server/game/world');
const w = new World(1);
const pl = {} as never;
const client = new RoadSnow(w.city.segs.length);
let bytes = 0, sends = 0, worst = 0;
for (let m = 0; m < 6 * 60; m++) {
  stepSnow(w.snow, w, sky(m < 240 ? 1 : 0, m < 240 ? 1 : 0), 1, 1 / 60);
  const sn = snowWire(w, pl);
  if (sn) { client.read(sn); const n = JSON.stringify(sn).length; bytes += n; sends++; if (m > 0) worst = Math.max(worst, n); }
}
const same = client.ground === w.snow.field.ground && client.wet === w.snow.field.wet && client.seg.every((v, i) => v === w.snow.field.seg[i]) && client.use.every((v, i) => v === w.snow.field.use[i]);
console.log(`     ${w.city.segs.length} streets: ${sends} updates in 6 game hours, ${(bytes / 1024).toFixed(1)} KB in all, the biggest after the first ${worst} bytes`);
check(same, "the client's snow and street uses match the server's after 6 game hours of updates");
check(w.city.segs.some((g, i) => g.lanes > 1 && client.use[i] === USE_BUSY) && w.city.segs.every((g, i) => !g.alley || client.use[i] === USE_ALLEY), 'main roads start busy, alleys are alleys');
// (About 2.7 bytes a street: 2,500 for the 920 of a 2 km city.)
check(worst < w.city.segs.length * 2.7, 'each update sends only the streets that changed');
// Traffic's slush tracks: the driving lanes hold better than the parking lane beside them.
{
  const { LANE_W, PARK_W } = await import('../src/shared/world/cityTypes');
  setSnow(w, 6);
  const street = w.city.segs.find((g) => g.axis === 'h' && g.parking && !g.alley && g.x1 - g.x0 > 60)!;
  const mid = (street.x0 + street.x1) / 2;
  const lane = w.snow.field.at(w.map, mid, street.y0 + LANE_W / 2), curb = w.snow.field.at(w.map, mid, street.y0 + LANE_W * street.lanes + PARK_W / 2);
  check((lane & 31) === 9 && (curb & 31) === 12, `six inches: ${(lane & 31) / 2} in the lane's slush tracks, ${(curb & 31) / 2} in the parking lane`);
}

// 5. Traffic in six inches: slower than on a dry day, and no more crashes than it can take.
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { deterministic } = await import('../src/server/game/determinism');
deterministic();
const drive = (inches: number) => {
  const room = new Room('SNOW' + inches, RULES.citySeed);
  room.stop();
  const joined = room.join('Watcher', { send: () => {}, close: () => {} });
  if (typeof joined === 'string') throw new Error(joined);
  const rw = room.world;
  rw.weather = { from: 0, to: 0, t: 1, until: 1e9 };
  let speed = 0, n = 0, hurt = 0, careful = 0;
  const hp = new Map<number, number>();
  for (let t = 0; t < 60; t++) {
    for (let k = 0; k < 30; k++) {
      // Laid again every tick: the clear sky would melt it a little.
      if (inches) setSnow(rw, inches);
      joined.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick();
    }
    for (const v of rw.vehicles.values()) {
      if (!v.seats[0] || v.spec.movement !== 'wheels') continue;
      const sp = Math.hypot(v.body.vx, v.body.vy);
      if (!Number.isFinite(sp)) throw new Error(`vehicle ${v.id} NaN`);
      if (sp > 1) { speed += sp; n++; }
      if (t >= 10) { const was = hp.get(v.id); if (was !== undefined && v.hp < was) hurt += was - v.hp; }
      hp.set(v.id, v.hp);
      if (snowCaution(v.spec, v.surface ?? 0).speed < 1) careful++;
    }
  }
  return { speed: speed / Math.max(1, n), hurt, careful };
};
const dry = drive(0), snowy = drive(6);
console.log(`     traffic, a minute: ${dry.speed.toFixed(1)} m/s dry and ${snowy.speed.toFixed(1)} m/s in six inches; damage taken ${dry.hurt} dry, ${snowy.hurt} snowy`);
check(snowy.careful > 0 && snowy.speed < dry.speed * 0.9, 'traffic drives slower in deep snow');
check(snowy.hurt <= Math.max(400, dry.hurt * 3), "traffic in the snow doesn't pile up");

console.log(failures ? `${failures} snow-driving check(s) FAILED` : 'all snow-driving checks passed');
process.exit(failures ? 1 : 0);
