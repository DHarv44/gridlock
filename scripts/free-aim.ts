// Headless checks of free aim at eye level (shared/sim/aimRay.ts): a shot aimed up or down hits only
// what's at the height it passes (server combat/fire.ts), roofs and walls stop it where it meets
// them, the top-down view's level shots are as they were, the input carries the pitch (room.ts,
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
const { PEDS, RULES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { giveWeapon, spawnPed } = await import('../src/server/game/factory');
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
// Aimed at eye level the shot leaves your eyes (shared/sim/aimRay.ts EYE: server combat/fire.ts).
const muzzleX = () => me.body.x + EYE.fwd, EYE_H = EYE.h;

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
const pitchTo = (dx: number, z: number) => Math.atan2(me.body.alt + EYE_H - z, me.body.x + dx - muzzleX());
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
check(Math.abs(s[8] - (EYE_H + (3.2 - EYE_H) * ((s[3] - muzzleX()) / (12 + at.x - muzzleX())))) < 0.1, `the shot's end height follows the climb (${s[8]} m)`);
check(fire(0, pitchTo(12, 0.3))[6] === HIT.flesh, 'aimed at their shins: a hit');
check(fire(0, pitchTo(12, 1.3) + 0.3)[6] !== HIT.flesh, 'aimed into the ground in front of them: no hit');

// 2. Someone lying down: a level shot at chest height goes over them; aimed down at them, it hits.
put(6, 5);
check(fire(0, pitchTo(6, 1.3))[6] !== HIT.flesh, 'lying down, a shot at standing chest height passes over');
check(fire(0, pitchTo(6, 0.3))[6] === HIT.flesh, 'aimed down at them lying there: a hit');

// 3. The top-down view's level shot is as it was: everyone in its line, whatever their height.
put(12);
s = fire(0, undefined);
check(s[6] === HIT.flesh && s.length === 8, 'top-down, level: a hit, no end height sent');

// 4. Walls and roofs: up the side of a building it stops at the wall; over its roof it doesn't. Up
// on a roof, aimed down, the roof stops it.
if (target) { w.peds.delete((target as Ped).id); target = null; }
// A plain block standing 8 m off clear ground to its south (y runs south: aimed north, up its face).
let wall: { x: number; y: number; d: number; h: number } | null = null;
for (const b of w.city.buildings) {
  if (b.obb || b.kind !== 'block' || b.h < 8) continue;
  const x = (b.rect.x0 + b.rect.x1) / 2, y = b.rect.y1 + 8;
  const hit = w.statics.raycast(x, y, x, y - 12, 1.2);
  if (!hit || Math.abs(hit.t * 12 - 8) > 0.2 || w.statics.floorAt(x, y) > 0 || w.statics.floorAt(x, b.rect.y1 - 3, 1) !== b.h) continue;
  wall = { x, y, d: hit.t * 12, h: b.h };
  break;
}
check(!!wall, 'found a block standing alone');
if (wall) {
  me.body.x = wall.x; me.body.y = wall.y; me.body.alt = 0;
  const yaw = -Math.PI / 2, run = wall.d - EYE.fwd;
  s = fire(yaw, Math.atan2(EYE_H - (wall.h - 2), run));
  check(s[6] === HIT.wall && Math.abs(s[8] - (wall.h - 2)) < 0.3, `up its face to 2 m under the roof: stopped there (${s[8]} m of ${wall.h})`);
  s = fire(yaw, Math.atan2(EYE_H - (wall.h + 3), run));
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
const from = { x: me.body.x, y: me.body.y, alt: 0, pid: me.id, ox: 0, oy: 0, oh: 0, weapon: rifle, steady: false, cars: [] };
for (const [view, eye] of [['first person', { x: me.body.x + 0.12, h: 1.65, y: me.body.y }], ['chase view', { x: me.body.x - 3, h: 1.9, y: me.body.y + 0.6 }]] as const) {
  for (const [what, z] of [['head', 1.75], ['knees', 0.5]] as const) {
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
