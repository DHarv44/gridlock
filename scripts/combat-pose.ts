// Pure pose, finite-ray, ceiling and input contracts. No browser/server timers required.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stepCrouch, CROUCH_DROP } from '../src/shared/sim/combatStance';
import { stepLean } from '../src/shared/sim/combatLean';
import { packPose, unpackPose, blendPose, rowPose } from '../src/shared/sim/combatPose';
import { REGION, hitPedRegions, pedVolumes } from '../src/shared/sim/hitRegions';
import { traceShot, planarPitch, targetPoint, type ShotTarget } from '../src/shared/sim/combatTrace';
import { shotRay } from '../src/shared/sim/aimRay';
import { HeadClearance } from '../src/shared/world/headClearance';
import { CrouchInput } from '../src/client/game/crouchInput';
import { applyCombatPose } from '../src/client/render/crouchPose';
import { interpolate } from '../src/client/net/entities';
import { EK } from '../src/shared/protocol';
import { WORLD } from '../src/shared/world/worldSpec';
let count = 0;
const check = (name: string, test: () => void) => { test(); count++; console.log(`PASS ${name}`); };
const s = WORLD.pedScale ?? 1.55;
const target: ShotTarget = { kind: 'ped', id: 2, pose: { x: 10, y: 0, foot: 0, angle: 0 } };
check('crouch converges monotonically, keeps feet fixed, and cannot stand without clearance', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    let k = 0;
    for (let i = 0; i < Math.ceil(.2 / dt); i++) { const old = k; k = stepCrouch(k, true, dt); assert.ok(k >= old && k <= 1); }
    assert.ok(Math.abs(k - 1) < 1e-9);
    assert.equal(stepCrouch(k, false, dt, false), 1);
    for (let i = 0; i < Math.ceil(.2 / dt); i++) k = stepCrouch(k, false, dt);
    assert.ok(k < 1e-9);
  }
  assert.equal(stepCrouch(NaN, true, NaN), 0);
});
check('pose packing, interpolation and short fixtures keep stance, exposure and altitude separate', () => {
  for (let i = 0; i <= 100; i++) {
    const p = { crouch: i / 100, side: (i / 100 - .5) * 1.5, hug: 1 - i / 100 }, q = unpackPose(packPose(p));
    assert.ok(Math.abs(q.crouch - p.crouch) <= 1 / 255 && Math.abs(q.side - p.side) <= .0051 && Math.abs(q.hug - p.hug) <= 1 / 255);
  }
  const a = { crouch: 0, side: 0, hug: 0 }, b = { crouch: 1, side: .6, hug: 1 };
  assert.deepEqual(blendPose(a, b, .5), { crouch: .5, side: .3, hug: .5 });
  const row = (x: number, pose: typeof a) => [2, EK.Ped, 0, x, 0, 0, 0, -1, 0, 0, 0, 100, packPose(pose), 2, 777, 22];
  const e = { kind: EK.Ped, samples: [{ t: 0, d: row(0, a) }, { t: 100, d: row(2, b) }] } as Parameters<typeof interpolate>[0];
  interpolate(e, 50);
  assert.equal(e.x, 1); assert.equal(e.alt, 2); assert.equal(e.pose?.crouch, .5); assert.equal(e.pose?.side, .3);
  assert.deepEqual(rowPose([0, EK.Ped, 0, 0, 0, 0, 0]), a);
});
check('hold/toggle, focus/menu reset, unavailable states and setting changes need deliberate input', () => {
  const c = new CrouchInput();
  assert.equal(c.sample(true, false, true), true); assert.equal(c.sample(false, false, true), false);
  c.sample(false, true, true);
  assert.equal(c.sample(true, true, true), true); assert.equal(c.sample(true, true, true), true);
  assert.equal(c.sample(false, true, true), true); assert.equal(c.sample(true, true, true), false);
  c.sample(false, true, true); c.sample(true, true, true); c.reset();
  assert.equal(c.sample(true, true, true), false); c.sample(false, true, true);
  assert.equal(c.sample(true, true, true), true);
  assert.equal(c.sample(true, true, false), false); assert.equal(c.sample(true, true, true), false);
  c.sample(false, true, true); assert.equal(c.sample(true, true, true), true);
  assert.equal(c.sample(true, false, true), false); c.sample(false, false, true); assert.equal(c.sample(true, false, true), true);
});
check('lean transitions share a bounded pose and immediately reject newly blocked lateral exposure', () => {
  let p = { crouch: .5, side: 0, hug: 0 };
  const edge = (x: number, y: number, _z: number, bx: number) => bx > .3 && x < .3 && Math.abs(y) < .2;
  for (let i = 0; i < 8; i++) p = stepLean(p, 1 / 30, true, 0, 0, 0, 0, edge);
  assert.ok(p.side > .4 && p.hug === 1); assert.equal(p.crouch, .5);
  p = stepLean(p, 1 / 30, true, 0, 0, 0, 0, () => true); assert.equal(p.side, 0);
  for (let i = 0; i < 8; i++) p = stepLean(p, 1 / 30, false, 0, 0, 0, 0, () => false);
  assert.equal(p.hug, 0); assert.equal(p.side, 0);
});
check('a leaned head is hittable where it is exposed, not at the old unleaned location', () => {
  const p = { ...target.pose, side: .7, hug: .5 }, h = 1.8 * s - .11;
  assert.equal(hitPedRegions(0, 0, h, 20, 0, 0, p), null);
  assert.equal(hitPedRegions(0, .7, h, 20, 0, 0, p)?.region, REGION.head);
  const volumes: number[] = []; pedVolumes(p, v => { if (v.region === REGION.head) volumes.push(v.y); });
  assert.deepEqual(volumes, [.7]);
});
check('standing and crouched precision chooses height, never changes yaw or defeats first impact', () => {
  for (const crouched of [0, .25, .5, .75, 1]) for (const region of [REGION.head, REGION.body, REGION.extremity]) {
    const t: ShotTarget = { ...target, pose: { ...target.pose, crouched } };
    const pitch = planarPitch(0, 0, 1.4, 0, 100, [t], region), r = { x: 0, y: 0, z: 1.4, ...shotRay(0, pitch, 100) };
    assert.equal(traceShot(r, null, [t]).region, region);
    assert.equal(traceShot(r, .02, [t]).kind, 'wall');
    assert.equal(planarPitch(0, 0, 1.4, Math.PI / 2, 100, [t], region), 0);
  }
});
check('finite range, equal-contact ordering, sky misses, and elevated vehicles use identical traces', () => {
  const a = target, b = { ...target, id: 1 };
  const point = targetPoint(a), r = { x: 0, y: 0, z: point.z, dx: 20, dy: 0, dz: 0 };
  const hit = traceShot(r, null, [a, b]);
  assert.equal(hit.id, 1); assert.deepEqual(hit, traceShot(r, null, [b, a]));
  assert.equal(traceShot(r, hit.t, [a, b]).kind, 'wall');
  const bodywork: ShotTarget = { kind: 'vehicle', id: 99, box: { x: 10, y: 0, angle: 0, hl: .25 * s, hw: 1 }, bottom: 0, top: 3 * s };
  assert.equal(traceShot(r, null, [a, bodywork]).kind, 'vehicle');
  assert.deepEqual(traceShot(r, null, [bodywork, a]), traceShot(r, null, [a, bodywork]));
  assert.equal(traceShot({ ...r, dx: 1 }, null, [a]).kind, 'none');
  assert.equal(traceShot({ ...r, z: 100 }, null, [a]).kind, 'none');
  const v: ShotTarget = { kind: 'vehicle', id: 5, box: { x: 10, y: 0, angle: .6, hl: 2, hw: 1 }, bottom: 5, top: 7 };
  assert.equal(traceShot(r, null, [v]).kind, 'none');
  assert.equal(traceShot({ ...r, z: 6 }, null, [v]).id, 5);
});
check('ceiling lookup covers edges and upper strips, without trapping someone standing on a roof', () => {
  const ceilings = new HeadClearance({ interiors: [{ room: { x0: 0, y0: 0, x1: 3, y1: 3 }, wallH: 1.65,
    floors: [{ rect: { x0: 2560, y0: 0, x1: 2563, y1: 3 } }] }] } as never);
  assert.equal(ceilings.above(1, 1, 0, .35), 1.65);
  assert.equal(ceilings.above(-.2, 1, 0, .35), 1.65);
  assert.equal(ceilings.above(-1, 1, 0, .35), Infinity);
  assert.equal(ceilings.above(1, 1, 1.65, .35), Infinity);
  assert.equal(ceilings.above(2561, 1, 0, .35), 3.2);
});
check('rendered upper-body displacement equals the pose, with connected finite two-link legs', () => {
  for (const crouch of [0, .5, 1]) for (const side of [-.75, 0, .75]) {
    const body = new THREE.Group(), legL = new THREE.Mesh(), legR = new THREE.Mesh(), shinL = new THREE.Mesh(), shinR = new THREE.Mesh();
    body.add(legL, legR); legL.add(shinL); legR.add(shinR);
    const v = { body, legL, legR, shinL, shinR, phase: .7 } as Parameters<typeof applyCombatPose>[0];
    applyCombatPose(v, { crouch, side, hug: .5 }, 2);
    assert.ok(Math.abs(body.position.y + crouch * CROUCH_DROP + .11) < 1e-9);
    assert.equal(body.position.z, side);
    for (const limb of [legL, legR, shinL, shinR]) assert.ok(limb.quaternion.toArray().every(Number.isFinite));
  }
});
console.log(`${count} pass-two pose/trace contract groups passed`);
