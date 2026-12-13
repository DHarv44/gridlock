// Story verbs that tell rather than ask: comic panels and scenes (which wait until everyone in the
// mission has seen them), bubbles while you play, phone texts, and waiting.
import type { S2C } from '../../../../shared/protocol';
import type { StoryStep } from '../../../../shared/story/types';
import { textTo } from '../../missions/cell';
import type { World } from '../../world';
import { actorPed, bubbles, readSeconds, type Run, spotOf } from '../run';
import type { Verb } from './index';

type Step<K extends StoryStep['do']> = Extract<StoryStep, { do: K }>;

let nextAck = 1;

/** Sends something to play to everyone in the run and waits (at most `secs`) for them all to say
 *  they've seen it. */
function play(w: World, run: Run, secs: number, msg: Omit<Extract<S2C, { t: 'storyPlay' }>, 't' | 'id'>): void {
  const id = nextAck++;
  run.ack = { id, waiting: new Set(run.members.map((m) => m.id)), until: w.time + secs };
  for (const m of run.members) m.send({ t: 'storyPlay', id, ...msg } satisfies S2C);
}

/** Done once everyone's seen it, or it's run out of time (someone tabbed away). */
const seen = (w: World, run: Run): 'run' | 'done' => {
  if (run.ack && run.ack.waiting.size && w.time < run.ack.until) return 'run';
  if (run.ack) for (const m of run.members) {
    if (run.ack.waiting.has(m.id)) m.send({ t: 'storyCut', id: run.ack.id } satisfies S2C);
  }
  run.ack = null;
  return 'done';
};

export const panels: Verb<Step<'panels'>> = {
  start(w, run, step) {
    run.objective = ''; run.point = null;
    play(w, run, readSeconds(step.panels.map((p) => `${p.caption ?? ''} ${p.text ?? ''}`)) + 20, { panels: step.panels });
  },
  tick: seen,
};

/** What a scene's camera is on: a cast member (their ped, followed), or a point. */
export function sceneFocus(w: World, run: Run, step: Step<'scene'>): [number, number] | number {
  const ref = step.focus ?? 'you';
  const [kind, id] = ref.split(':');
  const ped = kind === 'actor' ? actorPed(w, run, id) : undefined;
  const at = spotOf(w, run.host, ref, run);
  return ped ? ped.id : at ? [at.x, at.y] : 0;
}

export const scene: Verb<Step<'scene'>> = {
  start(w, run, step) {
    run.objective = ''; run.point = null;
    play(w, run, readSeconds(step.lines.map(([, t]) => t)), { scene: { focus: sceneFocus(w, run, step), zoom: step.zoom ?? 1, lines: bubbles(w, run, step.lines) } });
  },
  tick: seen,
};

export const say: Verb<Step<'say'>> = {
  start(w, run, step) {
    const pick = step.any?.length ? step.any[Math.floor(w.rng.next() * step.any.length)] : step.lines;
    if (!pick?.length) return;
    const lines = bubbles(w, run, pick);
    for (const m of run.members) m.send({ t: 'storyLines', lines } satisfies S2C);
  },
  tick: () => 'done',
};

export const text: Verb<Step<'text'>> = {
  start(_w, run, step) { for (const m of run.members) textTo(m, step.from, step.body); },
  tick: () => 'done',
};

export const wait: Verb<Step<'wait'>> = {
  start(w, run, step) { run.s.until = w.time + step.s; },
  tick: (w, run) => (w.time >= run.s.until ? 'done' : 'run'),
};
