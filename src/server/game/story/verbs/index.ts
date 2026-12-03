// The story's verbs (docs/MISSIONS.md): one per step kind, each in its own file. A verb starts its
// step and is ticked until it's done; it fails the mission by setting run.failed.
import type { StoryStep } from '../../../../shared/story/types';
import type { World } from '../../world';
import type { Run } from '../run';
import { board, dismiss, spawn, vehicle } from './cast';
import { deliver } from './deliver';
import { go } from './go';
import { panels, say, scene, text, wait } from './talk';

export type Outcome = 'run' | 'done';

export interface Verb<S extends StoryStep = StoryStep> {
  start(w: World, run: Run, step: S): void;
  tick(w: World, run: Run, step: S): Outcome;
}

type ByKind = { [K in StoryStep['do']]: Verb<Extract<StoryStep, { do: K }>> };

export const VERBS: ByKind = { panels, scene, say, text, wait, spawn, vehicle, board, dismiss, go, deliver };

/** Starts / ticks a step with its verb. */
export const startStep = (w: World, run: Run, step: StoryStep): void => (VERBS[step.do] as Verb).start(w, run, step);
export const tickStep = (w: World, run: Run, step: StoryStep): Outcome => (VERBS[step.do] as Verb).tick(w, run, step);
