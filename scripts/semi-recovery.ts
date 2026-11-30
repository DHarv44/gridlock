import { offset } from '../src/server/game/ai/wheelLift';
import { unhitch } from '../src/server/game/systems/hitching';
import assert from 'node:assert/strict';
import { World } from '../src/server/game/world';
import { pedIndex, vehicle, vehicleIndex } from '../src/shared/packs';
import { ResidentPool } from '../src/server/game/residentPool';
import { HouseholdParking } from '../src/server/game/householdParking';
import { createCensus } from '../src/server/game/census';
import { footDestination } from '../src/server/game/ai/commute';
import { updateAi } from '../src/server/game/ai/brain';
import { rectContains } from '../src/shared/math';
import { BTN, Mode } from '../src/shared/protocol';
import { hitchOffset, trailerCentre } from '../src/shared/sim/physics';
import { heavyImpound, impound } from '../src/shared/world/impound';
import { spawnVehicle, removeVehicle, spawnPed, seatPed } from '../src/server/game/factory';
import { mayEnter, obstructedTurn } from '../src/server/game/ai/junctions';
import { driveTo } from '../src/server/game/ai/driving';
import { processPlayers } from '../src/server/game/systems/players';
import type { Player } from '../src/server/game/entities';
import { activeTow, towStatus, updateTowing, recoveryMarker } from '../src/server/game/systems/towing';
import { updateVehicles, updateNpcPeds } from '../src/server/game/systems/movement';
import { resolveContacts } from '../src/server/game/systems/contacts';
import { updateTrailers } from '../src/server/game/systems/trailers';

const dt = 1/30;
{
  const w = new World(1337), yard = heavyImpound(w.city)!;
  const n = w.map.nearestNode(yard.x+160,yard.y-80);
  const rig = spawnVehicle(w,vehicleIndex('semi'),n.x,n.y,0,3,{owner:'player:test'});
  const driver = spawnPed(w,pedIndex('civilian'),n.x,n.y);
  const player = {id:1,pid:driver.id,ownerKey:'test',queue:[],send:()=>{},mode:Mode.Driver,bustT:0} as unknown as Player;
  w.players.set(1,player); driver.player = player; seatPed(w,driver,rig,0);
  const press = () => {player.queue.push([1,0,0,0,0,0,BTN.hitch,-1]); processPlayers(w,dt);};
  rig.body.vx=4; press(); assert.equal(rig.spec.id,'semi');
  rig.body.vx=0; rig.trailer=0.18;
  const centre = trailerCentre(rig.body,rig.spec,rig.trailer);
  press();
  const trailer = [...w.vehicles.values()].find(v => v.spec.hitchAs)!;
  assert.equal(rig.spec.id,'semi_cab'); assert.deepEqual([trailer.body.x,trailer.body.y],[centre.x,centre.y]);
  assert.equal(w.registry.get(trailer)?.owner,'player:test');
  const detached = new World(w.seed); detached.registry.load(structuredClone(w.registry.save()));
  assert.equal(detached.registry.find(rig.vin)?.model,'semi_cab');
  assert.deepEqual(detached.registry.find(trailer.vin)?.at,centre);
  const x = rig.body.x; rig.body.x += 9; press(); assert.equal(rig.spec.id,'semi_cab');
  rig.body.x=x; rig.body.angle=Math.PI; press(); assert.equal(rig.spec.id,'semi_cab');
  const pin = offset(trailer.body,trailer.spec.length/2);
  const lineUp = (yaw: number, gap: number, side: number) => {
    const angle = trailer.body.angle + yaw*Math.PI/180;
    const start = offset(pin,gap);
    const plate = {x:start.x-side*Math.sin(pin.angle),y:start.y+side*Math.cos(pin.angle),angle};
    Object.assign(rig.body,offset(plate,hitchOffset(vehicle('semi'))));
  };
  for (const [yaw,gap,side] of [[65,0,0],[0,0,1.8],[0,4,0]]) {
    lineUp(yaw,gap,side); press(); assert.equal(rig.spec.id,'semi_cab');
  }
  for (const yaw of [-32,32]) {
    lineUp(yaw,2.6,Math.sign(yaw)*1.1); press(); assert.equal(rig.spec.id,'semi');
    assert.equal(rig.trailer,trailer.body.angle);
    press(); assert.equal(rig.spec.id,'semi_cab');
  }
  Object.assign(rig.body,{x,y:n.y});
  rig.body.angle=0; press(); assert.equal(rig.spec.id,'semi');
  assert.equal(w.vehicles.size,1); assert.equal(w.registry.get(rig)?.freight?.vin,trailer.vin);
  const saved = new World(w.seed); saved.registry.load(structuredClone(w.registry.save()));
  const r = saved.registry.find(rig.vin)!; assert.equal(r.freight?.vin,trailer.vin); assert(!saved.registry.find(trailer.vin));
  press(); const again=[...w.vehicles.values()].find(v => v.spec.hitchAs)!;
  assert.equal(again.vin,trailer.vin); assert.equal(rig.seats[0],driver.id);
  // Another compatible cab can collect it. The trailer keeps its own title
  // and condition when carried by a differently owned vehicle.
  rig.body.x += 18;
  const replacement=spawnVehicle(w,vehicleIndex('semi_cab'),x,n.y,0,7,{owner:'house:8'});
  seatPed(w,driver,replacement,0);
  again.hp=377;
  press(); assert.equal(replacement.spec.id,'semi');
  assert.equal(w.registry.get(replacement)?.freight?.owner,'player:test');
  press();
  const released=w.registry.find(trailer.vin)!;
  assert.equal(released.hp,377); assert.equal(released.owner,'player:test');
}
console.log('Player Hitch control preserves both VINs through detachment, coupling and reload.');

