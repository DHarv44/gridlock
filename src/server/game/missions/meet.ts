// A meeting: someone from the gang waits for you indoors (sat down, where there's a seat) or up in
// an apartment or office (MissionSpec.target.where). Go to them and hear them out. Some meetings are a
// set-up (target.escorts): the rival gang comes in the way you did, and you get out alive, back
// on the street, or drop them all. A sit-down (target.guards) is with the rival's man, his crew
// watching how you come in (missions/sitDown.ts).
import { dist } from '../../../shared/math';
import { MISSIONS } from '../../../shared/packs';
import { sitSpots } from '../../../shared/world/seats';
import { setTask } from '../ai/tasks';
import type { MissionState, Player } from '../entities';
import { spawnPed } from '../factory';
import type { World } from '../world';
import { castTarget } from './crew';
import { clearNear, findIndoors, floorHint, onStreet } from './indoors';
import { archetypeOf, findSpot, placeName, spawnMark } from './helpers';
import type { KindDef } from './kinds';
import { sitDownTick, truce } from './sitDown';
import { postWatch } from './watch';

/** How near you sit down with them (m), how long they talk (s), how far you can wander off mid-talk. */
const NEAR = 2.5, HEAR = 4, LEAVE = 4.5;

export const meet: KindDef = {
  start(w, _pl, st, from) {
    const s = MISSIONS[st.spec];
    const ind = findIndoors(w, from.x, from.y, s.distance[0], s.distance[1], s.target?.where === 'upstairs', s.target?.floors)
      ?? findIndoors(w, from.x, from.y, s.distance[0], s.distance[1], false);
    // Waiting sat down, if there's a free seat in there (ground floors).
    const seat = ind && ind.floor === 0 ? sitSpots(ind.building).find((p) => {
      let free = true;
      w.pedsNear(p.x, p.y, 0.5, () => { free = false; });
      return free;
    }) : undefined;
    const at = seat ?? ind?.spot ?? findSpot(w, from.x, from.y, s.distance[0], s.distance[1]);
    st.place = ind?.place ?? placeName(w, at.x, at.y);
    if (ind) st.indoors = ind;
    // A sit-down: the rival's man, his crew round him and a doorman downstairs (missions/sitDown.ts).
    const guards = ind && ind.floor > 0 && st.rival ? s.target?.guards ?? 0 : 0;
    const c = guards && ind ? castTarget(w, st, ind, at, 1) : spawnPed(w, archetypeOf(st.giver), at.x, at.y, at.angle);
    c.persistent = true;
    c.ai!.post = { x: at.x, y: at.y, angle: at.angle, doing: 'Waiting to meet someone', ...(seat ? { pose: 'sit' as const } : {}) };
    setTask(c, 'stand');
    if (!guards) st.targets.push(c.id);
    st.focus = c.id;
    if (guards && ind) { postWatch(w, st, ind, c, guards, !!s.target?.lookout); truce(w, st); }
  },
  tick(w, pl, st) {
    const c = w.peds.get(st.focus), me = w.peds.get(pl.pid);
    if (st.stage < 2 && (!c || c.dead)) return 'fail';
    if (!me) return 'run';
    if (st.watch?.meet) {
      st.hint = floorHint(w, pl, st);
      if (st.stage < 2 && sitDownTick(w, pl, st) === 'fail') return 'fail';
    }
    const pos = w.pedPos(me);
    const d = c ? dist(pos.x, pos.y, c.body.x, c.body.y) : Infinity;
    if (st.stage === 0) {
      if (d < NEAR) { st.stage = 1; st.heldT = w.time; }
      return 'run';
    }
    if (st.stage === 1) {
      if (d > LEAVE) { st.stage = 0; return 'run'; }
      if (w.time - (st.heldT ?? w.time) < HEAR) return 'run';
      const n = MISSIONS[st.spec].target?.escorts ?? 0;
      if (!n || !st.rival) return 'pass';
      ambush(w, pl, st, n);
      st.stage = 2;
      return 'run';
    }
    // The set-up: out on the street, or every one of them down.
    const left = st.targets.some((id) => id !== st.focus && w.peds.get(id) && !w.peds.get(id)!.dead);
    return !left || onStreet(w, pos.x, pos.y) ? 'pass' : 'run';
  },
  objective: (st) => (st.stage === 0 ? (st.hint ? `${st.hint}: meet ${st.name}` : `Meet ${st.name} in ${st.place}`) : st.stage === 1 ? `Hear ${st.name} out` : "It's a set-up! Get out alive"),
};

/** The rival gang comes in the way you did (the door, or the top of the stairs), after you. */
function ambush(w: World, pl: Player, st: MissionState, n: number): void {
  const ind = st.indoors, c = w.peds.get(st.focus);
  for (let k = 0; k < n; k++) {
    const s = ind ? clearNear(w, ind, ind.entry.x, ind.entry.y, 3.5) ?? clearNear(w, ind, ind.spot.x, ind.spot.y, 6) : null;
    const at = s ?? (c ? { x: c.body.x + 6, y: c.body.y, angle: 0 } : null);
    if (!at) continue;
    const p = spawnMark(w, st, st.rival, at, 1);
    p.ai!.post = null;
    setTask(p, 'attack', pl.pid);
  }
}
