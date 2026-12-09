// Headless checks of fist fights (server combat/fire.ts melee): a punch lands for real damage, shoves
// the one it hits back (they reel, unable to act, while they slide), three in a row floors them, and
// every blow that lands sends a hit event (its thud, the camera jolt, the swing's arm).
// `npx tsx scripts/melee.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/melee';
const { Room } = await import('../src/server/room');
const { PEDS, RULES, UNARMED, WEAPONS } = await import('../src/shared/packs');
const { FX } = await import('../src/shared/protocol');
const { spawnPed } = await import('../src/server/game/factory');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('MELE', RULES.citySeed);
room.stop();
const pl = room.join('Boxer', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
me.wi = me.weapons.findIndex((h) => h.w === UNARMED);
const fists = WEAPONS[UNARMED];
const civ = PEDS.findIndex((p) => p.behaviour === 'civilian');
// Out in the open (the middle of a wide street), not against whatever's by the spawn point.
const open = w.city.segs.find((s) => s.axis === 'h' && s.lanes > 1 && s.x1 - s.x0 > 80 && s.x0 > 500)!;
me.body.x = (open.x0 + open.x1) / 2; me.body.y = open.y0;
let mark = spawnPed(w, civ, me.body.x + 1.1, me.body.y, Math.PI);
mark.ai = null; // stands there and takes it
const hp0 = mark.hp;
// Every event as it's emitted (the room clears its list each snapshot, every other tick).
const fx: number[][] = [];
const emit = w.emit.bind(w);
w.emit = (...e: number[]) => { fx.push(e); emit(...e); };
/** One punch: the trigger tapped facing the mark, the swing played out (wound up, through, recovered:
 *  combat/melee.ts), then `after` ticks more. */
const punch = (after = 6) => {
  me.aim = Math.atan2(mark.body.y - me.body.y, mark.body.x - me.body.x);
  me.trigger = true; me.fireCd = 0;
  const x0 = mark.body.x, hits = fx.length;
  // The trigger goes in with the player's input; tryFire runs in the player tick.
  pl.queue.push([0, 0, 0, 0, 0, me.aim, 1, -1]);
  room.tick();
  me.trigger = false;
  let staggered = false;
  for (let i = 0; i < 30 && me.swing; i++) {
    pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick();
    if (!staggered && fx.slice(hits).some((e) => e[0] === FX.Hit)) staggered = (mark.stagger ?? 0) > 0;
  }
  for (let i = 0; i < after; i++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); }
  return { moved: Math.hypot(mark.body.x - x0, 0), staggered };
};

const r1 = punch();
check(hp0 - mark.hp >= fists.damage - 0.01, `a punch lands for ${hp0 - mark.hp} (fists: ${fists.damage})`);
check(r1.staggered && r1.moved > 0.1, `it rocks them back ${r1.moved.toFixed(2)} m and they flinch (a heavy one more: scripts/melee-swing.ts)`);
check(fx.some((e) => e[0] === FX.Hit && e[1] === me.id && e[2] === mark.id), 'a hit event goes out (thud, jolt)');
check(fx.some((e) => e[0] === FX.Swing && e[1] === me.id), 'and the swing (the arm throws it)');
// Civilians can fall early on a lucky hit. A sparring player takes the full three-hit fist combo.
mark.body.y += 15;
const partner = room.join('Sparring partner', { send: () => {}, close: () => {} });
if (typeof partner === 'string') throw new Error(partner);
room.stop();
mark = w.peds.get(partner.pid)!;
const close = () => { mark.body.x = me.body.x + 1.1; mark.body.y = me.body.y; mark.body.vx = 0; mark.body.vy = 0; };
close(); punch(2);
close(); punch(2); check(mark.down === 0, 'two in a row: still up');
close(); punch(1); check(mark.down > 0, 'the third in a row floors them');
// The snapshot the one hit is sent carries the blow (id-keyed events aren't picked by position).
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
/** Is the last such blow on `pid` kept in the snapshot the one hit is sent? */
const sent = (pid: number, kind: number) => {
  const blow = [...fx].reverse().find((e) => e[0] === kind && e[1] === me.id && e[2] === pid);
  if (!blow) return false;
  const was = w.fx;
  w.fx = [blow];
  const s = buildSnapshot(w, partner) as { fx: number[][] };
  w.fx = was;
  return s.fx.includes(blow);
};
check(sent(mark.id, FX.Hit), 'the blow reaches the one hit (and everyone round them)');
// Down: the next blow is a kick, not a punch, and keeps them down.
{
  const hpDown = mark.hp, swings = fx.length;
  close(); mark.down = 0.3;
  punch(1);
  const blows = fx.slice(swings);
  check(blows.some((e) => e[0] === FX.Stomp && e[1] === me.id && e[2] === mark.id) && !blows.some((e) => e[0] === FX.Swing && e[1] === me.id),
    'someone down gets stomped, not punched');
  check(Math.abs(hpDown - mark.hp - (fists.stomp ?? 0)) < 0.01 || mark.dead, `the stomp does ${hpDown - mark.hp} (fists: ${fists.stomp})`);
  check(mark.down > 0.3, `and they stay down (${mark.down.toFixed(2)} s more)`);
  check(sent(mark.id, FX.Stomp), 'the stomp reaches them too');
}
room.leave(partner);
const hits = Math.ceil(PEDS[civ].hp / fists.damage);
check(hits <= 7, `a civilian goes down for good in ${hits} punches (was 12)`);

// From a car the server refuses a shot behind you (even if a client sends one), and takes one out
// of the side window.
{
  const { seatPed, spawnVehicle } = await import('../src/server/game/factory');
  const { vehicleIndex, weaponIndex } = await import('../src/shared/packs');
  const car = spawnVehicle(w, vehicleIndex('sedan'), me.body.x + 20, me.body.y, 0);
  seatPed(w, me, car, 0);
  me.wi = me.weapons.findIndex((h) => h.w === weaponIndex('pistol'));
  // Finish drawing the sidearm before measuring the seat's firing arc, not its equip lock.
  const { equipWeapon } = await import('../src/server/game/combat/weaponActions');
  const { tickWeapon } = await import('../src/server/game/combat/fire');
  equipWeapon(me, me.wi); tickWeapon(me, me.weaponAction!.duration);
  const shoot = (aim: number) => {
    const pistol = me.weapons[me.wi];
    const before = pistol.ammo + pistol.clip;
    me.fireCd = 0;
    pl.queue.push([0, 0, 0, 0, 0, aim, 1, -1]); room.tick();
    pl.queue.push([0, 0, 0, 0, 0, aim, 0, -1]); room.tick();
    return pistol.ammo + pistol.clip < before;
  };
  check(!shoot(car.body.angle + Math.PI), 'from a car, a shot behind you is refused');
  check(shoot(car.body.angle + Math.PI / 2), 'and one out of the side window goes off');
}

console.log(failures ? `${failures} check(s) failed` : 'all melee checks passed');
process.exit(failures ? 1 : 0);
