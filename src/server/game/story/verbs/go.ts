// Story verb: get to a spot (on foot, or driving there and stopping).
import type { StoryStep } from '../../../../shared/story/types';
import type { Verb } from './index';
import { hostPed, spotOf } from '../run';

type Step = Extract<StoryStep, { do: 'go' }>;

export const go: Verb<Step> = {
  start(w, run, step) {
    run.objective = step.objective;
    const at = spotOf(w, run.host, step.to, run);
    if (!at) { run.failed = 'Nowhere to go.'; return; }
    run.s.at = at;
    run.point = { x: at.x, y: at.y };
  },
  tick(w, run, step) {
    const me = hostPed(w, run), at = run.s.at as { x: number; y: number };
    if (!me || !at) return 'run';
    // Following someone or something: the spot moves with them.
    if (step.to.startsWith('actor:') || step.to.startsWith('vehicle:')) {
      const now = spotOf(w, run.host, step.to, run);
      if (now) { at.x = now.x; at.y = now.y; run.point = { x: now.x, y: now.y }; }
    }
    const p = w.pedPos(me), r = step.radius ?? (step.driving ? 10 : 3);
    if (Math.hypot(p.x - at.x, p.y - at.y) > r) return 'run';
    if (step.driving) {
      const v = w.vehicles.get(me.vehicle);
      if (!v || Math.hypot(v.body.vx, v.body.vy) > 1.5) return 'run';
    }
    return 'done';
  },
};
