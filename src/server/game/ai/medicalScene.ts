// Dispatch and the crew use the same fixed scene boundary. New casualties inside
// it join this call without moving its center or dispatching another ambulance.
import { dist2 } from '../../../shared/math';
import type { Ped } from '../entities';
import type { World } from '../world';

export const MEDICAL_RADIUS = 30;
/** Renewed on successful treatment so a busy scene can outlast a stalled call. */
export const MEDICAL_TIMEOUT = 180;
/** Seconds a medic keeps at a patient he's getting no closer to before giving them up; how close
 *  (m) he can reach over something in the way (a counter, a car's hood), stuck for `REACH_S`. */
const STALL_S = 20, REACH_OVER = 2.4, REACH_S = 3;

/** Bodies no medic could get to (shut in somewhere, up where nobody can climb): left for good, so
 *  the crew don't stand over them and no more ambulances come for them. */
const unreachable = new WeakSet<Ped>();
/** A wrecked robot (a `rover`, systems/rovers.ts) is no medic's business; a player is only while
 *  they're down and can still be got up (systems/revive.ts). */
export const needsMedic = (p: Ped): boolean => p.dead && (p.player ? !!p.player.down : !p.revived) && !p.vehicle && !p.spec.rover && !unreachable.has(p);

/** A player got up is anyone's again next time they're down (left for good only while down). */
export const reachable = (p: Ped): void => { unreachable.delete(p); };

/** Each medic's patient: how close he's got, when he last got closer, and when he last tried. */
const tries = new WeakMap<Ped, { target: number; best: number; since: number; last: number }>();

/** A medic `d` from his patient and not yet at them: whether to go on toward them ('walk'), reach
 *  over what's between them ('treat'), or give them up ('give-up', and they're left for good). */
export function approach(w: World, medic: Ped, patient: Ped, d: number, sameFloor: boolean): 'walk' | 'treat' | 'give-up' {
  let t = tries.get(medic);
  // A fresh try for a new patient, or the same one on another call (a player down again: same ped).
  if (!t || t.target !== patient.id || w.time - t.last > 2) { t = { target: patient.id, best: d, since: w.time, last: w.time }; tries.set(medic, t); }
  t.last = w.time;
  if (d < t.best - 0.5) { t.best = d; t.since = w.time; }
  const stuck = w.time - t.since;
  if (sameFloor && d < REACH_OVER && stuck > REACH_S) return 'treat';
  if (stuck < STALL_S) return 'walk';
  unreachable.add(patient);
  tries.delete(medic);
  return 'give-up';
}

/** Choose the closest unclaimed patient. A spare medic waits while the crew
 * works, so the driver doesn't leave a partner at the scene. */
export function nextPatient(w: World, medic: Ped): boolean {
  const ai = medic.ai!;
  const scene = w.squads.get(ai.squad)?.incident;
  if (!scene) return false;
  const claimed = new Set<number>();
  for (const s of w.squads.values()) {
    if (s.key !== 'medic') continue;
    for (const id of s.members) {
      const partner = w.peds.get(id);
      if (partner && partner !== medic && !partner.dead && partner.ai?.task === 'revive') claimed.add(partner.ai.target);
    }
  }
  let nearest = Infinity, patient = 0, waiting = false;
  w.pedsNear(scene.x, scene.y, MEDICAL_RADIUS, p => {
    if (!needsMedic(p)) return;
    waiting = true;
    const d = dist2(medic.body.x, medic.body.y, p.body.x, p.body.y);
    if (p.deadT >= 3 && !claimed.has(p.id) && d < nearest) { nearest = d; patient = p.id; }
  });
  ai.target = patient;
  ai.workT = 0;
  return waiting;
}
