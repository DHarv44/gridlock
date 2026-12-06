// The gurney: a resident down too badly for a paramedic to get up where they lie (Ped.badlyHurt, set
// as they fall: combat/damage.ts) goes to the hospital. Having looked them over, the paramedic walks
// to the back of the ambulance, pulls the gurney out, wheels it over, lifts them onto it, wheels them
// back and loads them in; the crew then go (systems/stationFleet.ts: the scene's over). The resident's
// kept in at the hospital a while (Resident.ward), then let out of its door (residentPool.ts). Never a
// player: they're always got up where they lie (systems/revive.ts). Everyone sees it: the paramedic
// wheeling (PF.wheel) has the gurney drawn in front of him, the patient on it (PF.stretcher) lying on top.
import { angleDiff, dist } from '../../../shared/math';
import { RULES } from '../../../shared/packs';
import { GURNEY_AHEAD } from '../../../shared/protocol';
import { killPed } from '../combat/damage';
import type { Ped, Player, Vehicle } from '../entities';
import { removePed } from '../factory';
import type { World } from '../world';
import { moveToward } from './tasks';

/** Where a paramedic is on his gurney run: to the ambulance's back doors, pulling the gurney out, to
 *  the patient, lifting them on, back to the doors, loading them in; `t`: seconds in this phase. */
export interface GurneyRun { patient: number; phase: 'fetch' | 'out' | 'to' | 'lift' | 'back' | 'load'; t: number }

/** Seconds to pull the gurney out, lift someone onto it, load it back in. */
const OUT_S = 1.2, LIFT_S = 2, LOAD_S = 1.5;
/** How close (m) to the back doors, and to the patient with the gurney, counts as there; after
 *  NEAR_S seconds of a walk, as close as NEAR (m) does (a car parked hard behind the ambulance, a
 *  bin by the patient). A walk taking GIVE_S seconds calls the run off: they're seen to where they
 *  lie instead. */
const AT_DOORS = 1.2, AT_PATIENT = 1.6, NEAR = 4, NEAR_S = 6, GIVE_S = 25;

/** Whether a paramedic, having looked this patient over, takes them on the gurney: a resident too
 *  badly hurt, with the crew's ambulance there to put them in. */
export function wantsGurney(w: World, medic: Ped, body: Ped): boolean {
  if (body.player || !body.badlyHurt || body.onGurney) return false;
  const v = w.vehicles.get(medic.ai?.crew ?? 0);
  return !!v && !v.wrecked && v.burning < 0;
}

export function startGurney(medic: Ped, body: Ped): void {
  medic.ai!.gurney = { patient: body.id, phase: 'fetch', t: 0 };
  medic.ai!.workT = 0; // up off their knees (PF.busy: systems/snapshot.ts)
  // Nobody tidies the body away mid-run (systems/population.ts despawn).
  body.persistent = true;
}

/** The ambulance's back doors, a step behind it. */
function doors(v: Vehicle): { x: number; y: number } {
  const b = v.body, k = v.spec.length / 2 + 0.9;
  return { x: b.x - Math.cos(b.angle) * k, y: b.y - Math.sin(b.angle) * k };
}

function hold(p: Ped, face: { x: number; y: number }): void {
  p.ctl.mx = 0; p.ctl.my = 0; p.ctl.sprint = false;
  p.aim = Math.atan2(face.y - p.body.y, face.x - p.body.x);
}

/** The patient lies on the gurney in front of the paramedic, along it. */
function carry(p: Ped, body: Ped): void {
  body.body.x = p.body.x + Math.cos(p.aim) * GURNEY_AHEAD;
  body.body.y = p.body.y + Math.sin(p.aim) * GURNEY_AHEAD;
  body.body.vx = body.body.vy = 0;
  body.body.angle = p.aim;
}

/** Lets the gurney go: the patient (if on it) left lying where they are. */
function letGo(w: World, p: Ped, run: GurneyRun): void {
  p.wheeling = false;
  p.ai!.gurney = undefined;
  const body = w.peds.get(run.patient);
  if (body) { body.onGurney = undefined; body.persistent = false; }
}

/** Into the ambulance and off to the hospital: the resident's kept in there a while, out of the
 *  city till they're let out (Resident.ward); a ped who's nobody in the census is simply gone. */
