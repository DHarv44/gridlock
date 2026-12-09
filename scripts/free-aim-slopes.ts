// Headless checks of free aim over hills, in the western (shared/sim/aimRay.ts): a shot is a straight
// line, not one that rises and falls with the ground. Aimed up a slope at someone's chest it hits
// them, over their head it misses; the same downhill; a level shot up a hill goes into it where it
// rises to your eyes' height; and the client's aim (game/freeAim.ts) lands its shot where the
// crosshair says. `npx tsx scripts/free-aim-slopes.ts`
export {};
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-slope-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { installUniverse } = await import('../src/shared/packs');
const { loadUniverse } = await import('../src/universes');
installUniverse(await loadUniverse('redrock'));
const THREE = await import('three');
const { Room } = await import('../src/server/room');
const { PEDS, RULES, WEAPONS } = await import('../src/shared/packs');
const { giveWeapon, spawnPed } = await import('../src/server/game/factory');
const { tryFire } = await import('../src/server/game/combat/fire');
const { pedTop } = await import('../src/shared/sim/aimRay');
const { muzzleAt } = await import('../src/shared/sim/gunHold');
const { EK, FX, HIT, PF } = await import('../src/shared/protocol');
const { MAP_H, MAP_W } = await import('../src/shared/world/worldSpec');
const { FreeAim } = await import('../src/client/game/freeAim');
type Ped = import('../src/server/game/entities').Ped;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('HILL', RULES.citySeed);
room.stop();
const pl = room.join('Shooter', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, me = w.peds.get(pl.pid)!, s = w.statics;
pl.god = true;
check(!!s.terrain, 'the western has hills');
const g = (x: number, y: number) => s.groundAt(x, y);
// A long gun with no spread and no recoil (shared/sim/recoil.ts): every shot goes exactly where it's aimed.
const gun = WEAPONS.findIndex((x) => x.kind === 'hitscan' && !x.pellets && x.range >= 40);
Object.assign(WEAPONS[gun], { spread: 0, recoil: undefined });
me.wi = giveWeapon(me, gun, 900);
// The shot leaves the gun's muzzle, held up to fire (shared/sim/gunHold.ts: server combat/fire.ts):
// this far ahead of you and up.
const held = muzzleAt(WEAPONS[gun], false, 0, 0, 0, 0), reach = held.x;
// Nobody else about, nothing parked: only the two of us on the hill.
for (const id of [...w.peds.keys()]) if (id !== me.id) w.peds.delete(id);
w.vehicles.clear();
const arch = Math.max(0, PEDS.findIndex((p) => p.behaviour === 'civilian'));

// Open ground climbing at least 3 m over 15 m, clear of anything built.
let hill: { x: number; y: number; ux: number; uy: number } | null = null;
for (let y = 60; y < MAP_H - 60 && !hill; y += 23) {
  for (let x = 60; x < MAP_W - 60 && !hill; x += 23) {
    for (let k = 0; k < 8; k++) {
      const ux = Math.cos((k * Math.PI) / 4), uy = Math.sin((k * Math.PI) / 4);
      const rise = g(x + ux * 15, y + uy * 15) - g(x, y);
      if (rise < 3 || rise > 6 || g(x + ux * 30, y + uy * 30) - g(x, y) < rise) continue;
      if (s.raycast(x - ux * 2, y - uy * 2, x + ux * 32, y + uy * 32, 8)) continue;
      let built = false;
      for (let d = -2; d <= 32; d += 1) if (s.floorAt(x + ux * d, y + uy * d) > 0) built = true;
      if (built) continue;
      hill = { x, y, ux, uy };
      break;
    }
  }
}
check(!!hill, `found a bare slope ${hill ? `(${(g(hill.x + hill.ux * 15, hill.y + hill.uy * 15) - g(hill.x, hill.y)).toFixed(1)} m up over 15 m)` : ''}`);
if (!hill) { console.log(`${failures} failed`); process.exit(1); }
const h = hill;
const yawUp = Math.atan2(h.uy, h.ux);
const A = { x: h.x, y: h.y }, B = { x: h.x + h.ux * 15, y: h.y + h.uy * 15 };

let target: Ped | null = null;
const put = (at: { x: number; y: number }): Ped => {
  if (target) w.peds.delete(target.id);
  target = spawnPed(w, arch, at.x, at.y, 0, false);
  return target;
};
const standAt = (at: { x: number; y: number }) => { me.body.x = at.x; me.body.y = at.y; me.body.alt = 0; me.body.vx = 0; me.body.vy = 0; };
/** The muzzle's true height, standing where you are. */
const gunZ = () => g(me.body.x, me.body.y) + held.z;
/** Fires once along `yaw`, tipped `pitch`; the shot. */
function fire(yaw: number, pitch: number): number[] {
  me.aim = yaw; me.aimPitch = pitch; me.steady = false;
  me.fireCd = 0; me.reloadT = 0; me.trigger = true; me.triggerPrev = false;
  me.weapons[me.wi].clip = 5; // never out of rounds
  w.fx.length = 0;
  w.rebuildHashes();
  tryFire(w, me);
  me.trigger = false;
  return w.fx.find((e) => e[0] === FX.Shot) ?? [];
}
/** The pitch from the gun to the true height `z` over someone `d` m away. */
const pitchTo = (d: number, z: number) => Math.atan2(gunZ() - z, d - reach);
const top = pedTop(false);
// With a side-held gun, the barrel must converge on the target's center.
const footYaw = (yaw: number) => yaw - Math.asin(held.y / 15);

// 1. Uphill: their chest, a meter over their head, their feet.
standAt(A); put(B);
check(fire(yawUp, pitchTo(15, g(B.x, B.y) + 1.2))[6] === HIT.flesh, 'up the slope at their chest: a hit');
check(fire(yawUp, pitchTo(15, g(B.x, B.y) + top + 1))[6] !== HIT.flesh, 'up the slope a meter over their head: a miss');
check(fire(footYaw(yawUp), pitchTo(15, g(B.x, B.y) + 0.3))[6] === HIT.flesh, 'up the slope at their feet: a hit');
check(fire(footYaw(yawUp) + 0.045, pitchTo(15, g(B.x, B.y) + 0.3))[6] !== HIT.flesh, 'up the slope beside their feet: a miss');
// Where the old shot (heights over the ground under it) would have gone: aimed at their chest as if
// the hill weren't there, the straight line passes under the rise and into the hill.
check(fire(yawUp, pitchTo(15, g(A.x, A.y) + 1.2))[6] !== HIT.flesh, 'aimed level at chest height as if on the flat: into the hill, not them');

// 2. Downhill, the same.
standAt(B); put(A);
const yawDown = yawUp + Math.PI;
check(fire(yawDown, pitchTo(15, g(A.x, A.y) + 1.2))[6] === HIT.flesh, 'down the slope at their chest: a hit');
check(fire(yawDown, pitchTo(15, g(A.x, A.y) + top + 1))[6] !== HIT.flesh, 'down the slope a meter over their head: a miss');
check(fire(footYaw(yawDown), pitchTo(15, g(A.x, A.y) + 0.3))[6] === HIT.flesh, 'down the slope at their feet: a hit');

// 3. Level up the hill: into the ground where it rises to your eyes' height.
standAt(A); if (target) { w.peds.delete((target as Ped).id); target = null; }
const sh = fire(yawUp, 0);
check(sh[6] === HIT.wall && Math.abs(sh[8]) < 0.15 && Math.abs(g(sh[3], sh[4]) - gunZ()) < 0.25,
  `level up the hill: into it where it reaches the gun (${(Math.hypot(sh[3] - A.x, sh[4] - A.y)).toFixed(1)} m on, ${sh[8]} m over it)`);

// 4. The client's free aim on the slope, from your eyes and from behind you, at their head and their
// knees, up and down the hill: the shot lands where the crosshair is, and on them.
const ped = (id: number, x: number, y: number, flags: number) => ({ id, kind: EK.Ped, x, y, angle: 0, alt: 0, data: [id, EK.Ped, 0, x, y, 0, flags] });
const cam = new THREE.PerspectiveCamera(50, 4 / 3, 0.05, 1000);
for (const [way, from, to, yaw] of [['uphill', A, B, yawUp], ['downhill', B, A, yawDown]] as const) {
  standAt(from);
  const at = { x: from.x, y: from.y, alt: 0, pid: me.id, ox: 0, oy: 0, oh: 0, weapon: gun, steady: false, sight: false, cars: [] };
  const c = Math.cos(yaw), sn = Math.sin(yaw), base = g(from.x, from.y);
  for (const [view, eye] of [['first person', { x: from.x + c * 0.12, h: base + 1.65, y: from.y + sn * 0.12 }],
    ['chase view', { x: from.x - c * 3 + sn * 0.6, h: base + 1.9, y: from.y - sn * 3 - c * 0.6 }]] as const) {
    for (const [what, z] of [['head', top - 0.2], ['knees', 0.5]] as const) {
      // Someone fresh each time (the last shots may have killed them).
      const tgt = put(to);
      const store = { all: new Map<number, unknown>([[me.id, ped(me.id, from.x, from.y, PF.player)], [tgt.id, ped(tgt.id, to.x, to.y, 0)]]) };
      const aimer = new FreeAim(s, store as never);
      cam.position.set(eye.x, eye.h, eye.y);
      cam.lookAt(to.x, g(to.x, to.y) + z, to.y);
      cam.updateMatrixWorld();
      aimer.frame(cam, at);
      const a = aimer.aim!;
      const sh2 = fire(a.yaw, a.pitch);
      const off = Math.hypot(sh2[3] - a.x, sh2[4] - a.y, g(sh2[3], sh2[4]) + sh2[8] - a.h);
      check(sh2[6] === HIT.flesh && off < 0.05, `${way}, ${view}, the crosshair on their ${what}: hit, ${off.toFixed(3)} m from where it showed`);
    }
  }
}

if (failures) { console.log(`${failures} failed`); process.exit(1); }
console.log('all passed');
