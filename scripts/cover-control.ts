// Deliberate shelter: real input authority, prediction, firing and wire pose; no rendered sign-off.
import assert from 'node:assert/strict';
import { attackFixture } from './combat/attackFixture';
import { BTN, FX, type InputMsg } from '../src/shared/protocol';
import { COVER, stepCover, coverKind, shelterRequested, shelterCrouch } from '../src/shared/sim/coverIntent';
import { hitBox } from '../src/shared/sim/aimRay';
import { poseOf, updateLean } from '../src/server/game/combat/lean';
import { processPlayers } from '../src/server/game/systems/players';
import { buildSnapshot } from '../src/server/game/systems/snapshot';
import { Predictor } from '../src/client/game/predict';
import { OwnRecoil } from '../src/client/game/ownRecoil';
import { weaponIndex } from '../src/shared/packs';
import { coverLabel } from '../src/client/hud/coverHint';
import { rowPose } from '../src/shared/sim/combatPose';
const f = await attackFixture('cover-control'), { w, pl, me, x, y, cover } = f;
const dt = 1 / 30, rifle = weaponIndex('rifle');
let groups = 0, seq = 1;
const test = (name: string, fn: () => void) => { fn(); groups++; console.log(`PASS ${name}`); };
const snap = () => { const s = buildSnapshot(w, pl); if (s.t !== 's') throw new Error('snapshot'); return s; };
const reset = () => {
  f.reset(); me.coverState = 0; me.weapons = [{ w: rifle, clip: 30, ammo: 300 }]; me.wi = 0; me.weaponSeen = me.weapons[0];
};
function tick(buttons: number, predict?: Predictor, mx = 0, my = 0) {
  const input: InputMsg = [seq++, mx, my, 0, 0, 0, buttons, -1];
  if (predict) predict.apply(input);
  pl.queue.push(input); processPlayers(w, dt); w.time += dt; w.rebuildHashes();
  if (predict) {
    assert.deepEqual(predict.pose, poseOf(me)); assert.equal(predict.coverState, me.coverState);
    assert.ok(Math.hypot(predict.body.x - me.body.x, predict.body.y - me.body.y) < 1e-8);
    const s = snap(); assert.equal(s.you.cv, me.coverState); predict.reconcile(s.you, input[0]);
  }
}
test('rotated and translated shelter keeps continuous poses without moving the player (72 cases)', () => {
  for (let k = 0; k < 24; k++) for (const alt of [0, 2, 6]) {
    const a = k * Math.PI / 12, x = k * 3, y = -k * 2, c = Math.cos(a), s = Math.sin(a);
    const box = { x: x + .6 * c - .5 * s, y: y + .6 * s + .5 * c, angle: a, hl: .1, hw: .6 };
    const solid = (ax: number, ay: number, z: number, bx: number, by: number) => hitBox(ax, ay, z, bx - ax, by - ay, 0, box, alt, alt + 3) !== null;
    assert.equal(coverKind(x, y, alt, a, solid), 'high');
    let p = { crouch: 0, hug: 0, side: 0 };
    for (let i = 0; i < 8; i++) p = stepCover(p, dt, BTN.cover, true, x, y, alt, a, solid).pose;
    assert.equal(p.hug, 1); assert.equal(p.side, 0);
    let out = stepCover(p, dt, BTN.cover | BTN.aim | BTN.steady, true, x, y, alt, a, solid);
    for (let i = 0; i < 8; i++) out = stepCover(out.pose, dt, BTN.cover | BTN.aim | BTN.steady, true, x, y, alt, a, solid);
    assert.equal(out.state, COVER.peeking); assert.ok(out.pose.side < -.4);
  }
});
test('server and replay agree on high-cover tuck, exposed peek and return in every camera mode', () => {
  for (const eye of [0, BTN.eye]) {
    reset(); cover([{ x0: x + .5, x1: x + .7, y0: y - .1, y1: y + 2, h: 3 }]);
    const pred = new Predictor(w.statics, w.map); pred.reconcile(snap().you, -1);
    for (let i = 0; i < 8; i++) tick(eye | BTN.cover, pred);
    assert.equal(me.coverState, COVER.tucked); assert.equal(me.coverSide, 0);
    assert.equal(me.body.x, x, 'no snapping'); assert.equal(me.body.y, y);
    for (let i = 0; i < 8; i++) tick(eye | BTN.cover | BTN.aim | BTN.steady, pred);
    assert.equal(me.coverState, COVER.peeking); assert.ok(me.coverSide! < -.4);
    for (let i = 0; i < 8; i++) tick(eye | BTN.cover, pred);
    assert.equal(me.coverSide, 0);
  }
});
test('low cover crouches to shelter, rises to aim, and Ctrl or low ceiling can retain crouch', () => {
  reset(); cover([{ x0: x + .5, x1: x + .7, y0: y - 3, y1: y + 3, h: 1.1 }]);
  const pred = new Predictor(w.statics, w.map); pred.reconcile(snap().you, -1);
  for (let i = 0; i < 8; i++) tick(BTN.cover, pred);
  assert.equal(me.crouchAmount, 1);
  for (let i = 0; i < 8; i++) tick(BTN.cover | BTN.aim | BTN.steady, pred);
  assert.equal(me.crouchAmount, 0); assert.equal(me.coverState, COVER.peeking);
  for (let i = 0; i < 8; i++) tick(BTN.cover | BTN.aim | BTN.steady | BTN.crouch, pred);
  assert.equal(me.crouchAmount, 1); assert.equal(me.coverState, COVER.blocked);
  cover([{ x0: x + .5, x1: x + .7, y0: y - 3, y1: y + 3, h: 1.1 },
    { x0: x - 2, x1: x + 2, y0: y - 2, y1: y + 2, z0: 1.65, h: 1.9 }]);
  for (let i = 0; i < 8; i++) tick(BTN.cover | BTN.aim | BTN.steady, pred);
  assert.equal(me.crouchAmount, 1, 'cannot stand into the overhead');
});
test('shelter blocks blind fire and predicted recoil; aimed fire still obeys physical cover', () => {
  reset(); cover([{ x0: x + .5, x1: x + .7, y0: y - 3, y1: y + 3, h: 3 }]);
  const recoil = new OwnRecoil();
  for (let i = 0; i < 20; i++) { tick(BTN.cover | BTN.fire | BTN.eye); recoil.tick(dt, snap().you, BTN.cover | BTN.fire | BTN.eye, true); }
  assert.equal(me.weapons[0].clip, 30); assert.equal(recoil.r.heat, 0);
  assert.ok(!w.fx.some(e => e[0] === FX.Shot));
  for (let i = 0; i < 15; i++) tick(BTN.cover | BTN.fire | BTN.aim | BTN.steady | BTN.eye);
  assert.ok(me.weapons[0].clip < 30); assert.ok(w.fx.filter(e => e[0] === FX.Shot).every(e => e[6] === 3));
});
test('release, sprint, turning away and absent cover disengage without changing Ctrl behavior', () => {
  reset(); cover([{ x0: x + .5, x1: x + .7, y0: y - 3, y1: y + 3, h: 3 }]);
  for (let i = 0; i < 8; i++) tick(BTN.cover);
  for (let i = 0; i < 8; i++) tick(BTN.cover | BTN.sprint | BTN.aim | BTN.steady);
  assert.equal(me.coverState, 0); assert.equal(me.coverHug, 0);
  assert.equal(shelterRequested(BTN.cover | BTN.jump), false);
  assert.equal(shelterRequested(BTN.cover, false), false);
  assert.equal(shelterCrouch(BTN.cover, 'high'), false);
  cover(); for (let i = 0; i < 8; i++) tick(BTN.cover);
  assert.equal(me.coverState, 0); assert.equal(me.crouchAmount, 0);
  for (let i = 0; i < 8; i++) tick(BTN.crouch);
  assert.equal(me.crouchAmount, 1);
  assert.equal(coverKind(0, 0, 0, NaN, () => true), 'none');
  const away = stepCover({ crouch: 0, side: .45, hug: 1 }, dt, BTN.cover, true, x, y, 0, Math.PI, () => false);
  assert.equal(away.state, COVER.none);
  const stopped = stepCover({ crouch: 0, side: 0, hug: 0 }, NaN, BTN.cover, true, x, y, 0, 0, () => true);
  assert.ok(Object.values(stopped.pose).every(Number.isFinite));
});
test('melee, throws and vehicle states do not inherit a shelter firing lock', () => {
  for (const id of ['bat', 'grenade']) {
    reset(); cover([{ x0: x + .5, x1: x + .7, y0: y - 3, y1: y + 3, h: 3 }]);
    for (let i = 0; i < 8; i++) tick(BTN.cover);
    me.weapons = [{ w: weaponIndex(id), clip: 1, ammo: 5 }]; me.wi = 0;
    for (let i = 0; i < 12; i++) tick(BTN.cover);
    assert.equal(me.coverState, COVER.none);
    tick(BTN.cover | BTN.fire);
    assert.ok(id === 'bat' ? me.swing : me.cook, 'ordinary attack still starts');
  }
  reset(); me.vehicle = 999;
  updateLean(w, me, dt, true, BTN.cover | BTN.aim | BTN.steady); assert.equal(me.coverState, COVER.none);
});
test('remote rows carry the same tucked pose, while status describes intent rather than invulnerability', () => {
  reset(); cover([{ x0: x + .5, x1: x + .7, y0: y - 3, y1: y + 3, h: 3 }]);
  for (let i = 0; i < 8; i++) tick(BTN.cover);
  pl.sent.clear(); const row = snap().e.find(e => e[0] === me.id)!;
  assert.ok(row); assert.equal(rowPose(row).hug, 1); assert.equal(rowPose(row).side, 0);
  assert.match(coverLabel(COVER.tucked), /Aim/); assert.match(coverLabel(COVER.blocked), /BLOCKED/); assert.equal(coverLabel(0), '');
});
console.log(`${groups} deliberate cover groups passed`);