// One open bay can take a loose trailer, but cannot start a two-piece rig call.
{
  const w = new World(1337), yard = heavyImpound(w.city)!;
  for (const bay of yard.longBays.slice(0,-1)) {
    const p = bay.pose;
    const parked = spawnVehicle(w,vehicleIndex('bus'),p.x,p.y,p.angle,2,{owner:'test:parked'});
    const r = w.registry.get(parked)!;
    assert(w.registry.parkHousehold(r,bay.spaces[0]));
    r.impoundBay = bay.spaces[0];
  }
  const a = w.map.nearestNode(yard.x+80,yard.y-80), b = w.map.nearestNode(yard.x-80,yard.y+80);
  const rig = spawnVehicle(w,vehicleIndex('semi'),a.x,a.y,0,1,{owner:'test:cab'});
  const loose = spawnVehicle(w,vehicleIndex('semi_trailer'),b.x,b.y,0,1,{owner:'test:trailer'});
  for (let tick=0;tick<26;tick++) { w.time=tick; w.rebuildHashes(); updateTowing(w,dt); }
  assert.equal(rig.spec.id,'semi');
  assert.equal(w.registry.get(rig)?.towReservation,undefined);
  assert.equal(w.registry.get(rig)?.trailerBay,undefined);
  assert.equal(w.registry.get(loose)?.towReservation,yard.bays.at(-1));
}

// An inaccessible reserved trailer must not monopolize the tractor. The other
// unit clears the abandoned bobtail before attending an unrelated intact rig.
{
  const w = new World(1337), yard = heavyImpound(w.city)!;
  const a = w.map.nearestNode(yard.x+90,yard.y+80), b = w.map.nearestNode(yard.x-80,yard.y+80);
  const other = spawnVehicle(w,vehicleIndex('semi'),b.x,b.y,0,1,{owner:'test:other'});
  const cab = spawnVehicle(w,vehicleIndex('semi'),a.x,a.y,0,1,{owner:'test:cab'});
  const blocked = unhitch(w,cab), reserved = w.registry.get(blocked)!;
  w.registry.reserveTow(reserved,yard.bays[0]);
  const free = spawnVehicle(w,vehicleIndex('semi_trailer'),a.x+25,a.y,0,1,{owner:'test:loose'});
  for (let tick=0; tick<=24; tick++) { w.time=tick; w.rebuildHashes(); updateTowing(w,dt); }
  assert.equal(reserved.towReservation,yard.bays[0]);
  assert.equal(w.registry.get(other)!.towReservation,undefined);
  assert(w.registry.get(cab)!.towReservation !== undefined && w.registry.get(free)!.towReservation !== undefined);
}

