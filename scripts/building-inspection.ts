// Check the pointer ray and the room's authoritative building record, including overlapping IDs.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as THREE from 'three';
import { markBuilding } from '../src/client/render/buildingPicking';
import { NpcPicker } from '../src/client/render/npcPicker';
import { EntityStore } from '../src/client/net/entities';
import { EK, type S2C } from '../src/shared/protocol';
import { FIXTURES, PROPERTIES, RULES, SERVICES, pedWith } from '../src/shared/packs';
import { LEVEL_BAND } from '../src/shared/world/levels';
import { spawnPed, spawnVehicle } from '../src/server/game/factory';

const camera = new THREE.OrthographicCamera(-6, 6, 6, -6, 0.1, 60);
camera.position.set(0, 0, 20);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();
const scene = new THREE.Scene(), box = new THREE.BoxGeometry(2, 2, 2), mat = new THREE.MeshBasicMaterial();
const shell = new THREE.InstancedMesh(box, mat, 2);
shell.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-4, 0, 0));
shell.setMatrixAt(1, new THREE.Matrix4());
markBuilding(shell, [8, 0]);
scene.add(shell);
const cutaway = new THREE.Group();
cutaway.add(new THREE.Mesh(box, mat));
cutaway.position.z = 4;
scene.add(cutaway);
markBuilding(cutaway, 0);
cutaway.visible = false;
const store = new EntityStore(), picker = new NpcPicker(), vehicle = new THREE.Group(), ped = new THREE.Group();
vehicle.add(new THREE.Mesh(box, mat)); ped.add(new THREE.Mesh(box, mat));
scene.add(vehicle, ped);
store.ingest(1, [[8, EK.Veh, 0], [3, EK.Ped, 0]], []);
const peds = new Map([[3, { root: ped }]]), cars = new Map([[8, { root: vehicle }]]);
function pick(x = 0) {
  scene.updateMatrixWorld(true);
  return picker.inspect(camera, x, 0, store, peds, cars, scene);
}
vehicle.position.z = -3; ped.position.z = -5;
assert.deepEqual(pick(), { kind: 'building', id: 0 });
assert.deepEqual(pick(-4 / 6), { kind: 'building', id: 8 });
vehicle.position.z = 2;
assert.deepEqual(pick(), { kind: 'entity', id: 8 });
ped.position.z = 3;
assert.deepEqual(pick(), { kind: 'entity', id: 3 });
shell.setMatrixAt(1, new THREE.Matrix4().makeScale(0, 0, 0));
cutaway.visible = true;
assert.deepEqual(pick(), { kind: 'building', id: 0 });
cutaway.visible = false;
assert.deepEqual(pick(), { kind: 'entity', id: 3 });
assert.equal(pick(0.94), null);

const dir = mkdtempSync(join(tmpdir(), 'gridlock-inspect-'));
process.env.GRIDLOCK_DATA = dir;
try {
  const { Room } = await import('../src/server/room');
  const room = new Room('BLDG', RULES.citySeed), w = room.world;
  const responses: Extract<S2C, { t: 'inspect' }>[] = [];
  const joined = room.join('Inspector', {
    send(s) {
      const msg: S2C = JSON.parse(s);
      if (msg.t === 'inspect') responses.push(msg);
    }, close() { }
  });
  room.stop();
  if (typeof joined === 'string') throw Error(joined);
  const pl = joined, me = w.peds.get(pl.pid)!;
  function inspect(id: number) {
    room.onMessage(pl, { t: 'inspect', kind: 'building', id });
    const msg = responses.pop();
    assert(msg);
    assert.equal(msg.kind, 'building'); assert.equal(msg.id, id);
    return msg.info;
  }
  const property = w.city.properties.find(p => PROPERTIES[p.spec].kind === 'home')!;
  Object.assign(me.body, { x: property.x, y: property.y });
  const home = inspect(property.lot)!;
  assert.equal(home.title, PROPERTIES[property.spec].name);
  assert(home.rows.some(([k, v]) => k === 'For sale' && v.includes(PROPERTIES[property.spec].price.toLocaleString('en-US'))));
  const family = room.census.households.filter(h => h.lot === property.lot).map(h => h.id);
  for (const r of room.census.residents.filter(r => family.includes(r.household))) {
    assert(home.rows.some(([, v]) => v.includes(r.identity!.name)));
  }
  assert(family.length);
  const car = spawnVehicle(w, 0, property.x, property.y, 0, -1, { owner: 'house:' + family[0] });
  assert(inspect(property.lot)!.rows.some(([k, v]) => k.endsWith('vehicles') && v.includes(car.spec.name)));
  room.econ.owners.set(property.id, pl.ownerKey);
  assert.equal(Object.fromEntries(inspect(property.lot)!.rows).Owner, 'Inspector');
  const shop = w.city.services.find(p => SERVICES[p.spec].counterHours === 'day')!;
  Object.assign(me.body, { x: shop.x, y: shop.y });
  w.gameMinutes = 16 * 60 + 59;
  assert.equal(Object.fromEntries(inspect(shop.lot)!.rows)['Counter hours'], 'Open · 9:00 AM–5:00 PM');
  w.gameMinutes++;
  assert.match(Object.fromEntries(inspect(shop.lot)!.rows)['Counter hours'], /^Closed/);
  const precinct = w.city.services.find(p => SERVICES[p.spec].verb === 'police')!;
  Object.assign(me.body, { x: precinct.x + LEVEL_BAND, y: precinct.y });
  w.gameMinutes = 2 * 60;
  const rows = Object.fromEntries(inspect(precinct.lot)!.rows);
  assert(rows['Assigned vehicles']);
  const night = room.census.residents.find(r => r.job?.lot === precinct.lot && r.job.role === 'service' && r.job.start === 22 * 60)!;
  assert(rows['10:00 PM–6:00 AM (now)'].includes(night.identity!.name));
  const remote = w.city.buildings.find(b => b.rect.x0 > precinct.x + RULES.interestRadius + 5 || b.rect.x1 < precinct.x - RULES.interestRadius - 5)!;
  assert.equal(inspect(remote.lot), null);
  for (const id of [-1, 0.5, w.city.lots.length, w.city.lots.find(l => !l.building)!.id]) assert.equal(inspect(id), null);
  const church = w.city.fixtures.find(f => FIXTURES[f.spec].buildingName === 'Church');
  if (church) {
    assert(church.lot !== undefined);
    Object.assign(me.body, { x: church.x, y: church.y });
    assert.equal(inspect(church.lot)!.title, 'Church');
  }
  const npc = spawnPed(w, pedWith('civilian'), precinct.x, precinct.y);
  pl.sent.set(npc.id, [npc.id]);
  room.onMessage(pl, { t: 'inspect', id: npc.id });
  const response = responses.pop();
  assert.equal(response?.kind, 'entity');
  assert(response?.info?.rows.some(([label]) => label === 'Activity'));
  console.log('Building selection, cutaways, click depth, census, ownership, counter hours and station shifts passed.');
} finally { rmSync(dir, { recursive: true, force: true }); }
