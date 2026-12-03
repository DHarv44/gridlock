// Story verbs for one box at a time: take it from the van to a house's door and knock (someone
// answers, or nobody does and you're still holding it), or pick something up off the ground.
import type { StoryStep } from '../../../../shared/story/types';
import { MarkKind } from '../../../../shared/marks';
import type { Ped } from '../../entities';
import type { World } from '../../world';
import { actorPed, type Run, runVehicle, spotOf, standNear } from '../run';
import { putCast } from './cast';
import { lines, offCargo, rearOf } from './deliver';
import type { Verb } from './index';

type Step<K extends StoryStep['do']> = Extract<StoryStep, { do: K }>;
type Point = { x: number; y: number };

/** This close (m) to the van's back you take a box; to a door, you're at it; knocking, still there. */
const TAKE = 1.6, AT = 2.2, STAY = 5;
/** A cast member already out this close (m) walks to the door rather than appearing at it. */
const WALK = 18;

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const crewOf = (w: World, run: Run): Ped[] => run.members.map((m) => w.peds.get(m.pid)).filter((p): p is Ped => !!p && !p.dead);
/** Whoever in the run has a box in their hands. */
const carrier = (w: World, run: Run): Ped | undefined => crewOf(w, run).find((p) => p.carrying && !p.vehicle);

export const door: Verb<Step<'door'>> = {
  start(w, run, step) {
    const at = spotOf(w, run.host, step.at, run);
    if (!at) { run.failed = 'Nowhere to take it.'; return; }
    Object.assign(run.s, { at, until: 0 });
  },
  tick(w, run, step) {
    const s = run.s as { at: Point; until: number };
    const who = carrier(w, run);
    if (!who) {
      // Nobody has one: one from the back of the van.
      const v = runVehicle(w, run, step.vehicle);
      if (!v || v.wrecked) { run.failed = 'The van was wrecked.'; return 'run'; }
      // The doorstep stays the objective; the van's doors are only where to get the box first.
      run.objective = 'Grab a box from the back of the van';
      run.point = { x: s.at.x, y: s.at.y, kind: MarkKind.Drop, hint: rearOf(v) };
      const taker = crewOf(w, run).find((p) => !p.vehicle && offCargo(v, p.body) <= TAKE);
      if (taker) taker.carrying = true;
      s.until = 0;
      return 'run';
    }
    run.point = { x: s.at.x, y: s.at.y, kind: MarkKind.Drop };
    if (!s.until) {
      run.objective = step.objective ?? 'Carry the box to the front door';
      if (far(who.body, s.at) > AT) return 'run';
      s.until = w.time + (step.knock ?? 0);
    }
    if (far(who.body, s.at) > STAY) { s.until = 0; return 'run'; }
    if (w.time < s.until) { run.objective = 'Knock and wait'; return 'run'; }
    // Somebody answers: out already and close by, they come over; else they open the door.
    if (step.who) {
      const p = actorPed(w, run, step.who);
      if (p && !p.dead && far(p.body, s.at) < WALK) { const st = standNear(w, s.at.x, s.at.y, 1.4); p.ai!.post = { x: st.x, y: st.y, angle: Math.atan2(s.at.y - st.y, s.at.x - st.x) }; }
      else putCast(w, run, step.who, s.at.x, s.at.y, 1.2);
    }
    if (!step.keep) who.carrying = false;
    lines(w, run, step.lines);
    return 'done';
  },
};

export const pickup: Verb<Step<'pickup'>> = {
  start(w, run, step) {
    const at = spotOf(w, run.host, step.at, run);
    if (!at) { run.failed = 'It isn\'t there.'; return; }
    run.s.at = at;
    run.objective = step.objective;
    run.point = { x: at.x, y: at.y, kind: MarkKind.Pickup };
  },
  tick(w, run, step) {
    const at = run.s.at as Point;
    const who = crewOf(w, run).find((p) => !p.vehicle && far(p.body, at) <= AT);
    if (!who) return 'run';
    who.carrying = true;
    lines(w, run, step.lines);
    return 'done';
  },
};
