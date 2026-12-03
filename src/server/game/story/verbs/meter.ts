// Story verbs that keep score while you play: a clock on the run (late docks the pay) and needs on
// the job panel that fill as you drive and empty when you stop inside the right kind of place (a
// toilet break, with every second in there counted against you).
import { type S2C, TICK_HZ } from '../../../../shared/protocol';
import type { StoryLine, StoryStep } from '../../../../shared/story/types';
import type { World } from '../../world';
import { bubbles, hostPed, placeAt, type Run } from '../run';
import type { Verb } from './index';

type Step<K extends StoryStep['do']> = Extract<StoryStep, { do: K }>;

/** Nearly full: its warning is said (again once it's been under half). Moving faster than this
 *  (m/s) at the wheel is driving. */
const WARN = 0.8, REARM = 0.5, MOVING = 2;

const say = (w: World, run: Run, lines: StoryLine[] | undefined): void => {
  if (!lines?.length) return;
  const b = bubbles(w, run, lines);
  for (const m of run.members) m.send({ t: 'storyLines', lines: b } satisfies S2C);
};

/** A clock on the run, `s` seconds from now (the job panel shows it), `dock` $ a minute over. */
export const startClock = (w: World, run: Run, s: number, dock = 0): void => { run.clock = { ends: w.time + s, dock }; };

/** Stops the clock: how late it ran is kept as the var `late` (seconds), and docked. */
export function stopClock(w: World, run: Run): void {
  const c = run.clock;
  run.clock = null;
  if (!c) return;
  const late = Math.max(0, w.time - c.ends);
  run.vars.late = late;
  run.docked += Math.ceil(late / 60) * c.dock;
}

export const clock: Verb<Step<'clock'>> = {
  start(w, run, step) {
    if (step.stop) stopClock(w, run);
    else startClock(w, run, step.s ?? 600, step.dock);
  },
  tick: () => 'done',
};

export const meter: Verb<Step<'meter'>> = {
  start(_w, run, step) {
    run.meters = run.meters.filter((m) => m.id !== step.id);
    if (step.stop) return;
    run.vars[step.id] ??= 0;
    run.meters.push({ id: step.id, label: step.label ?? step.id, v: 0, warned: false, step });
  },
  tick: () => 'done',
};

/** Every tick of a run: its needs fill as the host drives and empty while they're inside a place
 *  that sees to them (the time in there kept, and docked). */
export function tickMeters(w: World, run: Run): void {
  if (!run.meters.length) return;
  const me = hostPed(w, run);
  if (!me) return;
  const v = w.vehicles.get(me.vehicle);
  const driving = !!v && v.seats[0] === me.id && Math.hypot(v.body.vx, v.body.vy) > MOVING;
  const at = v ? '' : placeAt(w, me.body.x, me.body.y);
  const dt = 1 / TICK_HZ;
  for (const m of run.meters) {
    const s = m.step;
    if (driving) m.v = Math.min(1, m.v + dt / (s.fill ?? 120));
    else if (at && s.empty?.includes(at)) {
      m.v = Math.max(0, m.v - dt / (s.rest ?? 6));
      run.vars[m.id] += dt;
      run.docked += (dt / 60) * (s.dock ?? 0);
    }
    if (m.v < REARM) m.warned = false;
    if (!m.warned && m.v >= WARN) { m.warned = true; say(w, run, s.warn); }
    if (m.v >= 1) { m.v = 0; say(w, run, s.full); }
  }
}
