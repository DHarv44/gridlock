// Headless checks of the on-foot fight (docs/PLAN.md O, C4): a gunman winds up before the first
// shot, fires in bursts with gaps, takes cover behind a parked car, and no more than two fire at
// one person at once (ai/combat.ts, ai/cover.ts); the police shoot rather than cuff at a lethal
// wanted level or with a gun drawn on them (ai/arrest.ts); aiming at eye level walks slower with a
// tighter spread (shared/sim/recoil.ts) and leans out past cover (combat/lean.ts); a combo's third blow
// is a finisher (combat/melee.ts).
// `npx tsx scripts/combat-ai.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/combat-ai';
const { Room } = await import('../src/server/room');
const { PEDS, RULES, UNARMED, VEHICLES, WANTED, WEAPONS, vehicleIndex, weaponIndex } = await import('../src/shared/packs');
const { BTN, FX } = await import('../src/shared/protocol');
const { DT, AIM_WALK } = await import('../src/shared/sim/physics');
const { spawnPed, spawnVehicle } = await import('../src/server/game/factory');
const { setTask } = await import('../src/server/game/ai/tasks');
const { MAX_SHOOTERS } = await import('../src/server/game/ai/combat');
const { addHeat } = await import('../src/server/game/systems/wanted');
const { newRecoil, recoilOf, spreadCone } = await import('../src/shared/sim/recoil');
const { leanOf, updateLean } = await import('../src/server/game/combat/lean');
const { deterministic } = await import('../src/server/game/determinism');
type Ped = import('../src/server/game/entities').Ped;

