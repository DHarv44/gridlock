// Sidewalk delivery robots (packs ServiceSpec `rovers`: a ped archetype with a `rover` look, behaviour
// 'rover'). Out on the pavements round every player, each rolls door to door: it goes the way anyone
// walking would (ai/commute.ts: along the pavement, over at the crossings when it's safe, down the
// dropped kerbs), waits at the door a few seconds, then sets off for the next. Kept topped up out of
// sight one at a time, like the drifters (systems/drifters.ts); the usual despawn takes them away
// once nobody can see them.
import { dist } from '../../../shared/math';
import { pedIndex, RULES, SERVICES } from '../../../shared/packs';
import { type City, DIR_VEC, type Lot } from '../../../shared/world/cityTypes';
import { frontStep } from '../../../shared/world/frontDoor';
import type { BehaviourDef } from '../ai/behaviours';
import { footDestination, interruptCommute } from '../ai/commute';
import { setTask } from '../ai/tasks';
import type { Ped } from '../entities';
import { spawnPed } from '../factory';
import type { World } from '../world';
import { pedSpawn } from './spawnPoints';

/** How far off the next door is (m); how near a shot or a crash sends one off (m). They're counted
 *  out to where the despawn takes them (RULES.despawnRadius). */
const TRIP: [number, number] = [40, 160], SPOOK = 22;

/** A robot's rounds: how long it waits at a door, and till when it's waiting at this one. */
interface Round { dwell: number; until?: number }
const rounds = new WeakMap<Ped, Round>();

/** The fleets the packs run: the robot's archetype, how many round each player, the wait at a door. */
function fleets(): { arch: number; near: number; dwell: number }[] {
  return SERVICES.flatMap((s) => (s.rovers ? [{ arch: pedIndex(s.rovers.ped), near: s.rovers.near, dwell: s.rovers.dwell }] : []));
}

const doorsOf = new WeakMap<City, Lot[]>();
/** Every front door on a street: what a robot delivers to. */
function doors(city: City): Lot[] {
  let list = doorsOf.get(city);
  if (!list) {
    list = city.lots.filter((l) => l.building && l.front >= 0 && !l.building.obb && l.building.kind !== 'hangar');
    doorsOf.set(city, list);
  }
  return list;
}

/** Where it waits at a lot's door: on the step (its door's, if it has one off the middle). */
function stepOf(lot: Lot): { x: number; y: number } {
  if (!lot.door) return frontStep(lot);
  const [dx, dy] = DIR_VEC[lot.front as 0 | 1 | 2 | 3];
  return { x: lot.door.x + dx * 0.9, y: lot.door.y + dy * 0.9 };
}

/** Off to another door a short way away; none found, it rolls round the block. */
function nextDoor(w: World, p: Ped): void {
  const near = doors(w.city).filter((l) => {
    const at = stepOf(l), d = dist(at.x, at.y, p.body.x, p.body.y);
    return d >= TRIP[0] && d <= TRIP[1];
  });
  const lot = near.length ? w.rng.pick(near) : undefined;
  interruptCommute(p);
  delete p.commute;
  if (lot) p.commute = { ...footDestination(w, lot.id), entrance: stepOf(lot), indoors: false };
  else p.ai!.corner = Math.floor(w.rng.next() * 4);
  setTask(p, 'wander');
}

/** Called with each player's street position as the population ticks: one more robot out of sight
 *  if there are fewer than the fleet keeps round them. */
export function keepRovers(w: World, x: number, y: number): void {
  if (w.peds.size >= RULES.pedCap) return;
  for (const f of fleets()) {
    let have = 0;
    w.pedsNear(x, y, RULES.despawnRadius, (p) => { if (p.arch === f.arch && !p.dead) have++; });
    if (have >= f.near) continue;
    const s = pedSpawn(w, x, y, RULES.spawnRadius[0], RULES.spawnRadius[1]);
    if (!s) return;
    const p = spawnPed(w, f.arch, s.spot.x, s.spot.y, s.spot.angle);
    p.npcName = `${p.spec.name} ${1000 + (p.id * 7919) % 9000}`;
    p.ai!.block = s.block.id;
    rounds.set(p, { dwell: f.dwell });
    nextDoor(w, p);
    return; // one a tick is plenty
  }
}

/** Each population tick: robots at a door wait there, then take the next. */
export function runRovers(w: World): void {
  for (const p of w.peds.values()) {
    if (p.spec.behaviour !== 'rover' || p.dead || !p.ai || p.down > 0 || p.vehicle) continue;
    const r = rounds.get(p) ?? { dwell: 6 };
    rounds.set(p, r);
    const ai = p.ai;
    if (ai.task === 'wander' && p.commute && p.arrivedAt === p.commute.lot) {
      const lot = w.city.lots[p.commute.lot], [dx, dy] = DIR_VEC[lot.front as 0 | 1 | 2 | 3];
      ai.post = { x: p.body.x, y: p.body.y, angle: Math.atan2(-dy, -dx), doing: 'Making a delivery' };
      setTask(p, 'stand');
      r.until = w.time + r.dwell;
    } else if (ai.task === 'stand' && (r.until === undefined || w.time >= r.until)) {
      delete r.until;
      nextDoor(w, p);
    }
  }
}

/** A robot's ways: on its rounds; anyone going for it or a shot nearby and it makes off. */
export const roverBehaviour: BehaviourDef = {
  idle: (w, p) => nextDoor(w, p),
  perceive: () => {},
  attacked: (w, p, a) => { if (!p.vehicle) setTask(p, 'flee', a.id, a.body.x, a.body.y); },
  noise: (w, p, x, y, _s, lethal) => {
    const task = p.ai!.task;
    if (lethal && task !== 'flee' && dist(p.body.x, p.body.y, x, y) < SPOOK) setTask(p, 'flee', 0, x, y);
  },
};
