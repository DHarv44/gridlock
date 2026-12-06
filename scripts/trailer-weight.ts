// Headless checks of a trailer's mass (shared/sim/trailerBody.ts, server systems/trailers.ts): a
// loaded semi pulls away slower and stops longer than with a weightless trailer; it shoves the
// tractor wide in a bend; it sways at speed and settles; braking hard in a bend it holds on dry
// pavement and jackknifes on a wet or snowy road; the bumper-pull horse trailer sways more than the
// gooseneck and both settle; and the server's step is the one the client predicts.
// `npx tsx scripts/trailer-weight.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/trailer-weight';
const { Room } = await import('../src/server/room');
const { RULES, vehicleIndex } = await import('../src/shared/packs');
const { stepTrailer, stepVehicle, trailerBraking } = await import('../src/shared/sim/physics');
const { wrapAngle } = await import('../src/shared/math');
const { spawnVehicle } = await import('../src/server/game/factory');
const { updateTrailers } = await import('../src/server/game/systems/trailers');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('TRAILERWEIGHT', RULES.citySeed);
room.stop();
const w = room.world;
const DT = 1 / 30;
const WET = 3 << 6, SNOW = 12; // surface codes (shared/sim/snow.ts): a soaked road; six inches, fresh

// Open water off the island: nothing to hit for a long way.
function clearSpot(): { x: number; y: number } {
  const size = 400;
  for (let y = -600; y < 4000; y += 100) for (let x = -600; x < 4000; x += 100) {
    let any = false;
    w.statics.near(x - size / 2, y - size / 2, x + size / 2, y + size / 2, () => { any = true; }, () => { any = true; });
    if (!any && !w.statics.terrain) return { x, y };
  }
  throw new Error('no open ground');
}
const open = clearSpot();

type Rig = ReturnType<typeof spawnVehicle>;
type Plan = (t: number, v: Rig) => [number, number];
interface Sample { t: number; x: number; speed: number; rel: number; slip: number; jack: boolean }

/** Drives a rig by `plan` (throttle, steer per second) on `surface`; `weightless`: the trailer
 *  follows the hitch with no mass (as slice 1 had it), to compare with. Server path otherwise. */
function drive(id: string, plan: Plan, secs: number, surface = 0, speed = 0, weightless = false): Sample[] {
  for (const v of [...w.vehicles.values()]) w.vehicles.delete(v.id);
  const v = spawnVehicle(w, vehicleIndex(id), open.x, open.y, 0);
  v.trailer = 0; v.body.vx = speed; v.surface = surface;
  const out: Sample[] = [];
  for (let k = 0; k < secs * 30; k++) {
    const [throttle, steer] = plan(k / 30, v);
    Object.assign(v.ctl, { throttle, steer, handbrake: false });
    stepVehicle(v.body, v.spec, v.ctl, DT, w.statics, true, undefined, undefined, surface);
    v.surface = surface;
    if (weightless) v.trailer = stepTrailer(v.body, v.spec, v.trailer, DT, w.statics).angle;
    else updateTrailers(w, DT);
    const c = Math.cos(v.body.angle), s = Math.sin(v.body.angle), pivot = v.spec.rearAxle ?? 0;
    // Sideways speed of the tractor's rear axle: how far it's being shoved off its line.
    const slip = -v.body.vx * s + v.body.vy * c - v.body.av * pivot;
    out.push({ t: k / 30, x: v.body.x - open.x, speed: Math.hypot(v.body.vx, v.body.vy), rel: wrapAngle(v.trailer - v.body.angle), slip, jack: !!v.jackknifed });
  }
  return out;
}
const deg = (r: number) => `${(r * 57.3).toFixed(0)}°`;
const cruise = (to: number, steer: (t: number) => number): Plan => (t, v) => [Math.hypot(v.body.vx, v.body.vy) < to ? 0.6 : 0, steer(t)];
/** The brake pedal at `pedal` until it stops (then off, or it would reverse). */
const brakeTo0 = (v: Rig, pedal: number) => (v.body.vx * Math.cos(v.body.angle) + v.body.vy * Math.sin(v.body.angle) > 0.3 ? -pedal : 0);

// 1. Pulls away slower, stops longer.
{
  const pull = (wl: boolean) => drive('semi', () => [1, 0], 10, 0, 0, wl).at(-1)!.speed;
  const loaded = pull(false), light = pull(true);
  check(loaded < light * 0.8, `full throttle for 10 s, loaded it makes ${loaded.toFixed(1)} m/s (${light.toFixed(1)} weightless)`);
  const stop = (wl: boolean) => drive('semi', (t, v) => [t < 0.1 ? 0 : brakeTo0(v, 1), 0], 8, 0, 20, wl).find((r) => r.speed < 0.3)!.x;
  const heavy = stop(false), bare = stop(true);
  check(heavy > bare * 1.3, `braking from 72 km/h it stops in ${heavy.toFixed(0)} m (${bare.toFixed(0)} m weightless)`);
}

