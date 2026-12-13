// Checkpoints belong to the run. Keep completed stops and penalties, never live
// actor ids, dropped cargo, vehicles, cash or player inventories.
import type { World } from '../world';
import type { Checkpoint, Run } from './run';
import { startStep } from './verbs';

export function record(run: Run): void {
  if (!run.mission.checkpoints?.includes(run.step)) return;
  run.checkpoint = { mission: run.mission, step: run.step, vars: { ...run.vars }, docked: run.docked };
}

export function interrupted(w: World, run: Run): Checkpoint | undefined {
  const cp = run.checkpoint;
  if (cp && run.step === cp.step && run.mission.steps[run.step].do === 'deliver' && run.s.drops) {
    cp.route = {
      state: { ...run.s, phase: 'drive', carrier: 0, until: 0 },
      remaining: run.clock ? run.clock.ends - w.time : undefined,
      meters: run.meters.map(m => ({ ...m })),
    };
    cp.vars = { ...run.vars };
    cp.docked = run.docked;
  }
  return cp;
}

// Once the crew boards the replacement ride, rebuild only the staging verbs.
// No scripted dialogue, payouts, pickups or inventory grants are repeated.
export function resume(w: World, run: Run): void {
  const cp = run.resume!;
  run.resume = undefined;
  run.vars = { ...cp.vars };
  run.docked = cp.docked;
  for (let i = run.step + 1; i < cp.step; i++) {
    const step = run.mission.steps[i];
    if (['spawn', 'dismiss', 'dog', 'meter'].includes(step.do)) startStep(w, run, step);
  }
  run.step = cp.step;
  run.s = {};
  run.point = null;
  run.objective = '';
  const step = run.mission.steps[cp.step];
  if (cp.route && step.do === 'deliver') {
    run.s = cp.route.state;
    run.meters = cp.route.meters;
    if (step.clock && cp.route.remaining !== undefined) run.clock = { ends: w.time + cp.route.remaining, dock: step.clock.dock ?? 0 };
  } else startStep(w, run, step);
}