// The fights play out the same every run, however busy the machine (game/determinism.ts): the
// passers-by and traffic around them, and who first thinks when, as on CI.
deterministic();

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('FGHT', RULES.citySeed);
room.stop();
const pl = room.join('Target', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
pl.god = true;
// Out in the open (a long, wide street), well away from the spawn point's walls.
const open = w.city.segs.find((s) => s.axis === 'h' && s.lanes > 1 && s.x1 - s.x0 > 120 && s.x0 > 500)!;
const at = { x: (open.x0 + open.x1) / 2, y: (open.y0 + open.y1) / 2 };
const still = (btn = 0, mx = 0) => pl.queue.push([0, mx, 0, 0, 0, me.aim, btn, -1]);
const place = () => { me.body.x = at.x; me.body.y = at.y; me.body.vx = 0; me.body.vy = 0; };
const rifle = weaponIndex('rifle');
const soldier = PEDS.findIndex((p) => p.behaviour === 'civilian');
const cop = PEDS.findIndex((p) => p.behaviour === 'police');
const spawned: Ped[] = [];
/** A gunman `dx` east and `dy` south of you, with a rifle, set on you. */
const gunman = (dx: number, dy: number): Ped => {
  const g = spawnPed(w, soldier, at.x + dx, at.y + dy, Math.PI);
  g.weapons = [{ w: rifle, clip: 30, ammo: 900 }]; g.wi = 0;
  setTask(g, 'attack', me.id);
  spawned.push(g);
  return g;
};
const clear = () => { for (const g of spawned.splice(0)) { g.dead = true; w.peds.delete(g.id); } };
const rounds = (g: Ped) => g.weapons[0].clip + g.weapons[0].ammo;
/** Ticks for `s` seconds, you standing still; `each` sees every tick. */
const run = (s: number, each: (t: number) => void = () => {}) => {
  for (let k = 0; k < Math.round(s / DT); k++) { place(); still(); room.tick(); each(k * DT); }
};

// One gunman at 16 m: a wind-up first, then bursts with gaps.
{
  place();
  const g = gunman(16, 0);
  const shots: number[] = [];
  let last = rounds(g);
  run(8, (t) => { const n = rounds(g); if (n < last) shots.push(t); last = n; });
  check(shots.length > 0 && shots[0] >= 0.35, `the first shot waits for a wind-up (${shots[0]?.toFixed(2)} s)`);
  const gaps = shots.slice(1).filter((t, i) => t - shots[i] >= 0.6).length;
  check(shots.length >= 6 && gaps >= 2, `bursts with gaps: ${shots.length} shots, ${gaps} gaps of 0.6 s or more`);
  clear();
}

// Four on one: never more than two in a burst at once, and the turns go round. All on one side,
// abreast, so a miss flies off down the street and not into one across from you.
{
  place();
  const gs = [gunman(15, -6), gunman(16, -2), gunman(15, 2), gunman(16, 6)];
  let most = 0;
  const fired = new Set<number>();
  const last = new Map(gs.map((g) => [g.id, rounds(g)]));
  run(10, () => {
    // (Should a stray round still drop one, or turn him on whoever hit him, only those on their
    // feet and still on you count.)
    most = Math.max(most, gs.filter((g) => !g.dead && g.down <= 0 && g.ai?.task === 'attack' && g.ai.target === me.id && g.ai.fight?.phase === 'burst').length);
    for (const g of gs) { if (rounds(g) < last.get(g.id)!) fired.add(g.id); last.set(g.id, rounds(g)); }
  });
  check(most <= MAX_SHOOTERS, `at most ${MAX_SHOOTERS} firing at once (most seen: ${most})`);
  check(fired.size >= 3, `the turns go round (${fired.size} of 4 fired)`);
  clear();
}

// One knocked down mid-burst: his turn goes to another, and his burst ends with it.
{
  place();
  const gs = [gunman(15, -4), gunman(16, 0), gunman(15, 4)];
  let downed: Ped | undefined;
  let most = 0;
  run(8, () => {
    downed ??= gs.find((g) => g.ai?.fight?.phase === 'burst');
    if (!downed) return;
    downed.down = 3; // kept down from then on
    most = Math.max(most, gs.filter((g) => g.ai?.task === 'attack' && g.ai.target === me.id && g.ai.fight?.phase === 'burst').length);
  });
  check(!!downed && downed.ai?.fight?.phase !== 'burst' && most <= MAX_SHOOTERS,
    `knocked down mid-burst, he gives up his turn (${downed?.ai?.task} ${downed?.ai?.fight?.phase}, most in a burst: ${most})`);
  clear();
}

// A parked car a few steps off: he takes cover behind it, and goes out to fire.
{
  place();
  const g = gunman(16, 0);
  const car = spawnVehicle(w, vehicleIndex('sedan'), at.x + 14.5, at.y + 3.5, Math.PI / 2);
  let hid = false, peeked = false;
  run(6, () => {
    const c = g.ai?.fight?.cover;
    if (!c) return;
    const d = (p: { x: number; y: number }) => Math.hypot(p.x - g.body.x, p.y - g.body.y);
    if (d(c.hide) < 0.6) hid = true;
    if (d(c.peek) < 0.6) peeked = true;
  });
  check(hid, 'he gets behind the parked car');
  check(peeked, 'and steps out from it to fire');
  clear();
  w.vehicles.delete(car.id);
}

// The police: cuffs at one star unarmed, a fight with a gun drawn on them or at a lethal level.
{
  place();
  const c = spawnPed(w, cop, at.x + 8, at.y, Math.PI);
  spawned.push(c);
  addHeat(pl, WANTED[0].heat - pl.heat);
  const lethal = WANTED.findIndex((l) => l.lethal);
  me.wi = me.weapons.findIndex((h) => h.w === UNARMED);
  setTask(c, 'arrest', me.id);
  run(0.3);
  check(c.ai!.task === 'arrest', 'one star, empty hands: the officer comes to cuff you');
  me.weapons.push({ w: weaponIndex('pistol'), clip: 12, ammo: 24 }); me.wi = me.weapons.length - 1;
  for (let k = 0; k < 3; k++) { place(); still(BTN.aim); room.tick(); }
  check(c.ai!.task === 'attack', 'a gun drawn on them: they fight');
  me.wi = me.weapons.findIndex((h) => h.w === UNARMED);
  setTask(c, 'arrest', me.id);
  addHeat(pl, WANTED[lethal].heat - pl.heat);
  run(0.2);
  check(c.ai!.task === 'attack', `wanted level ${lethal + 1}: they shoot, not cuff`);
  clear();
  pl.heat = 0; addHeat(pl, 0);
}

// Aiming at eye level: a slower walk and a tighter spread.
{
  place();
  const x0 = me.body.x;
  for (let k = 0; k < 10; k++) { still(BTN.steady, 1); room.tick(); }
  const pace = (me.body.x - x0) / (10 * DT);
  check(Math.abs(pace - me.spec.runSpeed * AIM_WALK) < 0.3, `aiming, you walk at ${pace.toFixed(2)} m/s (${AIM_WALK} of ${me.spec.runSpeed})`);
  const run = me.spec.runSpeed, cold = newRecoil(), rc = recoilOf(WEAPONS[weaponIndex('pistol')]);
  const aimed = spreadCone(cold, rc, 0, run, true), plain = spreadCone(cold, rc, 0, run, false), running = spreadCone(cold, rc, run, run, false);
  check(aimed < plain && plain < running, `the spread: ${aimed} aimed and still, ${plain} standing, ${running} running`);
}

// Light cover: up against a car's corner, aiming past it, you lean out.
{
  place();
  const spec = VEHICLES[vehicleIndex('sedan')];
  // Its long side across your aim (east), its end just short of your right (south).
  const car = spawnVehicle(w, vehicleIndex('sedan'), at.x + 0.35 + spec.width / 2, at.y + 0.25 - spec.length / 2, Math.PI / 2);
  me.aim = 0;
  run(DT); // (into the vehicle lookup, which each tick rebuilds)
  me.steady = true;
  for (let i = 0; i < 10; i++) updateLean(w, me, DT, true);
  const lean = leanOf(w, me);
  check(!!lean.hug && lean.side > 0, `against the car you hug it and lean out right (${lean.side} m)`);
  me.steady = false;
  for (let i = 0; i < 10; i++) updateLean(w, me, DT, false);
  check(!leanOf(w, me).hug, 'not aiming: the shared lean settles back');
  w.vehicles.delete(car.id);
}

// A combo's third blow is a finisher.
{
  place();
  const fx: number[][] = [];
  const emit = w.emit.bind(w);
  w.emit = (...e: number[]) => { fx.push(e); emit(...e); };
  const partner = room.join('Sparring partner', { send: () => {}, close: () => {} });
  if (typeof partner === 'string') throw new Error(partner);
  room.stop();
  const mark = w.peds.get(partner.pid)!;
  me.wi = me.weapons.findIndex((h) => h.w === UNARMED);
  for (let k = 0; k < 3; k++) {
    mark.body.x = me.body.x + 1.1; mark.body.y = me.body.y; mark.body.vx = 0; mark.body.vy = 0; mark.down = 0;
    me.aim = 0; me.fireCd = 0;
    pl.queue.push([0, 0, 0, 0, 0, 0, BTN.fire, -1]); room.tick();
    // Each punch wound up, thrown and recovered from (combat/melee.ts) before the next.
    for (let i = 0; i < 30 && (i < 3 || me.swing); i++) { pl.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick(); }
  }
  const blows = fx.filter((e) => e[0] === FX.Hit && e[1] === me.id && e[2] === mark.id);
  check(blows.length === 3 && !blows[0][4] && !blows[1][4] && blows[2][4] === 1, 'the third blow in a row is the finisher');
  check(mark.down > 0, 'and it floors them');
  check(WEAPONS[UNARMED].kind === 'melee', '(fists are a melee weapon)');
  room.leave(partner);
}

console.log(failures ? `${failures} check(s) failed` : 'all combat AI checks passed');
process.exit(failures ? 1 : 0);
