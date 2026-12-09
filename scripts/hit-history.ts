// Server snapshot history, real authority, state isolation and conservative cover policy.
import assert from 'node:assert/strict';
import { attackFixture } from './combat/attackFixture';
import { recordHitFrame, rewindTargets, withHitView, rewindAge, historySize } from '../src/server/game/combat/hitHistory';
import { hitscan } from '../src/server/game/combat/ranged';
import { automaticPitch, shotTargets } from '../src/server/game/combat/shotTargets';
import { buildSnapshot } from '../src/server/game/systems/snapshot';
import { enqueueInputs } from '../src/server/game/systems/inputBudget';
import { processPlayers } from '../src/server/game/systems/players';
import { WEAPONS, weaponIndex } from '../src/shared/packs';
import { BTN, EK, FX, type InputMsg } from '../src/shared/protocol';
import { rowPose } from '../src/shared/sim/combatPose';
import { interpolate, type ViewEntity } from '../src/client/net/entities';

const f = await attackFixture('history'), { w, me, mark, pl, x, y, cover } = f;
let seq = 100, groups = 0;
const rifle = weaponIndex('rifle'), spec = { ...WEAPONS[rifle], spread: 0, auto: true };
const snapshot = () => { const s = buildSnapshot(w, pl); if (s.t !== 's') throw new Error('snapshot'); return s; };
const test = (name: string, run: () => void) => { run(); console.log(`PASS ${name}`); groups++; };
function setup() {
  f.reset(); w.time = 1; me.weapons = [{ w: rifle, clip: 30, ammo: 90 }]; me.wi = 0; me.weaponSeen = me.weapons[0];
  // Snapshot timestamps deliberately reset between independent scenarios.
  snapshot(); w.time = 2; mark.body.y = y; snapshot();
  w.time = 2.067; mark.body.y = y + .8; const s = snapshot();
  w.time = 2.1; mark.body.y = y + 1.5; w.rebuildHashes();
  return s;
}
const input = (ms: number, frame: number): InputMsg => [seq++, 0, 0, 0, 0, 0, BTN.fire | BTN.eye, -1, 0, ms, frame];
const fire = () => hitscan(w, me, x + .8, y, 1.5, 0, spec, rifle, 0);
test('a moving target is hit at a server-issued rendered pose without moving its live body', () => {
  const s = setup(); fire(); assert.equal(mark.hp, 1000, 'present-time ray misses');
  const before = { ...mark.body };
  withHitView(w, pl, input(2000, s.hf!), () => { fire(); assert.equal(rewindAge(w, me), 100); });
  assert.ok(mark.hp < 1000); assert.deepEqual(mark.body, before);
  assert.equal(rewindAge(w, me), 0, 'input scope ended');
  assert.equal(w.fx.filter(e => e[0] === FX.Shot).at(-1)![15], 100);
});
test('interpolated position, angle, crouch and lean match the actual client row interpolator', () => {
  setup(); mark.body.y = y; mark.crouchAmount = .2; mark.coverSide = -.2; mark.coverHug = .1;
  w.time = 3; const a = snapshot(); mark.body.y += .6; mark.body.angle = .4; mark.crouchAmount = .8; mark.coverSide = .3; mark.coverHug = .5;
  w.time = 3.066; const b = snapshot(); w.time = 3.1;
  const ar = a.e.find(d => d[0] === mark.id)!, br = b.e.find(d => d[0] === mark.id)!;
  const e = { id: mark.id, kind: EK.Ped, samples: [{ t: a.st, d: ar }, { t: b.st, d: br }], x:0,y:0,angle:0,alt:0,turret:0,trailer:0,vx:0,vy:0,data:br,seen:0 } as ViewEntity;
  interpolate(e, 3033);
  withHitView(w, pl, input(3033, b.hf!), () => {
    const on = rewindTargets(w, me, []).find(t => t.id === mark.id)!; assert.equal(on.kind, 'ped');
    if (on.kind !== 'ped') return;
    assert.equal(on.pose.x, e.x); assert.equal(on.pose.y, e.y); assert.equal(on.pose.angle, e.angle);
    assert.equal(on.pose.crouched, e.pose!.crouch); assert.equal(on.pose.side, e.pose!.side); assert.equal(on.pose.hug, e.pose!.hug);
  });
  assert.equal(rowPose(ar).crouch, .2);
});
test('future, stale, forged and backwards timestamps fall back to current geometry', () => {
  for (const bad of ['future', 'old', 'frame', 'negative', 'fraction', 'backwards']) {
    const s = setup();
    if (bad === 'backwards') withHitView(w, pl, input(2067, s.hf!), () => rewindAge(w, me));
    const msg = input(bad === 'future' ? 2200 : bad === 'old' ? 1800 : bad === 'negative' ? -1 : bad === 'fraction' ? 2000.5 : 2000,
      bad === 'frame' ? s.hf! + 9000 : s.hf!);
    withHitView(w, pl, msg, () => { assert.equal(rewindAge(w, me), 0, bad); fire(); });
    assert.equal(mark.hp, 1000, bad);
  }
});
test('the rewind window is strict at 250ms and never extrapolates missing snapshots', () => {
  for (const age of [0, 80, 180, 250, 251, 400]) {
    const s = setup(); w.time = (2000 + age) / 1000;
    withHitView(w, pl, input(2000, s.hf!), () => { fire(); assert.equal(rewindAge(w, me), age <= 250 ? age : 0); });
    assert.equal(mark.hp < 1000, age <= 250, `${age}ms`);
  }
  const s = setup(); withHitView(w, pl, input(2080, s.hf!), () => assert.equal(rewindAge(w, me), 0));
});
test('new cover and tucking behind a wall reject damage to a historical exposed silhouette', () => {
  const s = setup(); cover([{ x0:x + 6, x1:x + 7, y0:y + .3, y1:y + 3, h:4 }]);
  withHitView(w, pl, input(2000, s.hf!), fire); assert.equal(mark.hp, 1000, 'current target is behind new cover');
  cover([{ x0:x + 6, x1:x + 7, y0:y - 3, y1:y + 3, h:4 }]);
  withHitView(w, pl, input(2000, s.hf!), fire); assert.equal(mark.hp, 1000, 'old ray is also blocked');
});
test('a newly crouched body behind low cover does not take damage at its old standing silhouette', () => {
  const s=setup(); mark.body.y=y; mark.crouchAmount=1; mark.crouched=true;
  cover([{x0:x+6,x1:x+7,y0:y-2,y1:y+2,h:1.4}]);
  withHitView(w,pl,input(2000,s.hf!),fire); assert.equal(mark.hp,1000);
});
test('death, vehicle entry, teleports, replacement and unseen actors cannot inherit rewind', () => {
  for (const mode of ['dead', 'vehicle', 'teleport', 'floor', 'replacement', 'unseen']) {
    let s = setup();
    if (mode === 'dead') mark.dead = true;
    if (mode === 'vehicle') mark.vehicle = 500;
    if (mode === 'teleport') mark.body.x += 20;
    if (mode === 'floor') mark.body.alt += 8;
    if (mode === 'replacement') w.peds.set(mark.id, { ...mark });
    if (mode === 'unseen') { w.time = 4; recordHitFrame(w, pl, []); w.time = 4.067; const hf = recordHitFrame(w, pl, []); s = { ...s, hf }; }
    withHitView(w, pl, input(mode === 'unseen' ? 4000 : 2000, s.hf!), () => assert.ok(!rewindTargets(w, me, []).some(t => t.id === mark.id), mode));
    w.peds.set(mark.id, mark);
  }
});
test('top-down height selection shares the same historical candidates as impact resolution', () => {
  const s = setup();
  withHitView(w, pl, input(2000, s.hf!), () => {
    const pitch = automaticPitch(w, me, { x:x+.8,y,z:1.5,angle:0 }, spec.range, true);
    assert.notEqual(pitch, 0); hitscan(w, me, x+.8,y,1.5,0,spec,rifle,0,pitch);
  }); assert.ok(mark.hp < 1000);
});
test('network sanitation retains valid view stamps and rejects replays without granting extra inputs', () => {
  const s = setup(); pl.queue.length = 0;
  const msg = input(2000, s.hf!); enqueueInputs(pl, [msg, msg]); assert.equal(pl.queue.length, 1);
  assert.equal(pl.queue[0][9], 2000); assert.equal(pl.queue[0][10], s.hf);
  me.steady = true; me.aimHeld = true;
  processPlayers(w, 1/30); assert.equal(pl.ack, msg[0]);
  assert.ok(w.fx.some(e => e[0] === FX.Shot && e[15] === 100), 'real server firing uses validated history');
});
test('history is bounded and exceptions restore the active input context', () => {
  setup();
  for (let i=0; i<100; i++) { w.time = 5 + i/15; snapshot(); }
  const n = historySize(pl); assert.ok(n.frames <= 10); assert.ok(n.actors <= 5120);
  const s = setup(); assert.throws(() => withHitView(w, pl, input(2000,s.hf!), () => { assert.equal(rewindAge(w,me),100); throw new Error('test'); }));
  assert.equal(rewindAge(w,me),0);
  const current = shotTargets(w,me,x,y,40,0,0); assert.deepEqual(rewindTargets(w,me,current),current);
});
console.log(`${groups} hit-history groups passed`);
