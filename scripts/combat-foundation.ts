// Server/client combat integration in a controlled test lane, using the actual firing and input paths.
export {};
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-combat-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const THREE = await import('three');
const { Room } = await import('../src/server/room');
const { RULES, PEDS, VEHICLES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { spawnPed, spawnVehicle, giveWeapon, seatPed, unseatPed } = await import('../src/server/game/factory');
const { tryFire } = await import('../src/server/game/combat/fire');
const { flame } = await import('../src/server/game/combat/ranged');
const { processPlayers } = await import('../src/server/game/systems/players');
const { buildSnapshot, pedFlags } = await import('../src/server/game/systems/snapshot');
const { FreeAim } = await import('../src/client/game/freeAim');
const { Predictor } = await import('../src/client/game/predict');
const { muzzleAt } = await import('../src/shared/sim/gunHold');
const { CROUCH_DROP } = await import('../src/shared/sim/combatStance');
const { REGION } = await import('../src/shared/sim/hitRegions');
const { BTN, EK, FX, HIT, PF } = await import('../src/shared/protocol');
type Ped = import('../src/server/game/entities').Ped;
type Input = import('../src/shared/protocol').InputMsg;
let checks = 0;
const check = (name: string, test: () => void) => { test(); checks++; console.log(`PASS ${name}`); };
const room = new Room('COMB', RULES.citySeed);
room.stop();
const joined = room.join('Combat tester', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
room.stop();
const pl = joined, w = room.world, me = w.peds.get(pl.pid)!;
pl.god = true;
for (const ped of [...w.peds.values()]) if (ped !== me) w.peds.delete(ped.id);
w.vehicles.clear();
const street = w.city.segs.find(s => s.axis === 'h' && s.lanes > 1 && s.x1 - s.x0 > 120 && s.x0 > 500)!;
const x = (street.x0 + street.x1) / 2, y = (street.y0 + street.y1) / 2;
Object.assign(me.body, { x, y, alt: 0, vx: 0, vy: 0 });
const rifle = weaponIndex('rifle');
Object.assign(WEAPONS[rifle], { damage: 10, spread: 0, recoil: undefined, ballistics: undefined });
me.wi = giveWeapon(me, rifle, 9999);
const gun = () => {
  const m = muzzleAt(WEAPONS[rifle], false, me.body.x, me.body.y, me.body.alt, me.aim);
  m.z -= me.crouched ? CROUCH_DROP : 0;
  return m;
};
me.aim = 0;
const mark = spawnPed(w, PEDS.findIndex(p => p.behaviour === 'civilian'), x + 15, gun().y, 0, false);
mark.ai = null;
const healthy = () => { mark.hp = 1000; mark.armor = 0; mark.dead = false; mark.down = 0; mark.burning = 0; mark.crouched = false; mark.player = null; };
// Isolate line-of-fire behavior from generated street furniture, using a deterministic vertical wall.
// Collision/movement are still the real world; only these ray queries use the controlled lane.
let wall: number | null = null, wallHeight = 4;
w.statics.groundAt = () => 0;
w.statics.floorAt = () => 0;
w.statics.raycast = ((x0: number, _y0: number, x1: number, _y1: number, z = 1.2) => {
  if (wall === null || z > wallHeight || x1 <= x0 || x0 > wall || x1 < wall) return null;
  return { t: (wall - x0) / (x1 - x0), nx: -1, ny: 0 };
}) as typeof w.statics.raycast;
function shoot(z?: number, yaw = 0, pitch?: number): number[] {
  me.aim = yaw;
  me.steady = false; me.aimHeld = false; me.recoil = undefined;
  me.aimPitch = pitch ?? (z === undefined ? undefined : Math.atan2(gun().z - z, mark.body.x - gun().x));
  me.fireCd = 0; me.reloadT = 0; me.trigger = true; me.triggerPrev = false;
  me.weapons[me.wi].clip = 999;
  w.fx.length = 0; w.rebuildHashes(); tryFire(w, me); me.trigger = false;
  const event = w.fx.find(e => e[0] === FX.Shot);
  assert.ok(event, 'an authoritative shot was emitted');
  return event;
}
check('server applies head/body/leg damage and reports the actual victim', () => {
  for (const [height, region, damage] of [[1.8, REGION.head, 20], [1.2, REGION.body, 10], [0.35, REGION.extremity, 6.5]]) {
    healthy(); const shot = shoot(height);
    assert.equal(shot[6], HIT.flesh); assert.equal(shot[10], mark.id);
    assert.equal(shot[11], region); assert.equal(shot[12], damage);
    assert.equal(1000 - mark.hp, damage);
  }
});
check('top-down shots select center mass without inventing a headshot', () => {
  healthy(); const shot = shoot();
  assert.equal(shot[11], REGION.body); assert.equal(shot[12], 10);
  assert.ok(shot[8] > 0.76 && shot[8] < 1.60, `body-height impact: ${shot[8]}`);
});
check('head multiplier goes through existing armor, not around it', () => {
  healthy(); mark.armor = 50;
  const shot = shoot(1.8);
  assert.equal(mark.hp, 1000); assert.equal(mark.armor, 30); assert.equal(shot[12], 20);
});
check('protected teammates and god-mode targets produce zero confirmed damage', () => {
  healthy(); mark.player = { god: false } as NonNullable<Ped['player']>;
  const previous = w.settings.friendlyFire; w.settings.friendlyFire = false;
  assert.equal(shoot(1.8)[12], 0); assert.equal(mark.hp, 1000);
  w.settings.friendlyFire = true; mark.player.god = true;
  assert.equal(shoot(1.8)[12], 0); assert.equal(mark.hp, 1000);
  w.settings.friendlyFire = previous; healthy();
});
check('crouch moves the target head, and lowers the shooter muzzle exactly once', () => {
  healthy(); mark.crouched = true;
  assert.notEqual(shoot(1.8)[6], HIT.flesh);
  assert.equal(shoot(1.8 - CROUCH_DROP)[11], REGION.head);
  healthy(); me.crouched = true;
  const shot = shoot(1.2);
  assert.equal(shot[6], HIT.flesh);
  assert.ok(Math.abs(shot[9] - gun().z) < 0.01);
  me.crouched = false;
});
check('a wall blocks damage, even with the physical barrel past the wall', () => {
  healthy(); wall = x + 5;
  assert.equal(shoot(1.8)[6], HIT.wall); assert.equal(mark.hp, 1000);
  wall = x + 0.4;
  const shot = shoot(1.2);
  assert.equal(shot[6], HIT.wall); assert.ok(shot[1] < wall); assert.equal(mark.hp, 1000);
  wall = null;
});
check('vehicle bodywork blocks free-aim bullets', () => {
  healthy();
  const type = VEHICLES.findIndex(v => v.height > 2 && v.movement === 'wheels' && !v.trailer);
  const car = spawnVehicle(w, type, x + 6, gun().y, 0);
  assert.notEqual(shoot(1.8)[6], HIT.flesh); assert.equal(mark.hp, 1000);
  w.vehicles.delete(car.id); w.rebuildHashes();
});
check('first-person and chase previews agree with authoritative standing/crouched hits', () => {
  const cam = new THREE.PerspectiveCamera(50, 4 / 3, 0.05, 1000);
  for (const crouched of [false, true]) for (const targetCrouch of [false, true]) for (const chase of [false, true]) {
    healthy(); me.crouched = crouched; mark.crouched = targetCrouch;
    const row = { id: mark.id, kind: EK.Ped, x: mark.body.x, y: mark.body.y, angle: mark.body.angle, alt: 0,
      data: [mark.id, EK.Ped, mark.arch, mark.body.x, mark.body.y, 0, targetCrouch ? PF.crouch : 0] };
    const aimer = new FreeAim(w.statics, { all: new Map([[mark.id, row]]) } as never);
    cam.position.set(x + (chase ? -3.2 : 0.12), (chase ? 1.75 : 1.65) - (crouched ? CROUCH_DROP : 0), y + (chase ? 0.6 : 0));
    cam.lookAt(mark.body.x, 1.8 - (targetCrouch ? CROUCH_DROP : 0), mark.body.y); cam.updateMatrixWorld();
    aimer.frame(cam, { x, y, alt: 0, pid: me.id, ox: 0, oy: 0, oh: 0, weapon: rifle, steady: false, sight: false, cars: [], crouched });
    const aim = aimer.aim!;
    const shot = shoot(undefined, aim.yaw, aim.pitch);
    assert.equal(shot[11], REGION.head);
    assert.ok(Math.hypot(shot[3] - aim.x, shot[4] - aim.y, shot[8] - aim.h) < 0.05);
  }
  me.crouched = false; healthy();
});
check('flame cannot damage or ignite through walls or vehicles', () => {
  healthy(); mark.body.x = x + 8; me.aim = 0;
  const wi = weaponIndex('flamethrower'), spec = WEAPONS[wi];
  const fire = () => { w.rebuildHashes(); flame(w, me, x + 0.2, y, 1.2, 0, spec, wi); };
  wall = x + 4; fire(); assert.equal(mark.hp, 1000); assert.equal(mark.burning, 0);
  wall = null;
  const type = VEHICLES.findIndex(v => v.height > 2 && v.movement === 'wheels' && !v.trailer);
  const car = spawnVehicle(w, type, x + 4, y, Math.PI / 2);
  fire(); assert.equal(mark.hp, 1000); assert.equal(mark.burning, 0);
  w.vehicles.delete(car.id); fire(); assert.ok(mark.hp < 1000); assert.ok(mark.burning > 0);
  healthy(); mark.player = { god: true } as NonNullable<Ped['player']>;
  fire(); assert.equal(mark.hp, 1000); assert.equal(mark.burning, 0);
  healthy(); mark.body.x = x + 15;
});
check('server input, snapshot and prediction agree on crouch pace and release', () => {
  const predictor = new Predictor(w.statics, w.map);
  const snapshot = () => { const s = buildSnapshot(w, pl); assert.equal(s.t, 's'); if (s.t !== 's') throw new Error('snapshot'); return s; };
  predictor.reconcile(snapshot().you, -1);
  let sequence = 1;
  for (const buttons of [BTN.crouch | BTN.sprint, BTN.crouch, 0]) {
    const input: Input = [sequence++, 1, 0, 0, 0, 0, buttons, -1];
    predictor.apply(input); pl.queue.push(input); processPlayers(w, 1 / 30);
    assert.equal(predictor.crouched, me.crouched);
    assert.ok(Math.abs(predictor.body.x - me.body.x) < 1e-7);
    assert.equal(!!(pedFlags(me) & PF.crouch), !!me.crouched);
    const snap = snapshot();
    assert.equal(!!snap.you.crouch, !!me.crouched);
    predictor.reconcile(snap.you, input[0]);
    assert.equal(predictor.crouched, !!snap.you.crouch);
  }
});
check('vehicle entry cancels crouch and cannot spoof a crouched occupant', () => {
  const type = VEHICLES.findIndex(v => v.seats > 1 && v.movement === 'wheels' && !v.trailer);
  const car = spawnVehicle(w, type, x + 25, y, 0);
  seatPed(w, me, car, 0);
  pl.queue.push([100, 0, 0, 0, 0, 0, BTN.crouch, -1]); processPlayers(w, 1 / 30);
  assert.equal(me.crouched, false); assert.equal(pedFlags(me) & PF.crouch, 0);
  unseatPed(w, me); w.vehicles.delete(car.id);
});
console.log(`${checks} combat integration groups passed`);
