// Real Room, physical placed cover, server firing, client preview and input prediction.
export {};
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-parity-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, PEDS, VEHICLES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { spawnPed, spawnVehicle, giveWeapon, seatPed, unseatPed } = await import('../src/server/game/factory');
const { tryFire } = await import('../src/server/game/combat/fire');
const { poseOf, updateLean } = await import('../src/server/game/combat/lean');
const { processPlayers } = await import('../src/server/game/systems/players');
const { buildSnapshot, pedFlags } = await import('../src/server/game/systems/snapshot');
const { FreeAim } = await import('../src/client/game/freeAim');
const { Predictor } = await import('../src/client/game/predict');
const { packPose, rowPose, PED_ALT, PED_WORN } = await import('../src/shared/sim/combatPose');
const { pedTop, wallHit } = await import('../src/shared/sim/aimRay');
const { REGION } = await import('../src/shared/sim/hitRegions');
const { BTN, EK, FX, HIT } = await import('../src/shared/protocol');
type Box = import('../src/shared/world/shapes').Box2;
type Input = import('../src/shared/protocol').InputMsg;
let checks = 0;
function check(name: string, fn: () => void): void { fn(); console.log(`PASS ${name}`); checks++; }
const room = new Room('POSE', RULES.citySeed); room.stop();
const joined = room.join('Parity tester', { send: () => {}, close: () => {} }); room.stop();
if (typeof joined === 'string') throw new Error(joined);
const pl = joined, w = room.world, me = w.peds.get(pl.pid)!;
pl.god = true;
for (const p of [...w.peds.values()]) if (p !== me) w.peds.delete(p.id);
w.vehicles.clear();
const street = w.city.segs.find(s => s.axis === 'h' && s.lanes >= 2 && s.x1 - s.x0 > 150 && s.x0 > 500
  && !w.statics.raycast(s.x0 + 25, (s.y0 + s.y1) / 2, s.x0 + 65, (s.y0 + s.y1) / 2))!;