// 2. In a bend it shoves the tractor's tail wide.
{
  const bend = (wl: boolean) => drive('semi', cruise(12, () => 0.25), 6, 0, 12, wl).slice(60).reduce((a, r) => a + Math.abs(r.slip), 0) / 120;
  const loaded = bend(false), light = bend(true);
  check(loaded > light * 1.5 && loaded > 0.05, `around a bend at 43 km/h the tractor's rear is shoved out at ${loaded.toFixed(2)} m/s (${light.toFixed(2)} weightless)`);
}

// 3. Sway: a flick of the wheel at speed sets it swinging past straight; it settles. At a crawl it doesn't.
function sway(id: string, speed: number): { over: number; settled: boolean; peak: number } {
  const run = drive(id, cruise(speed, (t) => (t > 1 && t < 1.4 ? 0.5 : 0)), 9, 0, speed).slice(30);
  const first = run.reduce((a, r) => (Math.abs(r.rel) > Math.abs(a) ? r.rel : a), 0);
  const over = Math.max(0, ...run.map((r) => -Math.sign(first) * r.rel));
  return { over, peak: Math.abs(first), settled: run.slice(-60).every((r) => Math.abs(r.rel) < 0.01) };
}
{
  const fast = sway('semi', 22), slow = sway('semi', 6);
  check(fast.over > 0.01 && fast.settled, `at 80 km/h a flick of the wheel swings it ${deg(fast.over)} past straight, then it settles`);
  check(slow.over < 0.005, `at 22 km/h it just follows (${deg(slow.over)} past straight)`);
  const bp = sway('horse_rig', 24), gn = sway('goose_rig', 24);
  check(bp.over > gn.over && bp.settled && gn.settled, `the bumper-pull horse trailer sways more than the gooseneck (${deg(bp.over)} against ${deg(gn.over)}), and both settle`);
  const flat = sway('horse_rig', 28);
  check(flat.settled && flat.peak < 0.5, `flat out (100 km/h) the bumper-pull still settles (swung ${deg(flat.peak)})`);
}

// 4. Braking hard in a bend: holds on dry pavement, jackknifes on a wet or snowy road.
function brakeInBend(surface: number): { fold: number; jack: boolean } {
  const run = drive('semi', (t, v) => (t < 3 ? cruise(13, () => 0.25)(t, v) : [brakeTo0(v, 1), 0.25]), 9, surface, 13);
  return { fold: Math.max(...run.map((r) => Math.abs(r.rel))), jack: run.some((r) => r.jack) };
}
{
  const dry = brakeInBend(0), wet = brakeInBend(WET), snow = brakeInBend(SNOW);
  check(dry.fold < 0.2 && !dry.jack, `dry: braking hard in a bend it holds its line (folds ${deg(dry.fold)})`);
  check(wet.fold > 0.61, `wet: the trailer swings around on the cab, a jackknife (folds ${deg(wet.fold)})`);
  check(snow.fold > 0.52, `snow: so it does in the snow (folds ${deg(snow.fold)})`);
  // Gently, it makes it around.
  const gentle = drive('semi', (t, v) => (t < 3 ? cruise(10, () => 0.25)(t, v) : [brakeTo0(v, 0.35), 0.25]), 9, SNOW, 10);
  check(Math.max(...gentle.map((r) => Math.abs(r.rel))) < 0.5, 'braking gently on snow it stays in one piece');
}

// 5. The server's step is the client's: the same inputs through stepTrailer with its own motion, as
//    the client's prediction runs it, give the same trailer to the last bit.
{
  const server = drive('semi', (t, v) => [t < 4 ? 1 : -1, Math.sin(t * 2) * 0.6], 7, SNOW).map((r) => r.rel);
  for (const v of [...w.vehicles.values()]) w.vehicles.delete(v.id);
  const v = spawnVehicle(w, vehicleIndex('semi'), open.x, open.y, 0);
  v.trailer = 0;
  const motion = { rate: 0, vx: 0, vy: 0, at: NaN };
  let same = true, trailer = 0;
  for (let k = 0; k < 7 * 30; k++) {
    const t = k / 30, c = { throttle: t < 4 ? 1 : -1, steer: Math.sin(t * 2) * 0.6, handbrake: false, up: false, down: false } as never;
    stepVehicle(v.body, v.spec, c, DT, w.statics, true, undefined, undefined, SNOW);
    trailer = stepTrailer(v.body, v.spec, trailer, DT, w.statics, { motion, braking: trailerBraking(v.body, c), surface: SNOW }).angle;
    if (wrapAngle(trailer - v.body.angle) !== server[k]) same = false;
  }
  check(same, 'the client\'s prediction steps the trailer exactly as the server does');
}

console.log(failures ? `\n${failures} FAILED` : '\nall trailer-weight checks passed');
process.exit(failures ? 1 : 0);