// Two separate calls across town. A trailer lies diagonally across an Ironworks
// junction, and the second rig has a stationary sedan behind it by Gas & Go.
{
  const w = new World(1337);
  const junction=w.map.nearestNode(1699,454), road=w.map.nearestSegment(1906,752).seg;
  const rig=spawnVehicle(w,vehicleIndex('semi'),1900,road.y0+road.width/2-1,0.08,3,{owner:'test:rig'});
  rig.trailer=0.12;
  const loose=spawnVehicle(w,vehicleIndex('semi_trailer'),junction.x-0.8,junction.y+3,-1.89,1,{owner:'test:loose'});
  for (const [type,x,y,angle] of [
    ['boxtruck',junction.x-1.7,junction.y-junction.wh/2-4.5,Math.PI/2],
    ['suv',junction.x-4.8,junction.y-junction.wh/2-4.5,Math.PI/2],
    ['sedan',rig.body.x-22,road.y0+1.8,0],
  ] as const) {
    const car=spawnVehicle(w,vehicleIndex(type),x,y,angle);
    seatPed(w,spawnPed(w,pedIndex('civilian'),x,y),car,0);
  }
  const cab=w.registry.get(rig)!, first=w.registry.get(loose)!;
  const states=new Set<string>();
  for (let i=0; i<30*750; i++) {
    if (i===180) removeVehicle(w,loose,true); // player leaves before dispatch
    w.time+=dt; w.rebuildHashes(); updateTowing(w,dt);
    const marker=recoveryMarker(w,'tractor')!;
    const shunter=[...w.vehicles.values()].find(v=>v.spec.id==='yardtractor')!;
    assert.deepEqual([marker.x,marker.y],[shunter.body.x,shunter.body.y]);
    states.add(marker.state);
    if (cab.recoveryMate && !cab.slot) assert(rig.towedBy,'keep the truck intact until hooked');
    updateVehicles(w,dt); updateTrailers(w,dt); w.rebuildHashes(); resolveContacts(w);
    if (first.slot && cab.slot && cab.recoveryMate && w.registry.find(cab.recoveryMate)?.slot && marker.state==='standby') break;
  }
  assert(first.slot && cab.slot && cab.recoveryMate && w.registry.find(cab.recoveryMate)?.slot,[first.slot,cab.slot,cab.recoveryMate && w.registry.find(cab.recoveryMate)?.slot,towStatus(w,true),towStatus(w,true,true)].join(' | '));
  assert.equal(new Set([first.slot,cab.slot,w.registry.find(cab.recoveryMate)!.slot]).size,3);
  assert.deepEqual(states,new Set(['standby','responding','hauling','returning']));
  console.log('Recovered the offscreen trailer and the curbside rig into three bays with both units tracked.');
}

const w = new World(1337), yard=heavyImpound(w.city)!, regular=impound(w.city)!;
assert.equal(yard.bays.length,4);
for(const bay of yard.longBays.slice(0,2)) {
  const p=bay.pose,v=spawnVehicle(w,vehicleIndex('bus'),p.x,p.y,p.angle,2,{owner:'test:parked'});
  assert(w.registry.parkHousehold(w.registry.get(v)!,bay.spaces[0]));
  w.registry.get(v)!.impoundBay=bay.spaces[0];
}
const n = w.city.nodes.filter(n => n.segs.length===4 && n.stopAxis==='all' && !n.lights)
  .sort((a,b)=>Math.hypot(a.x-yard.x,a.y-yard.y)-Math.hypot(b.x-yard.x,b.y-yard.y))[0];