assert.ok(street, 'open physical street lane');
const x = street.x0 + 30, y = (street.y0 + street.y1) / 2;
const rifle = weaponIndex('rifle');
Object.assign(WEAPONS[rifle], { damage: 10, spread: 0, recoil: undefined });
me.wi = giveWeapon(me, rifle, 9999);
const mark = spawnPed(w, PEDS.findIndex(p => p.behaviour === 'civilian' && !p.child && !p.rover), x + 15, y, 0, false);
mark.ai = null;
const cover = (boxes: Box[] = []) => w.statics.placed.set(boxes, 'parity');
function reset(): void {
  cover(); w.vehicles.clear();
  Object.assign(me.body, { x, y, angle: 0, alt: 0, vx: 0, vy: 0 });
  Object.assign(me, { aim: 0, crouched: false, crouchAmount: 0, coverSide: 0, coverHug: 0, vehicle: 0, down: 0, aimRegion: REGION.body });
  Object.assign(mark.body, { x: x + 15, y, angle: 0, alt: 0 });
  Object.assign(mark, { hp: 10000, armor: 0, dead: false, down: 0, burning: 0, crouched: false, crouchAmount: 0, coverSide: 0, coverHug: 0 });
  me.player = pl;
  w.rebuildHashes();
}
function shoot(pitch?: number): number[] {
  mark.hp = 10000; mark.armor = 0;
  Object.assign(me, { aimPitch: pitch, aimHeld: false, steady: false, recoil: undefined, fireCd: 0, reloadT: 0, trigger: true, triggerPrev: false });
  me.weapons[me.wi].clip = 999;
  w.fx.length = 0; w.rebuildHashes(); tryFire(w, me); me.trigger = false;
  const e = w.fx.find(e => e[0] === FX.Shot); assert.ok(e, 'shot emitted'); return e;
}
function preview(region = REGION.body as number) {
  const data = [mark.id, EK.Ped, mark.arch, mark.body.x, mark.body.y, mark.body.angle, pedFlags(mark), 0, 0, 0, 0, 100, packPose(poseOf(mark)), mark.body.alt];
  const e = { id: mark.id, kind: EK.Ped, x: mark.body.x, y: mark.body.y, angle: mark.body.angle, alt: mark.body.alt, data, pose: poseOf(mark) };
  const free = new FreeAim(w.statics, { all: new Map([[mark.id, e]]) } as never);
  free.planar({ x: me.body.x, y: me.body.y, alt: me.body.alt, pid: me.id, ox: 0, oy: 0, oh: 0,
    weapon: rifle, steady: false, sight: false, cars: [], pose: poseOf(me) }, me.aim, region as 1 | 2 | 3);
  assert.equal(free.aim, null, 'top preview does not turn on eye-level recoil policy');
  return free.top!;
}
check('top-down and explicit pitches agree through stance transitions, elevation and precision selection', () => {
  reset();
  for (const alt of [0, 2]) for (const crouch of [0, .25, .5, .75, 1]) for (const region of [REGION.body, REGION.head, REGION.extremity]) {
    mark.body.alt = alt; mark.crouchAmount = crouch; me.crouchAmount = 1 - crouch; me.aimRegion = region;
    const aim = preview(region), auto = shoot(), eye = shoot(aim.pitch);
    assert.equal(auto[10], mark.id); assert.equal(auto[11], region);
    assert.equal(auto[11], eye[11]); assert.equal(auto[12], eye[12]);
    assert.ok(Math.hypot(auto[3] - aim.x, auto[4] - aim.y, auto[8] - aim.h) < .03, 'nominal top preview matches physical hit');
  }
});
check('real low cover protects crouched targets in every firearm camera path', () => {
  reset(); const top = pedTop(false);
  cover([{ x0: x + 12, x1: x + 12.3, y0: y - 3, y1: y + 3, h: top - .50 }]);
  me.aimRegion = REGION.head;
  assert.equal(shoot()[11], REGION.head, 'standing exposed head can be hit');
  mark.crouchAmount = 1;
  const aim = preview(REGION.head);
  for (const pitch of [undefined, aim.pitch]) {
    const e = shoot(pitch); assert.equal(e[6], HIT.wall); assert.equal(mark.hp, 10000);
  }
  me.aimRegion = REGION.body;
  assert.equal(shoot()[6], HIT.wall, 'height assistance never bends around cover');
});
check('NPC automatic aiming obeys the same physical cover and elevated target geometry', () => {
  reset(); me.player = null;
  const accuracy = me.spec.accuracy, next = w.rng.next; me.spec.accuracy = 1;
  w.rng.next = () => 0; // Center of the NPC cone, so this checks collision rather than random aim.
  mark.body.alt = 2;
  assert.equal(shoot()[10], mark.id); assert.equal(shoot()[11], REGION.body);
  cover([{ x0: x + 5, x1: x + 5.3, y0: y - 3, y1: y + 3, h: 5 }]);
  assert.equal(shoot()[6], HIT.wall); assert.equal(mark.hp, 10000);
  me.spec.accuracy = accuracy; w.rng.next = next; me.player = pl;
});
check('raised obstacles allow shots underneath, reject shots inside, and block downward roof entry', () => {
  reset();
  cover([{ x0: x + 5, x1: x + 8, y0: y - 3, y1: y + 3, z0: 1.65, h: 2 }]);
  assert.equal(wallHit(w.statics, x + 4, y, 1.3, 5, 0, 0), null);
  assert.notEqual(wallHit(w.statics, x + 4, y, 1.8, 5, 0, 0), null);
  assert.notEqual(wallHit(w.statics, x + 6, y, 3, 0, 0, -2), null);
  assert.equal(shoot()[10], mark.id, 'body ray travels below actual raised underside');
});
check('a leaning target exposes its moved head, and releasing aim returns continuously', () => {
  reset(); mark.coverSide = .65; mark.coverHug = .4;
  me.aim = Math.atan2(.65, 15); me.aimRegion = REGION.head;
  assert.equal(shoot()[11], REGION.head);
  me.coverSide = .65; me.coverHug = .4;
  updateLean(w, me, 1 / 30, false);
  assert.ok(me.coverSide > 0 && me.coverSide < .65);
  for (let i = 0; i < 10; i++) updateLean(w, me, 1 / 30, false);
  assert.equal(me.coverSide, 0); assert.equal(me.coverHug, 0);
});
check('vehicle passengers cannot originate bullets beyond an external wall', () => {
  reset();
  const type = VEHICLES.findIndex(v => v.seats > 1 && v.movement === 'wheels' && !v.trailer);
  const car = spawnVehicle(w, type, x, y, 0);
  seatPed(w, me, car, 1); me.aim = Math.PI / 2;
  cover([{ x0: x - 4, x1: x + 4, y0: y + .3, y1: y + .4, h: 5 }]);
  const e = shoot(); assert.equal(e[6], HIT.wall); assert.ok(e[2] < y + .3);
  unseatPed(w, me);
});
check('input, prediction and wire pose agree throughout crouch and forced ceiling hold', () => {
  reset();
  const snap = () => { const s = buildSnapshot(w, pl); if (s.t !== 's') throw new Error('snapshot'); return s; };
  const predict = new Predictor(w.statics, w.map); predict.reconcile(snap().you, -1);
  let seq = 1;
  const tick = (buttons: number, move = 0) => {
    const inp: Input = [seq++, move, 0, 0, 0, 0, buttons, -1];
    predict.apply(inp); pl.queue.push(inp); processPlayers(w, 1 / 30);
    assert.ok(Math.abs(predict.pose.crouch - me.crouchAmount!) < 1e-8);
    assert.ok(Math.abs(predict.body.x - me.body.x) < 1e-8);
    const s = snap(); assert.deepEqual(s.you.pose, [me.crouchAmount, me.coverSide, me.coverHug]);
    predict.reconcile(s.you, inp[0]);
  };
  for (let i = 0; i < 8; i++) tick(BTN.crouch);
  assert.equal(me.crouchAmount, 1);
  const underside = pedTop(false) - .3;
  cover([{ x0: x - 2, x1: x + 2, y0: y - 2, y1: y + 2, z0: underside, h: underside + .2 }]);
  for (let i = 0; i < 10; i++) tick(0);
  assert.equal(me.crouchAmount, 1, 'release cannot stand into ceiling');
  cover();
  for (let i = 0; i < 8; i++) tick(0, 1);
  assert.equal(me.crouchAmount, 0);
  mark.crouchAmount = .5; mark.coverSide = .45; mark.coverHug = .5; mark.body.alt = 2;
  pl.sent.clear(); w.rebuildHashes();
  const row = snap().e.find(e => e[0] === mark.id)!;
  assert.ok(row && row.length >= PED_WORN);
  assert.equal(row[PED_ALT], 2); assert.ok(Math.abs(rowPose(row).crouch - .5) < .004);
});
check('standing movement cannot enter a low overhead, but fully crouched movement can', () => {
  reset();
  const top = pedTop(false) - .3;
  cover([{ x0: x + 1, x1: x + 6, y0: y - 2, y1: y + 2, z0: top, h: top + .3 }]);
  let seq = 100;
  const move = (btn: number, n: number) => { for (let i = 0; i < n; i++) { pl.queue.push([seq++, 1, 0, 0, 0, 0, btn, -1]); processPlayers(w, 1 / 30); } };
  move(0, 12); assert.ok(me.body.x < x + 1);
  move(BTN.crouch, 25); assert.ok(me.body.x > x + 1.5, `crouched body gets through: ${me.body.x - x}`);
});
console.log(`${checks} camera/pose integration groups passed`);
