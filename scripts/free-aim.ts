// Headless checks of free aim at eye level (shared/sim/aimRay.ts): a shot aimed up or down hits only
// what's at the height it passes (server combat/fire.ts), roofs and walls stop it where it meets
// them, every shot leaves the gun's muzzle (so a car between the gun and the target takes it), the
// top-down view's level shots are as they were, the input carries the pitch (room.ts,
// systems/players.ts), and the client's aim (game/freeAim.ts) lands its shot where the crosshair
// says. `npx tsx scripts/free-aim.ts`
export {};
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-aim-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const THREE = await import('three');
const { Room } = await import('../src/server/room');
const { PEDS, RULES, VEHICLES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { giveWeapon, spawnPed, spawnVehicle } = await import('../src/server/game/factory');
const { muzzleAt } = await import('../src/shared/sim/gunHold');
const { tryFire } = await import('../src/server/game/combat/fire');
const { AIM_PITCH, EYE } = await import('../src/shared/sim/aimRay');
const { BTN, EK, FX, HIT, PF } = await import('../src/shared/protocol');
const { FreeAim } = await import('../src/client/game/freeAim');
type Ped = import('../src/server/game/entities').Ped;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('AIM', RULES.citySeed);
room.stop();
const pl = room.join('Shooter', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, me = w.peds.get(pl.pid)!;
pl.god = true;
const rifle = weaponIndex('rifle');
// No spread and no recoil (shared/sim/recoil.ts): every shot goes exactly where it's aimed.
Object.assign(WEAPONS[rifle], { spread: 0, recoil: undefined });
me.wi = giveWeapon(me, rifle, 900);
// Out in the open (a long, wide street).
const open = w.city.segs.find((s) => s.axis === 'h' && s.lanes > 1 && s.x1 - s.x0 > 120 && s.x0 > 500)!;
const at = { x: (open.x0 + open.x1) / 2, y: (open.y0 + open.y1) / 2 };
const civ = PEDS.findIndex((p) => p.behaviour === 'civilian');
// The shot leaves the rifle's muzzle, held up to fire (shared/sim/gunHold.ts: server combat/fire.ts).
const gun = (yaw = 0) => muzzleAt(WEAPONS[rifle], false, me.body.x, me.body.y, me.body.alt, yaw);
const muzzleX = () => gun().x, GUN_H = gun().z;

/** Fires once east-ish along `aim`, tipped `pitch` (undefined: level, the top-down view); the shot. */
function fire(aim: number, pitch: number | undefined): number[] {
  me.aim = aim; me.aimPitch = pitch; me.steady = false;
  me.fireCd = 0; me.reloadT = 0; me.trigger = true; me.triggerPrev = false;
  w.fx.length = 0;
  w.rebuildHashes();
  tryFire(w, me);
  me.trigger = false;
  return w.fx.find((e) => e[0] === FX.Shot) ?? [];
}
/** The pitch from your eyes to a point `dx` m east of you, `z` m up. */
const pitchTo = (dx: number, z: number) => Math.atan2(me.body.alt + GUN_H - z, me.body.x + dx - muzzleX());
let target: Ped | null = null;
const put = (dx: number, down = 0): Ped => {
  if (target) w.peds.delete(target.id);
  target = spawnPed(w, civ, at.x + dx, at.y, Math.PI, false);
  target.down = down;
  return target;
};
const stand = () => { me.body.x = at.x; me.body.y = at.y; me.body.alt = 0; me.dead = false; };

// 1. Aimed at someone's chest, up at a point over their head, at their feet.
stand();
put(12);
check(fire(0, pitchTo(12, 1.3))[6] === HIT.flesh, 'aimed at the chest 12 m off: a hit');
let s = fire(0, pitchTo(12, 3.2));
check(s[6] !== HIT.flesh, `aimed a meter over their head: a miss (${s[6]})`);
check(Math.abs(s[8] - (GUN_H + (3.2 - GUN_H) * ((s[3] - muzzleX()) / (12 + at.x - muzzleX())))) < 0.1, `the shot's end height follows the climb (${s[8]} m)`);
check(Math.abs(s[1] - muzzleX()) < 0.01 && Math.abs(s[9] - GUN_H) < 0.01 && GUN_H > 1.2 && GUN_H < EYE.h,
  `it leaves the gun's muzzle, ${(muzzleX() - me.body.x).toFixed(2)} m out and ${GUN_H.toFixed(2)} m up, under the eyes`);
check(fire(0, pitchTo(12, 0.3))[6] === HIT.flesh, 'aimed at their shins: a hit');
check(fire(0, pitchTo(12, 1.3) + 0.3)[6] !== HIT.flesh, 'aimed into the ground in front of them: no hit');

// 2. Someone lying down: a level shot at chest height goes over them; aimed down at them, it hits.
put(6, 5);
check(fire(0, pitchTo(6, 1.3))[6] !== HIT.flesh, 'lying down, a shot at standing chest height passes over');
check(fire(0, pitchTo(6, 0.3))[6] === HIT.flesh, 'aimed down at them lying there: a hit');

// 3. Top-down selects center mass, then uses the same height-aware physical trace.
put(12);
s = fire(0, undefined);
check(s[6] === HIT.flesh && s[8] > 0.76 && s[8] < 1.6 && Math.abs(s[9] - GUN_H) < 0.01, 'top-down: body-height impact from the physical muzzle');

// 3b. A car between your gun and them, its roof under your eyes but over the gun: aimed from the
// gun at their chest past it, the car takes the shot (from your eyes it would have gone over).
{
  const tall = VEHICLES.findIndex((v) => v.movement === 'wheels' && !v.trailer && !v.openTop && v.height > GUN_H + 0.02 && v.height < EYE.h - 0.1);
  check(tall >= 0, 'a car taller than the gun and lower than the eyes');
  if (tall >= 0) {
    const car = spawnVehicle(w, tall, at.x + 1.2 + VEHICLES[tall].width / 2, at.y, Math.PI / 2);
    w.rebuildHashes();
    const eyeLine = EYE.h + (1.3 - EYE.h) * (1.2 / 12);
    s = fire(0, pitchTo(12, 1.3));
    check(s[6] !== HIT.flesh && s[3] < car.body.x && eyeLine > VEHICLES[tall].height, `the car takes it (${s[6]}, ${(s[3] - at.x).toFixed(2)} m out; the eyes' line was over its roof)`);
    w.vehicles.delete(car.id);
    w.rebuildHashes();
  }
}

// 4. Walls and roofs: up the side of a building it stops at the wall; over its roof it doesn't. Up
// on a roof, aimed down, the roof stops it.
if (target) { w.peds.delete((target as Ped).id); target = null; }
// A plain block standing 8 m off clear ground to its south (y runs south: aimed north, up its face),
// its wall solid there all the way up (not a doorway: the gap over a door is open).
let wall: { x: number; y: number; d: number; h: number } | null = null;
for (const b of w.city.buildings) {
  if (b.obb || b.kind !== 'block' || b.h < 8) continue;
  const x = (b.rect.x0 + b.rect.x1) / 2, y = b.rect.y1 + 8;
  const hit = w.statics.raycast(x, y, x, y - 12, 1.2), high = w.statics.raycast(x, y, x, y - 12, b.h - 2);
  if (!hit || !high || Math.abs(hit.t * 12 - 8) > 0.2 || Math.abs(high.t - hit.t) * 12 > 0.2 || w.statics.floorAt(x, y) > 0 || w.statics.floorAt(x, b.rect.y1 - 3, 1) !== b.h) continue;
  wall = { x, y, d: hit.t * 12, h: b.h };
  break;
}
check(!!wall, 'found a block standing alone');
if (wall) {
  me.body.x = wall.x; me.body.y = wall.y; me.body.alt = 0;
  const yaw = -Math.PI / 2, run = gun(yaw).y - (wall.y - wall.d);
  s = fire(yaw, Math.atan2(GUN_H - (wall.h - 2), run));
  check(s[6] === HIT.wall && Math.abs(s[8] - (wall.h - 2)) < 0.3, `up its face to 2 m under the roof: stopped there (${s[8]} m of ${wall.h})`);
  s = fire(yaw, Math.atan2(GUN_H - (wall.h + 3), run));
  check(wall.y - s[4] > wall.d + 1, 'aimed over its roof: on past the wall');
  // On the roof, 3 m in from that wall, aimed steeply down: the roof.
  me.body.y = wall.y - wall.d - 3; me.body.alt = wall.h;
  s = fire(yaw, 1.2);
  check(s[6] === HIT.wall && Math.abs(s[8] - wall.h) < 0.3, `on the roof aimed down: the roof stops it (${s[8]} m)`);
}

// 5. The input carries the pitch at eye level only, never steeper than AIM_PITCH.
stand();
me.wi = me.weapons.findIndex((h) => h.w === rifle);
pl.queue.push([1, 0, 0, 0, 0, 0, BTN.eye, -1, 0.4]); room.tick();
check(me.aimPitch === 0.4, 'at eye level the pitch comes through');
room.onMessage(pl, { t: 'in', i: [[2, 0, 0, 0, 0, 0, BTN.eye, -1, 3]] }); room.tick();
check(me.aimPitch === AIM_PITCH, `too steep: held at the steepest (${me.aimPitch})`);
pl.queue.push([3, 0, 0, 0, 0, 0, 0, -1, 0.4]); room.tick();
check(me.aimPitch === undefined, 'not at eye level: level shots');

// 6. The client's free aim: looking at someone from your eyes (first person) and from behind your
// shoulder (the chase view), the shot lands where the crosshair is, and on them.
stand();
const tgt = put(15);
tgt.body.y = at.y + 2;
const ped = (id: number, x: number, y: number, flags: number) => ({ id, kind: EK.Ped, x, y, angle: 0, alt: 0, data: [id, EK.Ped, 0, x, y, 0, flags] });
const store = { all: new Map<number, unknown>([[me.id, ped(me.id, me.body.x, me.body.y, PF.player)], [tgt.id, ped(tgt.id, tgt.body.x, tgt.body.y, 0)]]) };
const aimer = new FreeAim(w.statics, store as never);
const cam = new THREE.PerspectiveCamera(50, 4 / 3, 0.05, 1000);
const from = { x: me.body.x, y: me.body.y, alt: 0, pid: me.id, ox: 0, oy: 0, oh: 0, weapon: rifle, steady: false, sight: false, cars: [] };
for (const [view, eye] of [['first person', { x: me.body.x + 0.12, h: 1.65, y: me.body.y }], ['chase view', { x: me.body.x - 3, h: 1.9, y: me.body.y + 0.6 }]] as const) {
  for (const [what, z] of [['head', 1.75], ['knees', 0.5]] as const) {
    // Independent geometry checks: headshot damage must not kill the fixture between views.
    tgt.hp = 10000; tgt.dead = false; tgt.armor = 0;
    cam.position.set(eye.x, eye.h, eye.y);
    cam.lookAt(tgt.body.x, z, tgt.body.y);
    cam.updateMatrixWorld();
    aimer.frame(cam, from);
    const a = aimer.aim!;
    s = fire(a.yaw, a.pitch);
    const off = Math.hypot(s[3] - a.x, s[4] - a.y, s[8] - a.h);
    check(s[6] === HIT.flesh && off < 0.05, `${view}, the crosshair on their ${what}: hit, ${off.toFixed(3)} m from where it showed`);
  }
}

if (failures) { console.log(`${failures} failed`); process.exit(1); }
console.log('all passed');
