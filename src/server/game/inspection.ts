import { impoundAt } from '../../shared/world/impound';
import { towActivity } from './systems/towing';
import { DISTRICTS, SERVICES, VEHICLES } from '../../shared/packs';
import type { Inspection } from '../../shared/protocol';
import type { Census, Household } from './census';
import type { Ped, TaskName } from './entities';
import type { World } from './world';

const tasks: Record<TaskName, string> = {
  wander: 'Walking', stand: 'Standing', guard: 'On guard', flee: 'Fleeing', attack: 'Fighting',
  arrest: 'Making an arrest', drive: 'Driving', pursue: 'In pursuit', respond: 'Responding to a call',
  revive: 'Treating a patient', extinguish: 'Fighting a fire', return: 'Returning to a vehicle',
  cower: 'Taking cover', surrender: 'Surrendering', chat: 'Talking', none: 'Idle',
};

function activity(w: World, p: Ped): string {
  if (p.dead) return 'Deceased';
  if (p.down > 0) return 'Down';
  const v = w.vehicles.get(p.vehicle);
  if (v && p.seat > 0) return 'Riding as a passenger';
  if (v?.recoveryDriver === p.id) return towActivity(w, v);
  if (p.duty && p.ai?.task === 'drive' && v?.serviceGoal) return v.serviceGoal.returning ? 'Returning to station' : 'Patrolling precinct beat';
  if (p.duty && p.ai?.task === 'stand') return p.duty === 'desk' ? 'Staffing the precinct desk' : 'On guard';
  if (p.resident?.job?.role === 'clerk' && p.ai?.task === 'stand' && p.ai.post) return 'Working the counter';
  if (p.ai && p.ai.task !== 'wander' && p.ai.task !== 'drive') return tasks[p.ai.task];
  if (v?.feeder && v.feeder.dwell > 0) return 'At a bus stop';
  if (v?.departureBay !== undefined) return 'Pulling out of a parking space';
  if (v?.parkingTarget) return 'Parking';
  if (v) {
    const drive = p.ai?.drive;
    if (drive?.stoppedSince !== undefined && Math.hypot(v.body.vx, v.body.vy) < 0.5) {
      if (drive.why === 'light') return 'Waiting at a traffic light';
      if (drive.why === 'ped') return 'Waiting for a pedestrian';
      return 'Waiting in traffic';
    }
    return 'Driving';
  }
  if (p.collectingVin) return p.commute?.urgentPickup ? 'Collecting a vehicle from the heavy recovery yard' : 'Collecting a vehicle';
  if (p.resident?.job?.role === 'clerk') {
    if (p.arrivedAt === p.resident.job.lot) return 'Waiting for shift';
    if (p.arrivedAt !== undefined) return 'At home';
    if (p.commute && p.commute.lot !== p.resident.job.lot) return 'Walking home';
  }
  if (p.arrivedAt !== undefined) return p.arrivedAt === p.resident?.job?.lot ? 'At work' : 'At destination';
  if (p.railTrip || p.busTrip) return p.railTrip ? 'Taking the train' : 'Taking the bus';
  if (p.commute) return p.commute.lot === p.resident?.job?.lot ? 'Walking to work' : 'Walking to destination';
  return p.ai ? tasks[p.ai.task] : 'Idle';
}

function address(w: World, id: number): string {
  const lot = w.city.lots[id];
  if (!lot) return 'Unknown';
  const district = DISTRICTS[w.city.blocks[lot.block].district]?.name;
  const site = w.city.services.find(s => s.lot === id);
  const yard = impoundAt(w.city,id);
  const place = site?.name ?? (yard ? (yard.tractorStand ? 'Heavy recovery yard' : 'Vehicle impound') : undefined) ?? lot.name ?? (lot.service === undefined ? undefined : SERVICES[lot.service]?.name);
  return [place, district, 'Lot ' + id].filter(Boolean).join(', ');
}

function householdRows(w: World, census: Census, house: Household, person?: number): Inspection['rows'] {
  const family = census.residents.filter(r => r.household === house.id && r.id !== person)
    .map(r => (r.identity?.name ?? 'Unknown') + (r.deceased ? ' (deceased)' : ''));
  const vehicles = Array.from(w.registry.owned('house:' + house.id) ?? [], car =>
    VEHICLES.find(model => model.id === car.model)?.name ?? car.model);
  return [
    ['Family', family.join(', ') || 'No other household members'],
    ['Home', address(w, house.lot) + ', unit ' + house.unit],
    ['Household vehicles', vehicles.join(', ') || 'None'],
  ];
}

function personRows(w: World, census: Census, p: Ped): Inspection['rows'] {
  const r = p.resident, house = r && census.households[r.household - 1];
  const gender = r?.identity?.gender ?? p.npcGender;
  const job = r?.job;
  const towOperator = w.vehicles.get(p.vehicle)?.recoveryDriver === p.id;
  const clock = (minute: number) => String(Math.floor(minute / 60) % 24).padStart(2,'0') + ':' + String(minute % 60).padStart(2,'0');
  return [
    ['Activity', activity(w, p)],
    ['Gender', gender === 'male' ? 'Male' : gender === 'female' ? 'Female' : 'Unknown'],
    ['Job', job ? (job.title ? job.title + ' · ' : job.role === 'clerk' ? 'Clerk · ' : '') + address(w, job.lot) + ' · ' + clock(job.start) + '–' + clock(job.start + job.duration)
      : towOperator ? 'Tow operator' : r ? 'No assigned job' : p.spec.name],
    ...(house ? householdRows(w, census, house, r.id) : [['Family', 'Unknown'], ['Home', 'Unknown'], ['Household vehicles', 'Unknown']] as Inspection['rows']),
  ];
}

export function inspectEntity(w: World, census: Census, id: number): Inspection | null {
  const p = w.peds.get(id);
  if (p) return p.player ? null : { title: p.npcName ?? p.spec.name, rows: personRows(w, census, p) };
  const v = w.vehicles.get(id);
  if (!v) return null;
  const reg = w.registry.get(v), driver = w.peds.get(v.seats[0]);
  const house = reg?.owner.startsWith('house:') ? census.households[Number(reg.owner.slice(6)) - 1] : undefined;
  const owner = v.stationLot !== undefined ? address(w,v.stationLot) : v.recoveryDriver ? (v.spec.id !== 'towtruck' ? 'Heavy recovery yard' : 'Vehicle impound') : house ? (house.surname ?? 'Resident') + ' household' :
    reg?.owner.startsWith('player:') ? 'Player-owned' : 'No recorded owner';
  const rows: Inspection['rows'] = [['Owner', owner], ['Driver', driver?.player?.name ?? driver?.npcName ?? (driver ? driver.spec.name : 'Unoccupied')]];
  if (driver && !driver.player) rows.push(...personRows(w, census, driver));
  else {
    rows.push(['Activity', v.wrecked ? 'Wrecked' : v.towedBy ? 'Being towed' : driver ? 'Player driving' :
      reg?.impoundBay !== undefined ? 'Impounded' : v.spot >= 0 || reg?.slot ? 'Parked' : 'Unoccupied']);
    if (house) rows.push(...householdRows(w, census, house));
  }
  return { title: v.spec.name, rows };
}
