// Headless checks of Redrock's teams and wagons on the trailer physics (shared/sim/trailer.ts,
// trailerBody.ts): a horse team is not a truck. A loaded wagon makes the team slower to pick up and
// to pull up than an empty one, but every wagon still gets to a canter and stops in a few lengths;
// it follows the team round a bend inside its track, doesn't sway, holds together flat out through
// a turn, and a driver who knows how backs it straight. `npx tsx scripts/wagons.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/wagons';
const { installUniverse } = await import('../src/shared/packs');
const { loadUniverse } = await import('../src/universes');
installUniverse(await loadUniverse('redrock'));
const { VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { backingSteer, stepTrailer, stepVehicle, trailerBraking, trailerFold } = await import('../src/shared/sim/physics');
const { wrapAngle } = await import('../src/shared/math');
const { gaitTurnRate } = await import('../src/shared/sim/mount');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const DT = 1 / 30;
// Flat open prairie: nothing to hit, no grade.
const open = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null, near: () => {} } as never;
const WAGONS = ['buckboard', 'covered_wagon', 'stagecoach', 'doctor_buggy', 'water_wagon', 'gatling_wagon'];

interface Sample { t: number; x: number; speed: number; rel: number; angle: number }
type Ctl = { throttle: number; steer: number; sprint?: boolean };
type Plan = (t: number, b: { vx: number; vy: number; angle: number }, trailer: number) => Ctl;

/** Drives wagon `id` by `plan`; `weightless`: the wagon follows the hitch with no mass. */
function drive(id: string, plan: Plan, secs: number, speed = 0, weightless = false): Sample[] {
  const spec = VEHICLES[vehicleIndex(id)];
  const b = { x: 0, y: 0, angle: 0, vx: speed, vy: 0, av: 0, alt: 0, vz: 0, skid: 0 } as never as { x: number; y: number; angle: number; vx: number; vy: number; av: number };
  const motion = { rate: 0, vx: 0, vy: 0, at: NaN };
  let trailer = 0;
  const out: Sample[] = [];
  for (let k = 0; k < secs * 30; k++) {
    const p = plan(k / 30, b, trailer);
    const c = { mx: 0, my: 0, throttle: p.throttle, steer: p.steer, handbrake: false, sprint: !!p.sprint, up: false, down: false };
    stepVehicle(b as never, spec, c, DT, open, true);
    trailer = stepTrailer(b, spec, trailer, DT, open, weightless ? {} : { motion, braking: trailerBraking(b, c) }).angle;
    out.push({ t: k / 30, x: b.x, speed: Math.hypot(b.vx, b.vy), rel: wrapAngle(trailer - b.angle), angle: b.angle });
  }
  return out;
}
const deg = (r: number) => `${(r * 57.3).toFixed(0)}°`;

for (const id of WAGONS) {
  const spec = VEHICLES[vehicleIndex(id)], g = spec.gaits!, len = spec.length + spec.trailer!.length;
  console.log(`\n${spec.name} (${len.toFixed(1)} m, team ${spec.mass} kg, wagon ${spec.trailer!.mass ?? '-'} kg)`);
  // Picks up to a canter: slower loaded, but it gets there.
  const pick = (wl: boolean) => drive(id, () => ({ throttle: 1, steer: 0 }), 15, 0, wl).find((r) => r.speed > g.canter * 0.95)?.t ?? 99;
  const loaded = pick(false), light = pick(true);
  check(loaded > light * 1.15 && loaded < 6, `picks up to a canter in ${loaded.toFixed(1)} s (${light.toFixed(1)} s empty)`);
  // Reined in from a canter: rolls on into the team, but pulls up within a few lengths.
  const stop = (wl: boolean) => drive(id, (t, b) => ({ throttle: b.vx > 0.3 ? -1 : 0, steer: 0 }), 8, g.canter, wl).find((r) => r.speed < 0.3)?.x ?? 99;
  const heavy = stop(false), bare = stop(true);
  check(heavy > bare * 1.1 && heavy < len * 3, `reined in from a canter it stops in ${heavy.toFixed(1)} m (${bare.toFixed(1)} m empty)`);
  // Round a bend at a trot: the wagon trails the team round inside its track, well off its stop.
  const bend = drive(id, (t) => ({ throttle: 0.6, steer: t > 1 && t < 4 ? 1 : 0 }), 8, g.trot);
  const most = Math.max(...bend.map((r) => Math.abs(r.rel)));
  check(most > 0.15 && most < trailerFold(spec) * 0.8 && Math.abs(bend.at(-1)!.rel) < 0.05, `round a bend at a trot it trails ${deg(most)} off the team's line, and straightens after`);
  // A flick of the reins at a gallop: no sway, it just follows.
  const flick = drive(id, (t) => ({ throttle: 1, sprint: true, steer: t > 1 && t < 1.4 ? 0.8 : 0 }), 7, g.gallop).slice(30);
  const first = flick.reduce((a, r) => (Math.abs(r.rel) > Math.abs(a) ? r.rel : a), 0);
  const over = Math.max(0, ...flick.map((r) => -Math.sign(first) * r.rel));
  check(over < 0.02, `at a gallop a flick of the reins doesn't set it swaying (${deg(over)} past straight)`);
  // Flat out through a hard turn, then reined in hard: the team holds its line (it doesn't skid
  // like a truck's tires), so the wagon rolls on into the breeching and never jackknifes.
  const fwd = (b: { vx: number; vy: number; angle: number }) => b.vx * Math.cos(b.angle) + b.vy * Math.sin(b.angle);
  const hard = drive(id, (t, b) => (t < 3 ? { throttle: 1, sprint: true, steer: 1 } : { throttle: fwd(b) > 0.3 ? -1 : 0, steer: 0 }), 6, g.gallop);
  const fold = Math.max(...hard.map((r) => Math.abs(r.rel)));
  check(fold < trailerFold(spec) * 0.6, `galloping through a hard turn and reined in, it doesn't jackknife (${deg(fold)})`);
  // Backing: left alone it folds; a driver who knows how keeps it straight.
  const yaw = gaitTurnRate(spec, g.back);
  const kept = drive(id, (t, b, tr) => ({ throttle: -1, steer: backingSteer(b as never, spec, tr, yaw) }), 8, 0, false);
  const offTrack = Math.max(...kept.map((r) => Math.abs(r.rel))), back = -kept.at(-1)!.x;
  check(offTrack < 0.15 && back > g.back * 4, `steered right, it backs ${back.toFixed(1)} m straight (within ${deg(offTrack)})`);
}

console.log(failures ? `\n${failures} FAILED` : '\nall wagon checks passed');
process.exit(failures ? 1 : 0);