const census = createCensus(w.city,w.seed);
const home = census.households.reduce((a,b) => {
  const distance=(id:number) => { const p=footDestination(w,id).entrance; return Math.hypot(p.x-yard.x,p.y-yard.y); };
  return distance(a.lot)<distance(b.lot) ? a : b;
});
const rig = spawnVehicle(w,vehicleIndex('semi'),n.x,n.y,0,2,{owner:'house:'+home.id});
const smallNode = w.map.nearestNode(regular.x+160,regular.y-80);
const small=spawnVehicle(w,vehicleIndex('suv'),smallNode.x,smallNode.y,0.67,1,{owner:'test:flatbed'});
const cab = w.registry.get(rig)!;
const crossing = spawnVehicle(w,vehicleIndex('taxi'),n.x-1.8,n.y-23,Math.PI/2,2,{publicService:true});
const motorist = spawnPed(w,pedIndex('civilian'),crossing.body.x,crossing.body.y);
seatPed(w,motorist,crossing,0);
let passed = false, waited = false, admitted = false;
let checkpoint: ReturnType<typeof w.registry.save> | undefined;
let separate = '', twoClaims = false, concurrent = false, cabTowed = false, freightTowed = false;
for(let i=0;i<30*700;i++) {
  w.time+=dt; w.rebuildHashes();
  const route = [{x:n.x-1.8,y:n.y+10}];
  admitted ||= !obstructedTurn(w,crossing,n,route,true) && mayEnter(w,crossing,n,'v',route[0],false,route);
  if (admitted) driveTo(w,crossing,motorist,n.x-1.8,n.y+38,dt,{ram:false,speed:5,stopAt:1});
  else { waited=true; crossing.ctl.handbrake=true; }
  if (crossing.body.y > n.y+12) passed = true;
  updateTowing(w,dt); updateVehicles(w,dt); updateTrailers(w,dt); w.rebuildHashes(); resolveContacts(w);
  concurrent ||= !!activeTow(w) && !!activeTow(w,true);
  if (!twoClaims && cab.trailerBay!==undefined) {
    assert(cab.towReservation!==undefined && cab.towReservation!==cab.trailerBay);
    const reload=new World(w.seed); reload.registry.load(structuredClone(w.registry.save())); updateTowing(reload,dt);
    assert.equal(reload.registry.find(cab.vin)?.trailerBay,cab.trailerBay);
    twoClaims=true;
  }
  if (!separate && cab.recoveryMate) assert(rig.towedBy, 'rig splits only when the wheel lift has its cab');
  separate ||= cab.recoveryMate ?? '';
  const trailer = separate && w.registry.liveVehicle(separate);
  cabTowed ||= !!rig.towedBy;
  if (!checkpoint && rig.towedBy && cab.impoundBay!==undefined && separate) checkpoint=structuredClone(w.registry.save());
  freightTowed ||= !!trailer && !!trailer.towedBy && w.vehicles.get(trailer.towedBy)?.spec.id==='yardtractor';
  if (cab.slot && separate && w.registry.find(separate)?.slot && w.registry.get(small)?.slot) break;
}
assert(twoClaims && concurrent && cabTowed && freightTowed,'both units collect their part and the flatbed also dispatches');
assert(waited && passed,'waiting traffic crosses the reopened intersection');
assert(cab.slot && separate && w.registry.find(separate)?.slot && w.registry.get(small)?.slot,'all three deliveries complete');
assert(checkpoint);
const restart = new World(w.seed);
restart.registry.load(checkpoint);
const savedCab=restart.registry.find(cab.vin)!, savedTrailer=restart.registry.find(separate)!;
assert(savedCab.towReservation!==undefined && savedTrailer.towReservation!==undefined);
assert.notEqual(savedCab.towReservation,savedTrailer.towReservation);
assert.equal(savedCab.recoveryMate,savedTrailer.vin);
assert.deepEqual(savedTrailer.at,checkpoint.find(r=>r.vin===savedTrailer.vin)!.at);
updateTowing(restart,dt);
assert(activeTow(restart,true),'an interrupted rig call resumes after loading');
console.log('Abandoned rig cleared a four-way stop, with cab, trailer and flatbed load delivered to separate bays.');

const pool = new ResidentPool(w,census,new HouseholdParking(w,census));
let reunited=false, returned=false;
for(let i=0; i<30*400; i++) {
  w.time+=dt; w.rebuildHashes();
  if(i%15===0) pool.update();
  updateAi(w,dt); updateNpcPeds(w,dt); updateTowing(w,dt); updateVehicles(w,dt); updateTrailers(w,dt);
  w.rebuildHashes(); resolveContacts(w);
  const member=w.peds.get(rig.seats[0])?.resident;
  reunited ||= member?.household===home.id && cab.freight?.vin===separate;
  const t = trailerCentre(rig.body,rig.spec,rig.trailer);
  if (reunited && !rectContains(w.city.lots[yard.lot].rect,t.x,t.y) && w.map.onRoad(t.x,t.y) && w.map.onRoad(rig.body.x,rig.body.y)) {returned=true;break;}
}
assert(reunited && returned,'household member re-hitches the same trailer and both clear the yard');
console.log('Household driver reunited the same two VINs and drove the rig out.');
