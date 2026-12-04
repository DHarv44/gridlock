import assert from 'node:assert/strict';
import { World } from '../src/server/game/world';
import { heavyImpound, impound } from '../src/shared/world/impound';
import { pedIndex, vehicleIndex } from '../src/shared/packs';
import { seatPed, spawnPed, spawnVehicle } from '../src/server/game/factory';
import { activeTow, recoveryMarker, towStatus, updateTowing } from '../src/server/game/systems/towing';
import { updateVehicles, updateNpcPeds } from '../src/server/game/systems/movement';
import { resolveContacts } from '../src/server/game/systems/contacts';
import { ResidentPool } from '../src/server/game/residentPool';
import { HouseholdParking } from '../src/server/game/householdParking';
import { createCensus } from '../src/server/game/census';
import { RETIRE } from '../src/server/game/families';
import { footDestination } from '../src/server/game/ai/commute';
import { updateAi } from '../src/server/game/ai/brain';
import { heavyHome, heavyRecovery, type HeavyRecovery } from '../src/server/game/systems/heavyRecovery';
import { forkDistance, offset } from '../src/server/game/ai/wheelLift';
import { towAxle } from '../src/shared/sim/wheelLift';
import { laneOf } from '../src/server/game/ai/route';
import { obbVsObb } from '../src/shared/sim/dynamic';
import { rectContains } from '../src/shared/math';
import { cancelDeparture, reserveTowCorner, yieldToFlatbed } from '../src/server/game/ai/manoeuvres';
import { buildSnapshot } from '../src/server/game/systems/snapshot';
import type { Player } from '../src/server/game/entities';
import { drawTow, drawTractor, drawYard } from '../src/client/hud/impoundIcon';

const dt = 1/30;
const w = new World(1337), regular = impound(w.city)!, heavy = heavyImpound(w.city)!;
assert.notEqual(regular.lot,heavy.lot);
assert.equal(new Set([...heavy.reserved,...heavy.longBays.flatMap(b => b.spaces)]).size,13);

