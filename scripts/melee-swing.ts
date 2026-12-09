// Headless checks of the melee swing (server combat/melee.ts, shared/meleeSwing.ts): a blow lands only
// once it's wound up, while it comes through, and never before; it reaches as far as the weapon does
// and no further, sweeps its arc (not behind you), never through a wall; a bat carries on into a
// second person where a fist stops at the first; holding the trigger makes a heavy swing that floors
// them, a tap a light one that staggers; a blow landing on you while you wind up stops your own; the
// swing and the hit go out with their timeline and reaction for everyone; and the new blunt weapons
// are in the pack, modeled.
// `npx tsx scripts/melee-swing.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/melee-swing';
const { Room } = await import('../src/server/room');
const { PEDS, RULES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { FX } = await import('../src/shared/protocol');
const { HEAVY, REACT, swingOf, swingTimes } = await import('../src/shared/meleeSwing');
const { giveWeapon, spawnPed } = await import('../src/server/game/factory');
const { swingPace } = await import('../src/server/game/combat/melee');
const { equipWeapon } = await import('../src/server/game/combat/weaponActions');
const { tickWeapon } = await import('../src/server/game/combat/fire');
type Ped = import('../src/server/game/entities').Ped;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('SWNG', RULES.citySeed);
room.stop();
const joined = room.join('Slugger', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const civ = PEDS.findIndex((p) => p.behaviour === 'civilian');
const open = w.city.segs.find((s) => s.axis === 'h' && s.lanes > 1 && s.x1 - s.x0 > 80 && s.x0 > 500)!;
const home = { x: (open.x0 + open.x1) / 2, y: open.y0 };
const fx: number[][] = [];
const emit = w.emit.bind(w);
w.emit = (...e: number[]) => { fx.push(e); emit(...e); };

const hold = (id: string) => {
  me.wi = me.weapons.findIndex((h) => h.w === weaponIndex(id));
  if (me.wi < 0) me.wi = giveWeapon(me, weaponIndex(id), 0);
  // These assertions time the swing from a ready weapon; draw timing has its own action tests.
  equipWeapon(me, me.wi); tickWeapon(me, me.weaponAction!.duration);
};
/** A mark standing at `d` m from you, `rel` rad off your aim (+ to the left), that takes it. */
const marks: Ped[] = [];
function mark(d: number, rel = 0): Ped {
  const m = spawnPed(w, civ, me.body.x + Math.cos(rel) * d, me.body.y + Math.sin(rel) * d, Math.PI);
  m.ai = null; m.hp = 5000;
  marks.push(m);
  return m;
}
function reset(): void {
  for (const m of marks.splice(0)) w.peds.delete(m.id);
  me.body.x = home.x; me.body.y = home.y; me.body.vx = me.body.vy = 0; me.body.angle = 0;
  me.aim = 0; me.swing = undefined; me.stagger = 0; me.down = 0; me.combo = undefined; me.fireCd = 0; me.trigger = false; me.triggerPrev = false;
  for (let i = 0; i < 3; i++) { pl.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick(); }
}
/** One swing aimed along +x: the trigger held `held` ticks, then played out. Returns the tick each
 *  mark first lost health (-1 never), counted from the press. */
function swing(held = 1, during?: (tick: number) => void): number[] {
  const hp0 = marks.map((m) => m.hp), first = marks.map(() => -1);
  for (let t = 0; t < 45; t++) {
    pl.queue.push([0, 0, 0, 0, 0, 0, t < held ? 1 : 0, -1]);
    during?.(t);
    room.tick();
    marks.forEach((m, i) => { if (first[i] < 0 && m.hp < hp0[i]) first[i] = t; });
    if (t > held && !me.swing) break;
  }
  return first;
}
const since = () => { const n = fx.length; return () => fx.slice(n); };

// The timing: nothing lands in the wind-up; it lands as the bat comes through.
const bat = WEAPONS[weaponIndex('bat')], batS = swingOf(bat), light = swingTimes(batS, false);
reset(); hold('bat');
let m = mark(1.2);
let ev = since();
let [at] = swing();
const tick = 1 / 30;
check(at * tick >= light.windUp - tick && at * tick <= light.windUp + light.active + tick, `a bat lands as it comes through, ${(at * tick).toFixed(2)} s in (wind-up ${light.windUp.toFixed(2)} s, through by ${(light.windUp + light.active).toFixed(2)} s)`);
const sw = ev().find((e) => e[0] === FX.Swing && e[1] === me.id);
check(!!sw && sw[2] === weaponIndex('bat') && sw[3] === 0 && Math.abs(sw[4] - light.windUp * 1000) < 2 && sw[7] !== undefined, 'the swing goes out with its weapon and timeline (light)');
let hit = ev().find((e) => e[0] === FX.Hit && e[1] === me.id && e[2] === m.id);
check(!!hit && hit[5] === REACT.stagger && hit[6] === 0, `a light bat staggers them (reaction ${hit?.[5]})`);
check(m.down === 0 && (m.stagger ?? 0) > 0, 'and they stay on their feet');
check(Math.abs(5000 - m.hp - bat.damage) < 0.01, `for the bat's damage (${(5000 - m.hp).toFixed(1)})`);

// Heavy: held through the wind-up, it's wound up longer, lands harder and floors them.
reset(); hold('bat');
m = mark(1.2);
ev = since();
const x0 = m.body.x;
[at] = swing(12);
const swings = ev().filter((e) => e[0] === FX.Swing && e[1] === me.id);
check(swings.length === 2 && swings[1][3] === 1, 'held, it grows into a heavy swing (sent again, heavy)');
check(at * tick > light.windUp + light.active, `a heavy one lands later (${(at * tick).toFixed(2)} s)`);
check(Math.abs(5000 - m.hp - bat.damage * HEAVY.damage) < 0.01, `harder (${(5000 - m.hp).toFixed(1)} of ${(bat.damage * HEAVY.damage).toFixed(1)})`);
hit = ev().find((e) => e[0] === FX.Hit && e[2] === m.id);
check(m.down > 0 && hit?.[5] === REACT.down && hit?.[6] === 1, 'and floors them');
check(m.body.x - x0 > 0.5, `shoved back ${(m.body.x - x0).toFixed(2)} m`);

// A tap is light, even with fists; fists hit one at a time, a bat carries through to the next.
reset(); hold('fists');
const a = mark(0.8, 0.15), b = mark(0.8, -0.15);
ev = since();
let got = swing(1);
check(got.filter((t) => t >= 0).length === 1, 'a punch lands on one of two side by side');
check(ev().filter((e) => e[0] === FX.Swing && e[1] === me.id).every((e) => e[3] === 0), 'a tap is a light swing');
reset(); hold('bat');
mark(1.1, 0.5); mark(1.1, -0.4);
got = swing(1);
check(got.every((t) => t >= 0), 'a bat carries through into both');
check(got[0] <= got[1], 'the one it reaches first first (it comes in from the left)');
void a; void b;

// Reach, behind you, and walls.
reset(); hold('bat');
mark(batS.reach + 0.45);
check(swing(1)[0] < 0, `out of reach (${(batS.reach + 0.45).toFixed(2)} m) it misses`);
reset(); hold('bat');
mark(batS.reach - 0.05);
check(swing(1)[0] >= 0, `at the end of its reach (${(batS.reach - 0.05).toFixed(2)} m) it lands`);
reset(); hold('bat');
mark(1.0, Math.PI);
check(swing(1)[0] < 0, 'someone behind you is not hit');
{
  // A spot with a wall between you and someone in reach.
  let found = false;
  outer: for (let x = open.x0; x < open.x1 + 400; x += 1.7) {
    for (let y = open.y0 - 40; y < open.y0 + 40; y += 1.3) {
      if (w.statics.raycast(x, y, x + 1.1, y, 1.1)) {
        reset(); hold('bat');
        me.body.x = x; me.body.y = y;
        mark(1.1);
        found = true;
        break outer;
      }
    }
  }
  check(found && swing(1)[0] < 0, 'not through a wall');
}

// Rocked while winding up: your swing never comes.
reset(); hold('bat');
mark(1.1);
got = swing(1, (t) => { if (t === 3) me.stagger = 0.12; });
check(got[0] < 0 && !me.swing, 'a blow landing in your wind-up stops your own');

// Slower on your feet while you swing.
reset(); hold('bat');
pl.queue.push([0, 0, 0, 0, 0, 0, 1, -1]); room.tick();
check(swingPace(me, w.time) < 1, `you move slower winding up (${swingPace(me, w.time)})`);

// The new blunt weapons: in the pack, with a model and a swing.
for (const id of ['pipe', 'crowbar', 'club', 'nightstick']) {
  const s = WEAPONS[weaponIndex(id)];
  check(!!s && s.kind === 'melee' && !!s.model?.length && swingOf(s).reach > 1, `${id}: a melee weapon with a model and a swing`);
}
check(WEAPONS.slice(0, weaponIndex('mounted_mg') + 1).every((s) => !['pipe', 'crowbar', 'club', 'nightstick'].includes(s.id)), 'appended (older weapon indices keep their meaning)');

console.log(failures ? `${failures} check(s) failed` : 'all melee-swing checks passed');
process.exit(failures ? 1 : 0);
