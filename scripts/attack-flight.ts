// Shared projectile queries exercised against actual world solids and client aim code.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { attackFixture } from './combat/attackFixture';
import { WEAPONS, VEHICLES, weaponIndex } from '../src/shared/packs';
import { spawnVehicle, giveWeapon } from '../src/server/game/factory';
import { flightSolid, flightWorld } from '../src/shared/sim/flightTrace';
import { throwRelease } from '../src/shared/sim/throwRelease';
import { stepLob } from '../src/shared/sim/lob';
import { projectileLife } from '../src/shared/sim/projectileFlight';
import { lobStart } from '../src/server/game/combat/throwing';
import { poseOf } from '../src/server/game/combat/lean';
import { tryFire } from '../src/server/game/combat/fire';
import { shotTargets } from '../src/server/game/combat/shotTargets';
import { updateProjectiles } from '../src/server/game/systems/projectiles';
import { SeatView } from '../src/client/render/seatView';
import { WEAPONS as frontierWeapons } from '../src/universes/redrock/weapons';
import { FreeAim } from '../src/client/game/freeAim';
import { FX } from '../src/shared/protocol';
import type { LobBody } from '../src/shared/sim/lob';
const { w, me, mark, x, y, reset, cover } = await attackFixture('attack-flight');
let groups = 0;
function check(name: string, fn: () => void) { reset(); fn(); console.log(`PASS ${name}`); groups++; }
const near = (a: number, b: number, eps = 1e-7) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const grenade = weaponIndex('grenade'), rpg = weaponIndex('rpg'), launcher = weaponIndex('grenade_launcher');
const world = () => flightWorld(w.statics, r => shotTargets(w, me, r.x, r.y, r.dx, r.dy, 0));
const vehicle = () => spawnVehicle(w, VEHICLES.findIndex(v => v.movement === 'wheels' && v.seats > 1 && !v.trailer), x + 7, y, Math.PI / 2);
check('thin walls and raised beam tops/undersides return the first three-dimensional contact', () => {
  cover([{ x0: x + 4, x1: x + 4.03, y0: y - 2, y1: y + 2, h: 5 }]);
  const h = flightSolid(w.statics, { x, y, z: 1, dx: 30, dy: 0, dz: 0 })!;
  near(h.t, 4 / 30); assert.equal(h.nx, -1);
  cover([{ x0: x + 2, x1: x + 6, y0: y - 2, y1: y + 2, z0: 2, h: 2.1 }]);
  assert.equal(flightSolid(w.statics, { x, y, z: 1, dx: 8, dy: 0, dz: 0 }), null);
  const bottom = flightSolid(w.statics, { x: x + 3, y, z: 1, dx: 0, dy: 0, dz: 5 })!;
  near(bottom.t, .2); assert.equal(bottom.nz, -1);
  const top = flightSolid(w.statics, { x: x + 3, y, z: 4, dx: 0, dy: 0, dz: -5 })!;
  near(top.t, 1.9 / 5); assert.equal(top.nz, 1);
  assert.equal(flightSolid(w.statics, { x: x + 3, y, z: 2.05, dx: 0, dy: 0, dz: 0 })!.t, 0);
});
check('closed generated doors block sweeps while open leaves do not', () => {
  let tested = false;
  for (const door of w.statics.doors.list) {
    if (door.roof) continue;
    const r = { x: door.x + door.uy * .6, y: door.y - door.ux * .6, z: .8,
      dx: -door.uy * 1.2, dy: door.ux * 1.2, dz: 0 };
    w.statics.doors.open(door.id, 1);
    const open = flightSolid(w.statics, r);
    w.statics.doors.shut(door.id);
    if (open !== null) continue; // a nearby independent solid is not a door test
    assert.notEqual(flightSolid(w.statics, r), null); tested = true; break;
  }
  assert.ok(tested, 'at least one clear generated doorway tested');
});
check('glancing and ceiling bounces use surface normals, and vehicles block arcing flight', () => {
  cover([{ x0: x + 1, x1: x + 1.04, y0: y - 3, y1: y + 3, h: 4 }]);
  const b: LobBody = { x, y, z: 1, vx: 80, vy: 3, vz: 1 };
  assert.equal(stepLob(b, 1 / 30, world()), 'wall'); assert.ok(b.vx < 0 && b.vy > 0); assert.ok(b.x < x + 1);
  cover([{ x0: x - 1, x1: x + 1, y0: y - 1, y1: y + 1, z0: 1.8, h: 2 }]);
  Object.assign(b, { x, y, z: 1.5, vx: 0, vy: 0, vz: 30 });
  assert.equal(stepLob(b, 1 / 30, world()), 'wall'); assert.ok(b.vz < 0 && b.z < 1.8);
  cover(); const v = vehicle(); w.rebuildHashes();
  Object.assign(b, { x: x + 3, y, z: .6, vx: 200, vy: 0, vz: 0 });
  assert.equal(stepLob(b, 1 / 30, world()), 'wall'); assert.ok(b.x < v.body.x && b.vx < 0);
});
check('hand release and full server trajectories equal the preview through crouch, lean and elevation', () => {
  const spec = WEAPONS[grenade]; me.throwAt = 12 / spec.range;
  for (const crouch of [0, .5, 1]) for (const alt of [0, 2]) {
    Object.assign(me, { crouchAmount: crouch, coverSide: .45, coverHug: .5 }); me.body.alt = alt;
    const expect = throwRelease({ x, y, alt, angle: 0, pose: poseOf(me) }, 12, spec.range, world());
    const actual = lobStart(w, me, x + 40, y + 50, 0, spec, 0); // raw gun offsets must not get added again
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) near(actual[key], expect[key]);
    const id = w.id(); w.projectiles.set(id, { id, kind: 'proj', owner: me.id, weapon: grenade, ...actual, angle: 0, life: 5, launchVehicle: 0 });
    for (let i = 0; i < 50; i++) { stepLob(expect, 1 / 30, world()); updateProjectiles(w, 1 / 30); }
    const pr = w.projectiles.get(id)!; assert.ok(pr);
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) near(pr[key], expect[key]);
    w.projectiles.clear();
  }
});
check('release cannot start beyond a nearby wall or vehicle, including lowered/leaned hands', () => {
  Object.assign(me, { crouchAmount: 1, coverSide: .6, coverHug: .5 });
  cover([{ x0: x + .15, x1: x + .20, y0: y - 3, y1: y + 3, h: 5 }]);
  const a = lobStart(w, me, x + 1, y, 0, WEAPONS[grenade], 0); assert.ok(a.x < x + .15); assert.ok(a.z < 1.4);
  cover(); const v = vehicle(); v.body.x = x + v.spec.width / 2 + .15; w.rebuildHashes();
  const b = lobStart(w, me, x + 1, y, 0, WEAPONS[grenade], 0); assert.ok(b.x < x + .15);
});
check('fast straight projectiles sweep targets and walls, rather than testing endpoints', () => {
  const fire = (z: number) => {
    const id = w.id(); w.projectiles.set(id, { id, kind: 'proj', owner: me.id, weapon: rpg, x, y, z, vx: 1000, vy: 0, vz: 0, angle: 0, life: 1, fuse: 0, launchVehicle: 0 });
    updateProjectiles(w, 1 / 30); assert.ok(!w.projectiles.has(id));
    return w.fx.find(e => e[0] === FX.Boom)!;
  };
  const first = fire(1.5); assert.ok(first[1] < mark.body.x && first[1] > mark.body.x - 1);
  reset(); cover([{ x0: x + 5, x1: x + 5.03, y0: y - 3, y1: y + 3, h: 5 }]);
  const second = fire(1.5); near(second[1], x + 5, .11); assert.equal(mark.hp, 1000);
});
check('first-person and chase launcher previews match pitched release and nominal detonation', () => {
  mark.body.x = x + 70; w.rebuildHashes();
  for (const wi of [rpg, launcher]) for (const crouch of [0, 1]) for (const chase of [false, true]) {
    me.wi = giveWeapon(me, wi, 999); Object.assign(me, { crouchAmount: crouch, coverSide: .3, coverHug: .2 }); me.body.alt = 2;
    const from = { x, y, alt: 2, pid: me.id, weapon: wi, ox: 0, oy: 0, oh: 0, steady: false, sight: false, cars: [], pose: poseOf(me) };
    const free = new FreeAim(w.statics, { all: new Map() } as never);
    const cam = new THREE.PerspectiveCamera(60, 1, .01, 400);
    cam.position.set(x - (chase ? 5 : 0), 3.8 - crouch * .55, y + .3); cam.lookAt(x + 22, 0, y + .3); cam.updateMatrixWorld();
    free.frame(cam, from); assert.ok(free.aim); const aim = free.aim;
    Object.assign(me, { aim: aim.yaw, aimPitch: aim.pitch, fireCd: 0, reloadT: 0, weaponAction: undefined, trigger: true, triggerPrev: false });
    me.weapons[me.wi].clip = 20; w.fx.length = 0; tryFire(w, me); assert.equal(w.projectiles.size, 1);
    const pr = [...w.projectiles.values()][0]; near(Math.atan2(-pr.vz, Math.hypot(pr.vx, pr.vy)), aim.pitch);
    const duration = Math.min(WEAPONS[wi].projectile!.fuse ?? Infinity, projectileLife(WEAPONS[wi]));
    updateProjectiles(w, duration + .01);
    const boom = w.fx.find(e => e[0] === FX.Boom)!; assert.ok(boom);
    assert.ok(Math.hypot(boom[1] - aim.x, boom[2] - aim.y, boom[5] - aim.h) < .16, `${wi}: preview differs from detonation`);
    w.fires.clear();
  }
});
check('a ceiling shortens the chase boom without changing upward or downward aim', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, .05, 200);
  const view = new SeatView(camera, new THREE.Scene());
  for (const fpPitch of [1.1, -1.1]) {
    view.apply(1, { x, y, floor: 5, angle: 0, eye: 1.75, back: 3.2, ceiling: 2.3, pitch: fpPitch }, { x: 0, y: 0 }, true);
    const direction = camera.getWorldDirection(new THREE.Vector3());
    near(direction.y, -Math.sin(fpPitch));
    assert.ok(camera.position.y >= 5.29 && camera.position.y <= 7.01);
  }
});
check('all four hand-thrown arcs reach their new maximum on level ground', () => {
  const flat = { groundAt: () => 0, raycast: () => null };
  for (const [specs, id, expected] of [[WEAPONS, 'grenade', 36], [WEAPONS, 'molotov', 33],
    [frontierWeapons, 'dynamite', 45], [frontierWeapons, 'lamp_oil', 39]] as const) {
    const spec = specs.find(s => s.id === id)!; assert.equal(spec.range, expected);
    const b = throwRelease({ x: 0, y: 0, alt: 0, angle: 0 }, 100, spec.range, flat);
    const hand = b.x;
    for (let t = 0; t < (spec.projectile!.fuse || 8); t += 1 / 30) {
      if (stepLob(b, 1 / 30, flat) === 'ground') break;
    }
    near(b.x - hand, expected, 1);
    assert.equal(b.z, 0);
  }
});
console.log(`${groups} shared flight groups passed`);