// Start with one long bay occupied. Both units must take calls in the same
// dispatch interval, reserve independent bays and finish both round trips.
const first = heavy.longBays[0], second = heavy.longBays[1];
const parked = spawnVehicle(w,vehicleIndex('bus'),first.pose.x,first.pose.y,first.pose.angle,3,{owner:'test:parked'});
assert(w.registry.parkHousehold(w.registry.get(parked)!,first.spaces[0]));
const call = (yard: typeof regular, model: string) => {
  const n = w.map.nearestNode(yard.x+160,yard.y-80);
  return spawnVehicle(w,vehicleIndex(model),n.x,n.y,0.67,3,{owner:'test:'+model});
};
const suv = call(regular,'suv'), bus = call(heavy,'bus');
const small = w.registry.get(suv)!, large = w.registry.get(bus)!;
let loadedYardLookups = 0;
const nearestRoad = w.map.nearestSegment.bind(w.map);
w.map.nearestSegment = (x, y) => {
  if (bus.towedBy && x === heavy.x && y === heavy.y) loadedYardLookups++;
  return nearestRoad(x, y);
};
let dispatched = false, smallHitched = false, largeHitched = false, returned = false;
for (let i=0; i<30*430; i++) {
  w.time += dt; w.rebuildHashes(); updateTowing(w,dt); updateVehicles(w,dt); w.rebuildHashes(); resolveContacts(w);
  const flatbed = activeTow(w), wrecker = activeTow(w,true);
  if (!dispatched && flatbed && wrecker) {
    assert(regular.bays.includes(small.towReservation!));
    assert.equal(large.towReservation,second.spaces[0]);
    assert.equal(flatbed.heavy,false); assert(wrecker.heavy);
    const colors: string[] = [];
    const ctx = new Proxy({} as CanvasRenderingContext2D,{
      get: () => () => {}, set: (_,k,value) => { if (k === 'strokeStyle') colors.push(value); return true; }
    });
    for (const marker of [flatbed,wrecker]) drawTow(ctx,marker,(x,y) => [x,y],true);
    assert.notEqual(colors[0],colors[1]);
    const pins: {x:number; y:number; label:string}[] = [];
    for (const heavyUnit of [false,true]) drawYard(ctx,w.city,(x,y) => [x,y],false,pins,heavyUnit);
    assert.deepEqual(pins.map(p => [p.x,p.y]),[[regular.x,regular.y],[heavy.x,heavy.y]]);
    const observer = {pid:[...w.peds.keys()][0],sent:new Map(),snapCount:0,respect:{}} as Player;
    const snap = buildSnapshot(w,observer);
    assert(snap.t === 's' && snap.you.towTruck?.x === flatbed.x && snap.you.heavyTowTruck?.x === wrecker.x);
    assert(snap.t === 's' && snap.you.yardTractor?.state === 'standby');
    drawTractor(ctx,snap.you.yardTractor,(x,y)=>[x,y],false,pins);
    assert.equal(new Set([colors[0],colors[1],colors.at(-1)]).size,3);
    assert.deepEqual(pins.at(-1),{x:heavy.tractorStand!.x,y:heavy.tractorStand!.y,label:'Yard tractor — on standby'});
    const reload = new World(w.seed); reload.registry.load(structuredClone(w.registry.save()));
    updateTowing(reload,dt);
    assert(activeTow(reload) && activeTow(reload,true), 'both pending jobs resume after reload');
    dispatched = true;
  }
  smallHitched ||= !!suv.towedBy; largeHitched ||= !!bus.towedBy;
  if (small.slot && large.slot && !flatbed && !wrecker && towStatus(w).includes('standing by') && towStatus(w,true).includes('standing by')) {
    returned = true; break;
  }
}
w.map.nearestSegment = nearestRoad;
assert.equal(loadedYardLookups, 1, 'locate the assigned yard once while hauling the bus');
assert(dispatched && smallHitched && largeHitched && returned,[towStatus(w),towStatus(w,true)].join(' / '));
assert.equal(large.impoundBay,second.spaces[0]); assert.deepEqual(large.parkingSpaces,second.spaces);
assert.equal(w.registry.atSlot('parking:'+first.spaces[0])?.vin,parked.vin);
console.log('Simultaneous flatbed and heavy calls delivered, both trucks back at their own yards.');

// The regular claim appears first in the registry. With one eligible family
// member the just-delivered heavy vehicle gets that driver on the next urgent scan.
const scene = new World(1337), census = createCensus(scene.city,scene.seed);
// A retiree: home on a weekday morning (the town's working adults are all employed, many across town).
const retiree = (r: (typeof census.residents)[number]) => !r.deceased && (r.age ?? 30) >= RETIRE;
const retired = new Set(census.residents.filter(retiree).map(r => r.household));
const home = census.households.filter(h => retired.has(h.id)).reduce((best,h) => {
  const distance = (lot: number) => { const p=footDestination(scene,lot).entrance; return Math.hypot(p.x-heavy.x,p.y-heavy.y); };
  return distance(h.lot) < distance(best.lot) ? h : best;
});
const member = census.residents.find(r => r.household === home.id && retiree(r))!;
for (const r of census.residents) if (r.household === home.id && r !== member) r.deceased = true;
const owner = 'house:'+home.id;
function impounded(model: string, bay: number, p: {x:number;y:number;angle:number}) {
  const car = spawnVehicle(scene,vehicleIndex(model),p.x,p.y,p.angle,3,{owner});
  const r = scene.registry.get(car)!;
  assert(scene.registry.parkHousehold(r,bay,p.angle));
  car.spot = bay; r.impoundBay = bay;
  return car;
}
const reg = impounded('sedan',regular.bays[0],scene.city.parking[regular.bays[0]]);
const oversize = impounded('bus',first.spaces[0],first.pose);
const pool = new ResidentPool(scene,census,new HouseholdParking(scene,census));
pool.update();
assert.equal(member.pickupVin,oversize.vin);
assert([...scene.peds.values()].find(p => p.collectingVin === oversize.vin)?.commute?.urgentPickup);
let collected = false, exited = false;
for (let i=0; i<30*360; i++) {
  scene.time += dt; scene.rebuildHashes();
  if (i%15 === 0) pool.update();
  updateAi(scene,dt); updateNpcPeds(scene,dt); updateTowing(scene,dt);
  updateVehicles(scene,dt); scene.rebuildHashes(); resolveContacts(scene);
  collected ||= scene.peds.get(oversize.seats[0])?.resident === member;
  if (collected && !rectContains(scene.city.lots[heavy.lot].rect,oversize.body.x,oversize.body.y) && scene.map.onRoad(oversize.body.x,oversize.body.y)) {
    exited = true; break;
  }
}
assert(collected && exited,'owner walks to the bus and drives it out of the heavy yard');
assert.equal(scene.registry.get(oversize)?.impoundBay,undefined);
assert.equal(scene.registry.get(reg)?.impoundBay,regular.bays[0]);
console.log('Owner prioritised the heavy bay, collected the original bus and drove onto the street.');

