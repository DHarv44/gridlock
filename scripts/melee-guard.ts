// Headless checks of guarding, dodging and the soft lock (server combat/meleeGuard.ts, docs/MELEE.md):
// Aim held with a melee weapon raises a guard (and slows you); a light blow from the front is turned
// aside for a little chip damage, knocking the attacker back off it; a heavy one breaks through for
// less than it would, staggers and leaves the guard down a while; from behind a guard does nothing;
// jump while guarding is a dodge, quick and low, back from where you face; blows pass through its first
// moments but not later ones; and a player's swing turns onto whoever's nearest ahead.
// `npx tsx scripts/melee-guard.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/melee-guard';
const { Room } = await import('../src/server/room');
const { PEDS, RULES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { BTN, FX } = await import('../src/shared/protocol');
const { GUARD, HEAVY, REACT } = await import('../src/shared/meleeSwing');
const { DODGE, MOVE } = await import('../src/shared/sim/parkour');
const { giveWeapon, spawnPed } = await import('../src/server/game/factory');
const { swingPace } = await import('../src/server/game/combat/melee');
const { dodging, guarding } = await import('../src/server/game/combat/meleeGuard');
type Ped = import('../src/server/game/entities').Ped;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('GRD1', RULES.citySeed);
room.stop();
const join = (name: string) => { const j = room.join(name, { send: () => {}, close: () => {} }); if (typeof j === 'string') throw new Error(j); room.stop(); return j; };
const pl = join('Slugger'), pl2 = join('Dancer');
const w = room.world;
const me = w.peds.get(pl.pid)!, dancer = w.peds.get(pl2.pid)!;
const civ = PEDS.findIndex((p) => p.behaviour === 'civilian');
const open = w.city.segs.find((s) => s.axis === 'h' && s.lanes > 1 && s.x1 - s.x0 > 80 && s.x0 > 500)!;
const home = { x: (open.x0 + open.x1) / 2, y: open.y0 };
const fx: number[][] = [];
const emit = w.emit.bind(w);
w.emit = (...e: number[]) => { fx.push(e); emit(...e); };
const since = () => { const n = fx.length; return () => fx.slice(n); };
const bat = WEAPONS[weaponIndex('bat')];
const arm = (p: Ped, id: string) => { p.wi = p.weapons.findIndex((h) => h.w === weaponIndex(id)); if (p.wi < 0) p.wi = giveWeapon(p, weaponIndex(id), 0); };

const marks: Ped[] = [];
/** A mark at `d` m along +x (or `rel` rad off it), facing `face`, holding a bat, guarding if `guard`. */
function mark(d: number, guard: boolean, face = Math.PI, rel = 0): Ped {
  const m = spawnPed(w, civ, me.body.x + Math.cos(rel) * d, me.body.y + Math.sin(rel) * d, face);
  m.ai = null; m.hp = 5000; m.guardWish = guard;
  arm(m, 'bat');
  marks.push(m);
  return m;
}
const idle = (btn = 0) => { pl.queue.push([0, 0, 0, 0, 0, 0, btn, -1]); pl2.queue.push([0, 0, 0, 0, 0, Math.PI, 0, -1]); room.tick(); };
function reset(): void {
  for (const m of marks.splice(0)) w.peds.delete(m.id);
  me.body.x = home.x; me.body.y = home.y; me.body.vx = me.body.vy = 0; me.body.angle = 0;
  me.aim = 0; me.swing = undefined; me.stagger = 0; me.down = 0; me.combo = undefined; me.fireCd = 0; me.trigger = false; me.triggerPrev = false;
  // The dancer further along the same open road (it runs 40 m+ each way from home), never off it: 30 m
  // across was inside whatever block the city put there, a wall right behind a dodge.
  dancer.body.x = home.x + 30; dancer.body.y = home.y; dancer.body.vx = dancer.body.vy = 0; dancer.move = null;
  for (let i = 0; i < 3; i++) idle();
}
/** One swing along +x: the trigger held `held` ticks, then played out; `during` runs before each tick. */
function swing(held = 1, during?: (t: number) => void): void {
  for (let t = 0; t < 60; t++) {
    pl.queue.push([0, 0, 0, 0, 0, 0, t < held ? BTN.fire : 0, -1]);
    pl2.queue.push([0, 0, 0, 0, 0, Math.PI, 0, -1]);
    during?.(t);
    room.tick();
    if (t > held && !me.swing) break;
  }
}
const hitOn = (ev: number[][], m: Ped) => ev.find((e) => e[0] === FX.Hit && e[1] === me.id && e[2] === m.id);
arm(me, 'bat');

// A player raises a guard by holding Aim with a melee weapon, and moves slower behind it.
reset(); arm(dancer, 'bat');
pl2.queue.push([0, 0, 0, 0, 0, Math.PI, BTN.aim, -1]); pl.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick();
check(guarding(dancer, w.time), 'Aim held with a bat: guarding');
check(swingPace(dancer, w.time) === GUARD.pace, `and slowed to ${GUARD.pace} of a walk`);
arm(dancer, 'pistol');
check(!guarding(dancer, w.time), 'Aim held with a gun: no guard');
arm(dancer, 'bat');

// A light blow into a guard from the front: turned aside, a little chip, the attacker knocked back.
reset();
let m = mark(1.2, true);
let ev = since();
swing(1);
let hit = hitOn(ev(), m);
check(!!hit && hit[5] === REACT.blocked, `a light bat into a guard is blocked (reaction ${hit?.[5]})`);
check(Math.abs(5000 - m.hp - bat.damage * GUARD.chip) < 0.01, `for chip damage only (${(5000 - m.hp).toFixed(1)} of ${bat.damage})`);
check(m.down === 0 && (m.stagger ?? 0) === 0, 'they hold their ground');
let recoiled = false;
reset(); m = mark(1.2, true);
swing(1, () => { recoiled ||= (me.stagger ?? 0) > 0; });
check(recoiled, 'and the attacker is knocked back off it');

// A heavy one breaks through: staggers (never floors), for less, and the guard's down a while.
reset(); m = mark(1.2, true);
ev = since();
swing(12);
hit = hitOn(ev(), m);
check(!!hit && hit[5] === REACT.stagger && hit[4] === 0, `a heavy bat breaks the guard and staggers (reaction ${hit?.[5]})`);
const broke = bat.damage * HEAVY.damage * GUARD.breakDamage;
check(Math.abs(5000 - m.hp - broke) < 0.01 && m.down === 0, `for less than a clean heavy (${(5000 - m.hp).toFixed(1)} of ${(bat.damage * HEAVY.damage).toFixed(1)})`);
check((m.guardOffT ?? 0) > w.time - 1 && (m.guardOffT ?? 0) - w.time <= GUARD.broken, 'the guard stays down a while after');

// From behind, a guard does nothing.
reset(); m = mark(1.2, true, 0);
ev = since();
swing(1);
hit = hitOn(ev(), m);
check(!!hit && hit[5] !== REACT.blocked && 5000 - m.hp >= bat.damage - 0.01, 'a guard facing away blocks nothing');

// A dodge: jump while guarding steps quick and low back from where you face.
reset(); arm(dancer, 'bat');
const dx0 = dancer.body.x, dy0 = dancer.body.y;
pl2.queue.push([0, 0, 0, 0, 0, Math.PI, BTN.aim | BTN.jump, -1]); pl.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick();
check(dancer.move?.k === MOVE.dodge, 'jump while guarding is a dodge');
check(dodging(dancer), 'blows pass through its first moments');
for (let i = 0; i < 15; i++) { pl2.queue.push([0, 0, 0, 0, 0, Math.PI, BTN.aim, -1]); pl.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick(); }
const went = dancer.body.x - dx0;
check(went > DODGE.speed * DODGE.dur * 0.6 && Math.abs(dancer.body.y - dy0) < 0.3, `back away from the way they face (${went.toFixed(2)} m)`);
check(!dancer.move, 'and over quickly');
reset();
pl2.queue.push([0, 0, 0, 0, 0, Math.PI, BTN.jump, -1]); pl.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick();
check(dancer.move?.k === MOVE.jump, 'jump without guarding is still a jump');

// I-frames: a blow lands on someone late in a dodge but not early in one (dodged on the spot here, so
// only the timing differs).
const inPlace = (p: Ped, t: number) => { p.move = { k: MOVE.dodge, t, dur: DODGE.dur * 10, x0: p.body.x, y0: p.body.y, z0: 0, x1: p.body.x, y1: p.body.y, z1: 0, top: 0, vx: 0, vy: 0, edge: 0 }; };
reset(); m = mark(1.2, false);
swing(1, () => inPlace(m, 0));
check(m.hp === 5000, 'a blow passes through the start of a dodge');
reset(); m = mark(1.2, false);
swing(1, () => inPlace(m, DODGE.clear + 0.02));
check(m.hp < 5000, 'but lands past it');

// The soft lock: a swing turns onto whoever's nearest ahead, within reach and a little past it.
reset(); m = mark(1.6, false, Math.PI, 0.5);
let dir = NaN;
swing(1, (t) => { if (t === 1) dir = me.swing?.dir ?? NaN; });
check(m.hp < 5000 && Math.abs(dir - 0.5) < 0.02, `a swing turns onto someone half a radian off the aim (swung at ${dir.toFixed(2)})`);
reset(); m = mark(1.6, false, Math.PI, 1.3);
swing(1, (t) => { if (t === 1) dir = me.swing?.dir ?? NaN; });
check(Math.abs(dir) < 1e-6, `but not onto someone well off to the side (swung at ${dir.toFixed(2)})`);
const far = mark(3.5, false, Math.PI, 0.4);
reset();
const near = mark(1.2, false, Math.PI, -0.4);
marks.push(far);
swing(1);
check(near.hp < 5000, 'the nearest ahead is the one it turns to');

console.log(failures ? `${failures} check(s) failed` : 'all melee-guard checks passed');
process.exit(failures ? 1 : 0);
