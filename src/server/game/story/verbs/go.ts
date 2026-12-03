// Story verb: get to a spot (on foot, or driving there and stopping). A bay in a van lot (`bay:`) is
// kept free: taken by someone else on the way, the arrow moves to the next free one ("{bay}" in the
// objective names it).
import type { StoryStep } from '../../../../shared/story/types';
import type { Run } from '../run';
import type { World } from '../../world';
import type { Verb } from './index';
import { hostPed, spotOf } from '../run';
import { bayFree } from '../bays';
import { MarkKind, type MarkPoint } from '../../../../shared/marks';
import { VAN_BAY_D, VAN_BAY_W } from '../../../../shared/world/fleetLot';

type Step = Extract<StoryStep, { do: 'go' }>;
type At = { x: number; y: number; angle: number; label?: string };

/** The marker for it: a bay to park in (its footprint), somebody to get to, a vehicle to catch up
 *  with, or just a place. */
function markAt(step: Step, at: At): MarkPoint {
  if (at.label) return { x: at.x, y: at.y, kind: MarkKind.Park, bay: [VAN_BAY_W, VAN_BAY_D, at.angle] };
  const kind = step.to.startsWith('actor:') ? MarkKind.Person : step.to.startsWith('vehicle:') ? (step.driving ? MarkKind.Follow : MarkKind.Vehicle) : MarkKind.Go;
  return { x: at.x, y: at.y, kind };
}

/** Heads for a spot: the arrow on it, the objective naming its bay if it's one. */
function aim(w: World, run: Run, step: Step): void {
  const at = spotOf(w, run.host, step.to, run) as At | null;
  if (!at) { run.failed = 'Nowhere to go.'; return; }
  run.s.at = at;
  run.point = markAt(step, at);
  run.objective = step.objective.replace('{bay}', at.label ?? '');
}

export const go: Verb<Step> = {
  start(w, run, step) { aim(w, run, step); },
  tick(w, run, step) {
    const me = hostPed(w, run), at = run.s.at as At;
    if (!me || !at) return 'run';
    // Following someone or something: the spot moves with them.
    if (step.to.startsWith('actor:') || step.to.startsWith('vehicle:')) {
      const now = spotOf(w, run.host, step.to, run);
      if (now) { at.x = now.x; at.y = now.y; run.point = markAt(step, at); }
    }
    // A bay somebody else has parked in: the next free one.
    if (at.label && !bayFree(w, { ...at, label: at.label }, me.vehicle)) { aim(w, run, step); return 'run'; }
    const p = w.pedPos(me), r = step.radius ?? (step.driving ? 10 : 3);
    if (Math.hypot(p.x - at.x, p.y - at.y) > r) return 'run';
    if (step.driving) {
      const v = w.vehicles.get(me.vehicle);
      if (!v || Math.hypot(v.body.vx, v.body.vy) > 1.5) return 'run';
    }
    return 'done';
  },
};
