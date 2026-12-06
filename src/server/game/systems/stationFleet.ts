// Stations own the units. Dispatch borrows one for a call and returns it before the next assignment.
import { SERVICE_CALLS, VEHICLES, vehicleIndex, type Squad as SquadSpec } from '../../../shared/packs';
import { flies } from '../../../shared/sim/kinds';
import type { Place } from '../../../shared/world/cityTypes';
import { MEDICAL_RADIUS, needsMedic } from '../ai/medicalScene';
import { kerbPose, planRound, runStop } from './deliveryRounds';
import { crewDue, crewRest, crewSpec, crewStep, crewVehicle, crewWedged, startCrew } from './roadCrew';
import { parkingFits } from '../ai/parking';
import { setTask } from '../ai/tasks';
import type { Ped, Squad, Vehicle } from '../entities';
import { BEHAVIOURS } from '../ai/behaviours';
import { removeVehicle, seatPed, spawnVehicle, unseatPed } from '../factory';
import { streamFor, withRng } from '../ownRng';
import type { ServiceRoster, Unit } from '../serviceRoster';
import type { World } from '../world';

type Point = { x: number; y: number };
/** Stranded crew stay on duty while a player is this close (m) or they're busy with these. */
const OUT_OF_SIGHT = 140;
const BUSY = new Set(['pursue', 'attack', 'arrest', 'respond', 'revive', 'extinguish']);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export class StationFleet {
  private stations: Map<number, Place>;
  constructor(private w: World, private staff: ServiceRoster) {
    this.stations = new Map(w.city.services.map(p => [p.lot, p]));
  }

  private pose(at: Point, u: Unit, launching: boolean) {
    const w = this.w, spec = VEHICLES[vehicleIndex(u.model)];
    for (const offset of [0, 12, -12, 24, -24]) {
      const p = kerbPose(w, at, offset);
      if (!launching || parkingFits(w, spec, p)) return p;
    }
  }

  private deploy(u: Unit, at: Point, key: string, player = 0): Squad | undefined {
    const w = this.w, station = this.stations.get(u.lot)!;
    if (u.squad || w.time < (u.retry ?? 0) || !u.posts.every(p => this.staff.readyAt(p, station.x, station.y))) return;
    const parked = u.vehicle && w.vehicles.get(u.vehicle);
    if (!parked && (u.kind === 'medic' || u.kind === 'fire')) return;
    if (parked && (parked.stolenBy || parked.wrecked || parked.burning >= 0 || parked.seats.some(Boolean))) return;
    if (parked && parked.serviceParked === false) return;
    const spot = parked ? parked.body : this.pose(at, u, true);
    if (!spot) return;
    const members: Ped[] = [];
    // Muster the crew together. A failed muster leaves every available seat available for retry.
    for (const post of u.posts) {
      const p = this.staff.take(post, station.x, station.y);
      if (!p) { for (const member of members) this.staff.release(member); return; }
      members.push(p);
    }
    const v = parked || spawnVehicle(w, vehicleIndex(u.model), spot.x, spot.y, spot.angle, -1, { publicService: true });
    delete v.serviceParked; delete v.waitingForCrew;
    if (flies(v.spec)) v.body.alt = 30;
    v.stationLot = u.lot;
    v.persistent = true;
    const sq: Squad = { id: w.id(), key, player, vehicle: v.id, members: members.map(p => p.id) };
    for (const [seat, p] of members.entries()) {
      if (!seat) v.authorizedDriver = p.id;
      seatPed(w, p, v, seat); p.ai!.squad = sq.id; p.ai!.crew = v.id;
      setTask(p, seat ? 'none' : 'drive');
    }
    w.squads.set(sq.id, sq);
    u.vehicle = v.id; u.squad = sq.id; u.deployed = true; u.returning = false;
    return sq;
  }

  dispatch(spec: SquadSpec, key: string, player: number, near: Point, task: (driver: number) => void): Squad | null {
    const type = key === 'medic' || key === 'fire' ? key : 'reserve';
    if (type === 'medic' || type === 'fire') {
      // One on its way home from its last call, crew aboard, turns around for this one: it's out
      // on the road already, nearer than the station and with no crew to muster.
      const homeward = this.staff.units.filter(u => u.kind === type && u.returning && u.squad).map(u => ({ u, sq: this.w.squads.get(u.squad!) }))
        .filter((o): o is { u: Unit; sq: Squad } => !!o.sq && o.sq.members.every(id => { const p = this.w.peds.get(id); return !!p && !p.dead && p.vehicle === o.sq!.vehicle; }))
        .sort((a, b) => distance(this.w.vehicles.get(a.sq.vehicle)!.body, near) - distance(this.w.vehicles.get(b.sq.vehicle)!.body, near));
      // (Only if it's nearer than a station with a unit free to go.)
      const station = Math.min(...this.staff.units.filter(u => u.kind === type && !u.squad).map(u => distance(near, this.stations.get(u.lot)!)));
      const back = homeward[0] && distance(this.w.vehicles.get(homeward[0].sq.vehicle)!.body, near) < station ? homeward[0] : undefined;
      if (back) {
        back.u.returning = false;
        back.sq.key = key; back.sq.player = player;
        const v = this.w.vehicles.get(back.sq.vehicle)!;
        delete v.serviceGoal;
        task(v.seats[0]);
        return back.sq;
      }
      // Out on calls (not those homeward): no more than the call allows at once.
      if (this.staff.units.filter(u => u.kind === type && u.squad && !u.returning).length >= SERVICE_CALLS[type].maxActive) return null;
    }
    const count = Math.min(spec.crew.length, VEHICLES[vehicleIndex(spec.vehicle)].seats);
    if (type === 'reserve') {
      // An on-beat car from the incident's precinct is the first choice for a routine police call.
      const patrols = this.staff.units.filter(u => u.kind === 'patrol' && u.model === spec.vehicle);
      const precinct = patrols.map(u => this.stations.get(u.lot)!).sort((a, b) => distance(a, near) - distance(b, near))[0];
      const available = patrols.filter(u => u.lot === precinct?.lot && !u.returning && u.squad && u.posts.length === count &&
        u.posts.every((p, i) => p.arch === spec.crew[i])).map(u => this.w.squads.get(u.squad!)!)
        .filter(s => !s.player && s.key === 'patrol' && this.staff.canLeaveBeat(s.id) && s.members.every(id => this.w.peds.get(id)?.vehicle === s.vehicle));
      available.sort((a, b) => distance(this.w.vehicles.get(a.vehicle)!.body, near) - distance(this.w.vehicles.get(b.vehicle)!.body, near));
      const sq = available[0];
      if (sq) {
        sq.player = player; sq.key = key; task(this.w.vehicles.get(sq.vehicle)!.seats[0]); return sq;
      }
    }
    const choices = this.staff.units.filter(u => u.kind === type && u.model === spec.vehicle &&
      !u.squad && u.posts.length === count && u.posts.every((p, i) => p.arch === spec.crew[i]));
    choices.sort((a, b) => distance(near, this.stations.get(a.lot)!) - distance(near, this.stations.get(b.lot)!));
    for (const u of choices) {
      const sq = this.deploy(u, this.stations.get(u.lot)!, key, player);
      if (sq) { task(sq.members[0]); return sq; }
    }
    return null;
  }

  private openScene(sq: Squad) {
    const scene = sq.incident, w = this.w;
    if (!scene || scene.expires <= w.time) return false;
    let active = false;
    if (sq.key === 'medic') w.pedsNear(scene.x, scene.y, MEDICAL_RADIUS, p => { if (needsMedic(p)) active = true; });
    if (sq.key === 'fire') {
      for (const f of w.fires.values()) if (f.life > 0 && distance(f, scene) < 25) return true;
      w.vehiclesNear(scene.x, scene.y, 25, v => { if (v.burning >= 0) active = true; });
    }
    return active;
  }

  private standDown(u: Unit, sq: Squad, v: Vehicle | undefined, checkedIn = false) {
    const w = this.w;
    for (const id of sq.members) {
      const p = w.peds.get(id);
      if (!p) continue;
      // Out in the city without their vehicle (stolen, wrecked, burning): still cops, medics,
      // firefighters, on foot in uniform, till nobody's about to see them go off duty.
      if (!checkedIn && !p.dead) this.strand(p);
      else this.staff.release(p);
    }
    // Reserve vehicles, delivery vans and road crews go back into the yard; the rest stay out front.
    const keep = v && !v.wrecked && ((u.kind !== 'reserve' && u.kind !== 'rounds' && u.kind !== 'roads') || v.stolenBy || v.seats.some(Boolean));
    if (v) {
      v.siren = false; v.work = false; delete v.serviceGoal; delete v.waitingForCrew; delete v.crawl;
      v.persistent = !!keep;
      if (keep) v.serviceParked = checkedIn;
      if (!w.peds.get(v.seats[0])?.player) { v.ctl.throttle = 0; v.ctl.handbrake = true; }
      // Reserve vehicles go back into storage at base. Account for a stolen vehicle until it clears.
      if (!keep && !v.wrecked && v.burning < 0 && checkedIn) removeVehicle(w, v);
    }
    w.squads.delete(sq.id);
    delete u.squad;
    if (u.kind === 'rounds') { u.beat = []; delete u.doors; delete u.stopUntil; u.waypoint = 0; }
    if (!keep) delete u.vehicle;
    // A van's loaded for its next round a while before it goes out again.
    const roads = u.kind === 'roads' ? crewSpec(this.stations.get(u.lot)!) : undefined;
    u.returning = false; u.retry = roads ? crewRest(w, u, roads) : w.time + (u.kind === 'rounds' ? 45 : 2);
  }

  /** Crew left on foot when their unit stood down away from the station (ped ids). */
  private stranded = new Set<number>();

  private strand(p: Ped) {
    const w = this.w;
    if (p.vehicle) unseatPed(w, p, true);
    if (p.ai) {
      p.ai.crew = p.ai.squad = 0; p.ai.drive = null;
      // Walking back to a vehicle that's gone: they get on with their job on foot instead.
      if (p.ai.task === 'return' || p.ai.task === 'drive' || p.ai.task === 'none') BEHAVIOURS[p.spec.behaviour].idle(w, p);
    }
    this.stranded.add(p.id);
  }

  /** Stranded crew go off duty (back to the residents they are) once no player is close enough to
   *  see the change, and not while they're busy with someone. */
  private offDuty() {
    const w = this.w;
    for (const id of this.stranded) {
      const p = w.peds.get(id);
      if (p && !p.dead && (BUSY.has(p.ai?.task ?? 'none') || w.nearestPlayerDist2(p.body.x, p.body.y) < OUT_OF_SIGHT ** 2)) continue;
      this.stranded.delete(id);
      if (p) this.staff.release(p);
    }
  }

  update() {
    const w = this.w;
    this.staff.review();
    this.offDuty();
    for (const u of this.staff.units) {
      const station = this.stations.get(u.lot)!;
      if (!u.squad) {
        const parked = u.vehicle && w.vehicles.get(u.vehicle);
        if (u.vehicle && (!parked || parked.wrecked || parked.burning >= 0 || parked.stolenBy || parked.serviceParked === false)) {
          if (parked) parked.persistent = false;
          // Keep a stolen apparatus charged to its station while a player is using it.
          if (parked && !parked.wrecked && parked.seats.some(id => w.peds.get(id)?.player)) continue;
          if (parked && !parked.wrecked && !parked.seats.some(Boolean) && w.nearestPlayerDist2(parked.body.x, parked.body.y) > 220 ** 2) removeVehicle(w, parked);
          else if (parked && !parked.wrecked) continue;
          delete u.vehicle;
        }
        if ((u.kind === 'medic' || u.kind === 'fire') && !u.vehicle && station.pad) {
          const spec = VEHICLES[vehicleIndex(u.model)];
          if (parkingFits(w, spec, station.pad)) {
            const { x, y, angle } = station.pad;
            const v = spawnVehicle(w, vehicleIndex(u.model), x, y, angle, -1, { publicService: true });
            v.stationLot = u.lot; v.persistent = true; v.ctl.handbrake = true; u.vehicle = v.id;
          }
        }
        if (u.kind === 'rounds' && w.time >= (u.retry ?? 0)) {
          // A van out on a fresh round once its driver's on shift (systems/deliveryRounds.ts).
          if (!u.beat.length) planRound(w, u, (door) => this.pose(door, u, false));
          if (u.beat.length) this.deploy(u, station, 'rounds');
        }
        // A road crew's truck out when there's snow to plow (or streets to sweep): systems/roadCrew.ts.
        const roads = u.kind === 'roads' && w.time >= (u.retry ?? 0) ? crewSpec(station) : undefined;
        const work = roads && crewDue(w, roads);
        if (roads && work) {
          u.model = crewVehicle(roads, work);
          // The crew and their truck draw from a stream of their own (game/ownRng.ts): the rest of the
          // world goes on exactly as it would without them.
          const own = streamFor(w, 'roads');
          const sq = withRng(w, own, () => this.deploy(u, station, 'roads'));
          if (sq) {
            for (const id of sq.members) { const p = w.peds.get(id); if (p) p.ownRng = own; }
            startCrew(u, w.vehicles.get(sq.vehicle)!, roads);
          }
        }
        if (u.kind === 'patrol') {
          // Populate remote beats on room load. Subsequent patrols leave their precinct.
          const anchor = u.beat[0];
          const origin = !u.deployed && anchor && w.nearestPlayerDist2(anchor.x, anchor.y) > 150 ** 2 &&
            w.nearestPlayerDist2(station.x, station.y) > 150 ** 2 ? anchor : station;
          this.deploy(u, origin, 'patrol');
        }
        continue;
      }
      const sq = w.squads.get(u.squad);
      // Its squad's gone (disbanded elsewhere): the unit's free again, its car stays where it is.
      if (!sq) { delete u.squad; continue; }
      const v = w.vehicles.get(sq.vehicle);
      const crew = sq.members.map(id => w.peds.get(id));
      const alive = crew.filter((p): p is Ped => !!p && !p.dead);
      if (!v || v.wrecked || v.burning >= 0 || v.stolenBy || !alive.length) {
        this.standDown(u, sq, v); continue;
      }
      const driver = w.peds.get(v.seats[0]);
      const pl = sq.player ? w.players.get(sq.player) : undefined;
      const lawCall = sq.player && pl && pl.wanted && !w.peds.get(pl.pid)?.dead;
      const emergency = this.openScene(sq) &&
        alive.some(p => ['respond', 'revive', 'extinguish'].includes(p.ai!.task));
      const localCall = u.kind === 'patrol' && alive.some(p => ['pursue', 'attack', 'arrest'].includes(p.ai!.task));
      if (localCall && !sq.player) {
        const active = alive.find(p => ['pursue','attack','arrest'].includes(p.ai!.task));
        sq.player = active ? w.peds.get(active.ai!.target)?.player?.id ?? 0 : 0;
      }
      if (lawCall || emergency || localCall) { delete v.serviceGoal; delete v.waitingForCrew; continue; }
      if (u.kind === 'patrol') { sq.player = 0; sq.key = 'patrol'; }
      const relieved = crew.some((p, i) => !p || p.dead || p.resident !== this.staff.current(u.posts[i]));
      // Return one car per precinct at a time so its other beat stays staffed during handoff.
      const partnerReturning = u.kind === 'patrol' && this.staff.units.some(other =>
        other !== u && other.kind === 'patrol' && other.lot === u.lot && (other.returning || !!w.squads.get(other.squad ?? 0)?.player));
      // A van on its rounds heads back when its round's done (or its driver's shift is).
      // A road crew's truck when there's nothing left for it to do (systems/roadCrew.ts).
      if (u.kind === 'roads' ? relieved || (!u.returning && !crewStep(w, u, v, driver, this.staff.units, crewSpec(station)!)) :
        u.kind === 'rounds' ? relieved || u.waypoint >= u.beat.length : u.kind !== 'patrol' || (relieved && !partnerReturning)) u.returning = true;
      if (u.returning) {
        delete sq.incident; sq.player = 0; sq.key = 'returning';
        if (driver && ['respond', 'pursue'].includes(driver.ai!.task)) setTask(driver, 'drive');
        v.siren = false; v.work = false; // (a plow heading home with its blade up)
      }
      if (u.kind === 'rounds' && !u.returning && runStop(w, u, v, alive[0])) continue;
      for (const p of alive) if (!p.vehicle && (p.ai!.task !== 'return' || p.ai!.target !== v.id))
        setTask(p, 'return', v.id);
      if (!driver || alive.some(p => p.vehicle !== v.id)) {
        v.waitingForCrew = true; v.ctl.handbrake = true; v.ctl.throttle = 0; v.siren = false; delete v.serviceGoal; continue;
      }
      delete v.waitingForCrew;
      // A road crew's truck that's got nowhere in a minute, with nobody about to see: home.
      if (u.kind === 'roads' && crewWedged(w, u, v) && w.nearestPlayerDist2(v.body.x, v.body.y) > OUT_OF_SIGHT ** 2) {
        this.standDown(u, sq, v, true); continue;
      }
      if (u.returning) {
        const goal = this.pose(station, u, false)!;
        const bay = u.kind === 'medic' || u.kind === 'fire' ? station.pad : undefined;
        if (bay ? v.serviceParked || (distance(v.body, bay) < 0.8 && Math.hypot(v.body.vx, v.body.vy) < 0.5) :
          distance(v.body, goal) < 15 && v.body.alt < 1 && Math.hypot(v.body.vx, v.body.vy) < 1.6) {
          this.standDown(u, sq, v, true); continue;
        }
        v.serviceGoal = { ...goal, returning: true, bay };
      } else if (u.kind === 'rounds') {
        const kerb = u.beat[u.waypoint];
        if (kerb) v.serviceGoal = { ...kerb, stop: true };
      } else if (u.beat.length) {
        if (distance(v.body, u.beat[u.waypoint]) < 28) u.waypoint = (u.waypoint + 1) % u.beat.length;
        v.serviceGoal = u.beat[u.waypoint];
      }
    }
  }
}
