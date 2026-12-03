// The story's verbs (docs/MISSIONS.md): one per step kind, each in its own file. A verb starts its
// step and is ticked until it's done; it fails the mission by setting run.failed.
import type { StoryStep } from '../../../../shared/story/types';
import type { World } from '../../world';
import type { Run } from '../run';
import { board, dismiss, spawn, vehicle } from './cast';
import { deliver } from './deliver';
import { door, pickup } from './door';
import { go } from './go';
import { dog, releaseGuards, tickGuards, watch } from './guard';
import { arm, escape, handin } from './heat';
import { clock, meter, tickMeters } from './meter';
import { street } from './street';
import { panels, say, scene, text, wait } from './talk';
import { collect, doors, loop, releaseTrucks, tail, tickTrucks } from './truck';

export type Outcome = 'run' | 'done';

export interface Verb<S extends StoryStep = StoryStep> {
  start(w: World, run: Run, step: S): void;
  tick(w: World, run: Run, step: S): Outcome;
}

type ByKind = { [K in StoryStep['do']]: Verb<Extract<StoryStep, { do: K }>> };

export const VERBS: ByKind = { panels, scene, say, text, wait, spawn, vehicle, board, dismiss, go, deliver, clock, meter, street, door, pickup, dog, watch, loop, tail, doors, collect, arm, escape, handin };

/** What keeps going whatever step it's on: needs filling, dogs and watchers, drivers going round. */
export function tickBackground(w: World, run: Run): void {
  tickMeters(w, run);
  tickGuards(w, run);
  tickTrucks(w, run);
}

/** The run's over: its dogs, watchers and drivers are let be. */
export function releaseBackground(w: World, run: Run): void {
  releaseGuards(w, run);
  releaseTrucks(w, run);
}

/** A step's `if` holds: the var it names is set (or, "!name", isn't). No `if`: always. */
export function holds(run: Run, step: StoryStep): boolean {
  if (!step.if) return true;
  const not = step.if.startsWith('!'), v = run.vars[not ? step.if.slice(1) : step.if] ?? 0;
  return not ? !v : !!v;
}

/** Starts / ticks a step with its verb (a step whose `if` doesn't hold is passed over). */
export const startStep = (w: World, run: Run, step: StoryStep): void => { if (holds(run, step)) (VERBS[step.do] as Verb).start(w, run, step); };
export const tickStep = (w: World, run: Run, step: StoryStep): Outcome => (holds(run, step) ? (VERBS[step.do] as Verb).tick(w, run, step) : 'done');
