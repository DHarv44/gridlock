// Story verb: get to a spot (on foot, or driving there and stopping). A bay in a van lot (`bay:`) is
// kept free: taken by someone else on the way, the arrow moves to the next free one ("{bay}" in the
// objective names it).
import type { StoryStep } from '../../../../shared/story/types';
import type { Run } from '../run';
import type { World } from '../../world';
import type { Verb } from './index';
import { hostPed, spotOf } from '../run';
import { bayFree } from '../bays';

type Step = Extract<StoryStep, { do: 'go' }>;
type At = { x: number; y: number; angle: number; label?: string };

/** Heads for a spot: the arrow on it, the objective naming its bay if it's one. */
function aim(w: World, run: Run, step: Step): void {
  const at = spotOf(w, run.host, step.to, run) as At | null;
  if (!at) { run.failed = 'Nowhere to go.'; return; }
  run.s.at = at;
  run.point = { x: at.x, y: at.y };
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
      if (now) { at.x = now.x; at.y = now.y; run.point = { x: now.x, y: now.y }; }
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