// Before the split the shared yard used one four-stall run in the second row.
// Old impounds, a pending heavy call and a resident parked at the new depot
// must all keep their VIN without sharing a bay or blocking the wrecker stand.
const oldRows = w.city.parking.flatMap((p,i) => p.lot === regular.lot ? [i] : []);
const oldBay = oldRows[(oldRows.length/2-7)*2+1];
const historic = structuredClone(large);
historic.slot = 'parking:'+oldBay; historic.impoundBay = oldBay;
historic.parkingSpaces = [oldBay,oldBay+2,oldBay+4,oldBay+6];
historic.taken = historic.reported = true;
const pending = structuredClone(large);
pending.vin = 'pending-heavy'; pending.towReservation = oldBay;
delete pending.slot; delete pending.parkingSpaces; delete pending.impoundBay;
const neighbour = structuredClone(small);
const converted = heavy.reserved[1], oldSpot = w.city.parking[converted];
neighbour.slot = 'parking:'+converted; neighbour.at = neighbour.parked = {x:oldSpot.x,y:oldSpot.y};
delete neighbour.impoundBay;
const restored = new World(w.seed);
const previousParkers = heavy.bays.map(i => {
  const r = structuredClone(neighbour), p = w.city.parking[i];
  r.vin = 'previous-parker-'+i; r.slot = 'parking:'+i;
  r.at = r.parked = {x:p.x, y:p.y}; return r;
});
restored.registry.load([historic, pending, neighbour, ...previousParkers]);
assert(heavy.bays.includes(historic.impoundBay!) && historic.reported && historic.taken);
assert(heavy.bays.includes(pending.towReservation!) && pending.towReservation !== historic.impoundBay);
assert.deepEqual(restored.registry.atSlot(historic.slot!)?.parkingSpaces,heavy.longBays[0].spaces);
assert(neighbour.slot && w.city.parking[Number(neighbour.slot.slice(8))].lot !== heavy.lot);
assert.equal(restored.registry.atSlot('parking:'+converted),undefined);
for (const r of previousParkers) assert(r.slot && w.city.parking[Number(r.slot.slice(8))].lot !== heavy.lot);
for (const r of [historic,pending,neighbour]) assert.equal(restored.registry.find(r.vin)?.owner,r.owner);
console.log('Shared-yard save migrated with both heavy claims and the existing resident vehicle preserved.');

// Publishing the second truck's corner must not release traffic across the first truck's turn.
const trucks = [...w.vehicles.values()].filter(v => v.recoveryDriver);
for (const v of trucks) reserveTowCorner(w,v,[{x:v.body.x+16,y:v.body.y}]);
for (const v of trucks) {
  const other = spawnVehicle(w,vehicleIndex('sedan'),v.body.x+10,v.body.y-9,Math.PI/2);
  assert(Number.isFinite(yieldToFlatbed(w,other,[{x:other.body.x,y:v.body.y+6}])));
}