function admit(w: World, v: Vehicle, body: Ped): void {
  const r = body.resident, pool = w.services?.pool;
  if (r && pool) {
    const hospitals = w.city.services.filter((s) => s.verb === 'hospital');
    const home = hospitals.find((s) => s.lot === v.stationLot) ??
      hospitals.sort((a, b) => dist(a.x, a.y, v.body.x, v.body.y) - dist(b.x, b.y, v.body.x, v.body.y))[0];
    if (home) {
      delete r.deceased; delete r.walk;
      const [lo, hi] = RULES.medics.ward;
      r.ward = Math.round(w.gameDay * 1440 + w.gameMinutes + (lo + w.rng.next() * (hi - lo)) * 60);
      r.occupiedLot = home.lot;
      pool.trackOccupant(r);
      pool.unload(body);
      return;
    }
  }
  removePed(w, body);
}

/** One tick of a paramedic's gurney run: true once it's over (the patient loaded, or the run called
 *  off: the patient gone, got up, or the ambulance gone). */
export function gurneyRun(w: World, p: Ped, dt: number): boolean {
  const ai = p.ai!, run = ai.gurney!;
  const body = w.peds.get(run.patient), v = w.vehicles.get(ai.crew);
  if (!body || !body.dead || body.revived || !v || v.wrecked || v.burning >= 0) { letGo(w, p, run); return true; }
  run.t += dt;
  const back = doors(v);
  const next = (phase: GurneyRun['phase']) => { run.phase = phase; run.t = 0; };
  /** Got there on a walk (`d` m to go, `at` close enough): or near enough, a while on. */
  const there = (d: number, at: number) => d < at || (run.t > NEAR_S && d < NEAR);
  // Getting nowhere: no gurney after all, seen to where they lie (ai/tasks.ts revive).
  if (run.phase !== 'out' && run.phase !== 'lift' && run.phase !== 'load' && run.t > GIVE_S) {
    letGo(w, p, run);
    body.badlyHurt = false;
    return true;
  }
  switch (run.phase) {
    case 'fetch':
      if (there(moveToward(w, p, back.x, back.y, p.spec.runSpeed, dt), AT_DOORS)) next('out');
      break;
    case 'out':
      hold(p, body.body);
      if (run.t >= OUT_S) { p.wheeling = true; next('to'); }
      break;
    case 'to':
      // Wheeled (walking), the gurney's end leading.
      if (there(moveToward(w, p, body.body.x, body.body.y, p.spec.walkSpeed, dt), AT_PATIENT + GURNEY_AHEAD * 0.5)) next('lift');
      break;
    case 'lift':
      hold(p, body.body);
      if (run.t >= LIFT_S) { body.onGurney = p.id; next('back'); }
      break;
    case 'back': {
      moveToward(w, p, back.x, back.y, p.spec.walkSpeed, dt);
      carry(p, body);
      if (there(dist(p.body.x, p.body.y, back.x, back.y), AT_PATIENT + GURNEY_AHEAD)) next('load');
      break;
    }
    case 'load':
      // Turned to the doors, the gurney goes in end first.
      p.ctl.mx = 0; p.ctl.my = 0;
      p.aim += angleDiff(p.aim, Math.atan2(v.body.y - p.body.y, v.body.x - p.body.x)) * Math.min(1, dt * 6);
      carry(p, body);
      if (run.t >= LOAD_S) {
        letGo(w, p, run);
        admit(w, v, body);
        return true;
      }
      break;
  }
  return false;
}

/** Dev only ("/down", "/down npc": server/room.ts): you down where you stand, or the nearest
 *  passer-by on foot down badly hurt beside you, to watch the paramedics come. */
export function devDown(w: World, pl: Player, npc: boolean): void {
  const me = w.peds.get(pl.pid);
  if (!me || me.dead) return;
  if (!npc) { killPed(w, me, null); return; }
  let best: Ped | undefined, bd = 40;
  w.pedsNear(me.body.x, me.body.y, bd, (p) => {
    const d = dist(p.body.x, p.body.y, me.body.x, me.body.y);
    if (!p.dead && !p.player && !p.vehicle && !p.spec.rover && !p.spec.child && !p.ai?.squad && d < bd) { bd = d; best = p; }
  });
  const p = best as Ped | undefined;
  if (!p) return;
  p.body.x = me.body.x + Math.cos(me.aim) * 3; p.body.y = me.body.y + Math.sin(me.aim) * 3;
  killPed(w, p, null, true);
}

/** On a gurney someone's wheeling now (what the client draws: systems/snapshot.ts). */
export function onAGurney(w: World, body: Ped): boolean {
  const m = body.onGurney ? w.peds.get(body.onGurney) : undefined;
  return !!m && m.ai?.gurney?.patient === body.id && !!m.wheeling;
}