// On a narrow frontage the rear-hooked bus starts alongside its bay. The cab
// needs to line up farther back before it can pull the bus into the near row.
{
  const w = new World(1), yard = heavyImpound(w.city)!;
  const [occupied, target] = yard.longBays;
  const parked = spawnVehicle(w,vehicleIndex('bus'),occupied.pose.x,occupied.pose.y,occupied.pose.angle);
  const road = w.map.nearestSegment(yard.x,yard.y).seg;
  const lane = laneOf(w,road,(road.axis === 'h' ? -yard.fy : yard.fx) > 0 ? 1 : -1,road.lanes-1);
  const start = {x: lane.hx ? yard.x : lane.sx, y: lane.hy ? yard.y : lane.sy, angle: Math.atan2(lane.hy,lane.hx)};
  const cab = offset(start,-12), truck = spawnVehicle(w,vehicleIndex('wrecker'),cab.x,cab.y,cab.angle);
  const driver = spawnPed(w,pedIndex('civilian'),cab.x,cab.y);
  seatPed(w,driver,truck,0); truck.recoveryDriver = driver.id;
  const bus = spawnVehicle(w,vehicleIndex('bus'),0,0,cab.angle+Math.PI);
  const fork = offset(cab,-forkDistance(truck,bus,-1));
  Object.assign(bus.body,offset({...fork, angle:bus.body.angle},-towAxle(bus.spec,-1)));
  truck.wheelLoad = bus.id; bus.towedBy = truck.id; bus.liftedEnd = -1; bus.body.alt = 0.32;
  const job: HeavyRecovery = {phase:'haul',end:-1,elapsed:0};
  let delivered = false, home = false;
  for (let i=0; i<30*90 && !home; i++) {
    w.time += dt; w.rebuildHashes();
    if (!delivered) {
      delivered = heavyRecovery(w,yard,truck,bus,driver,job,dt,0,target.pose);
      if (delivered) { delete bus.towedBy; delete bus.liftedEnd; }
    } else home = heavyHome(w,yard,truck,driver,dt);
    updateVehicles(w,dt); w.rebuildHashes(); resolveContacts(w);
  }
  assert(delivered && home);
  assert(Math.hypot(bus.body.x-target.pose.x,bus.body.y-target.pose.y)<0.1);
  assert(Math.hypot(parked.body.x-occupied.pose.x,parked.body.y-occupied.pose.y)<0.1);
}

// Both calls are canceled across town. The wrecker faces a stopped sedan
// at an angle and the flatbed has vehicles at its nose and beside the bed.
{
 const w=new World(1337), regular=impound(w.city)!, heavy=heavyImpound(w.city)!;
 const a=w.map.nearestNode(regular.x+100,regular.y-100), b=w.map.nearestNode(heavy.x+100,heavy.y-100);
 const suv=spawnVehicle(w,vehicleIndex('suv'),a.x,a.y,0,1,{owner:'test:suv'});
 const bus=spawnVehicle(w,vehicleIndex('bus'),b.x,b.y,0,1,{owner:'test:bus'});
 for(let t=0;t<=24;t++) {w.time=t;w.rebuildHashes();updateTowing(w,dt);}
 const flat=[...w.vehicles.values()].find(v=>v.spec.id==='towtruck')!;
 const wheel=[...w.vehicles.values()].find(v=>v.spec.id==='wrecker')!;
 assert(recoveryMarker(w,'regular')?.state==='responding' && recoveryMarker(w,'heavy')?.state==='responding');
 const road=w.map.nearestSegment(1574,807).seg;
 assert.equal(road.axis,'v');
 const x=road.x0,y=(road.y0+road.y1)/2;
 Object.assign(wheel.body,{x:x-road.width/2+1.2,y,angle:1.10});
 Object.assign(flat.body,{x:x+road.width/2,y:y-1,angle:-Math.PI/2});
 spawnVehicle(w,vehicleIndex('sedan'),wheel.body.x,y+wheel.spec.length/2+2.4,-Math.PI/2);
 spawnVehicle(w,vehicleIndex('boxtruck'),flat.body.x+(flat.spec.width+2.5)/2+0.12,y+2,-Math.PI/2);
 spawnVehicle(w,vehicleIndex('sedan'),flat.body.x-0.6,flat.body.y-flat.spec.length/2-2.5,-Math.PI/2);
 for (const target of [suv,bus]) seatPed(w,spawnPed(w,pedIndex('civilian'),target.body.x,target.body.y),target,0);
 const observer={pid:bus.seats[0],sent:new Map(),snapCount:0,respect:{}} as Player;
 let home=false;
 for(let i=0;i<30*400;i++){
  w.time+=dt;w.rebuildHashes();updateTowing(w,dt);
  const f=recoveryMarker(w,'regular')!,h=recoveryMarker(w,'heavy')!;
  if(i===0){const snap=buildSnapshot(w,observer);assert(snap.t==='s' && snap.you.towTruck?.state==='returning' && snap.you.heavyTowTruck?.state==='returning');}
  assert.deepEqual([f.x,f.y,h.x,h.y],[flat.body.x,flat.body.y,wheel.body.x,wheel.body.y]);
  if(f.state==='standby' && h.state==='standby'){home=true;break;}
  updateVehicles(w,dt);w.rebuildHashes();resolveContacts(w);
 }
 assert(home,[towStatus(w),towStatus(w,true)].join(' | '));
 console.log('Both canceled calls remained on the map and returned from the obstructed street.');
}

// Recreate the Bayhaven stop-line and diagonal wrecker poses after both trucks
// have left their yards with real assignments. Run the usual controllers afterward.
{
  const scene = new World(1337);
  const n = scene.map.nearestNode(1209, 850);
  const van = spawnVehicle(scene, vehicleIndex('van'), n.x+182.24, n.y-157.02, -2.12, 3, {owner:'test:van'});
  const ambulance = spawnVehicle(scene, vehicleIndex('ambulance'), n.x-27.55, n.y+14.2, Math.PI/2, 3, {owner:'test:ambulance'});
  const small = scene.registry.get(van)!, large = scene.registry.get(ambulance)!;
  const tick = () => {
    scene.time += dt; scene.rebuildHashes(); updateTowing(scene,dt); updateVehicles(scene,dt);
    scene.rebuildHashes();
  };
  for (let i=0; i<90/dt && !towStatus(scene,true).includes(': approach,'); i++) {
    tick(); resolveContacts(scene);
  }
  const bay = small.towReservation, heavyBay = large.towReservation;
  assert(bay !== undefined && heavyBay !== undefined, 'both units leave with distinct calls');
  const flat = [...scene.vehicles.values()].find(v => v.recoveryDriver && v.spec.id === 'towtruck')!;
  const heavy = [...scene.vehicles.values()].find(v => v.recoveryDriver && v.spec.id === 'wrecker')!;
  for (const [v, dx, dy, angle] of [[flat,-12.42,1.8,0], [heavy,-4.34,0.40,-2.686]] as const) {
    cancelDeparture(v); scene.peds.get(v.seats[0])!.ai!.drive = null;
    Object.assign(v.body,{ x:n.x+dx, y:n.y+dy, angle, vx:0, vy:0, av:0 });
  }
  let yielded = false, cleared = false;
  for (let i=0; i<420/dt && !small.slot; i++) {
    tick();
    if (!cleared) {
      yielded ||= towStatus(scene).includes('blocking entity #'+heavy.id);
      assert.equal(small.towReservation, bay);
      assert.equal(large.towReservation, heavyBay);
      assert(!obbVsObb({...flat.body,hl:flat.spec.length/2,hw:flat.spec.width/2},
        {...heavy.body,hl:heavy.spec.length/2,hw:heavy.spec.width/2}), 'leave room between both wreckers');
      cleared = flat.body.x > n.x + n.wv/2 + flat.spec.length/2;
      if (i > 40/dt) assert(cleared,'clear the junction within 40 seconds');
    }
    resolveContacts(scene);
  }
  assert(yielded && cleared, 'clear the diagonal wrecker after yielding at the stop line');
  assert.equal(small.slot,'parking:'+bay,'deliver the original van into its reserved bay');
  console.log('Both wreckers cleared the standoff and the original van reached its reserved bay.');
}
