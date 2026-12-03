// Story verbs for the crooked side of a job: a gun handed over (`arm`), losing the police (`escape`),
// and handing over what you took (`handin`: everyone's, at a spot, paid for on top).
import { itemIndex, weaponIndex } from '../../../../shared/packs';
import type { StoryStep } from '../../../../shared/story/types';
import { MarkKind } from '../../../../shared/marks';
import { dropThings } from '../../items/loot';
import { isGun, removeWhere } from '../../items/gear';
import { giveGun } from '../../items/gearGuns';
import { spotOf } from '../run';
import { lines } from './deliver';
import type { Verb } from './index';

type Step<K extends StoryStep['do']> = Extract<StoryStep, { do: K }>;
type Point = { x: number; y: number };

/** This close (m), on foot, you're there to hand it over. */
const AT = 2.5;

export const arm: Verb<Step<'arm'>> = {
  start(w, run, step) {
    const wi = weaponIndex(step.weapon);
    for (const m of run.members) {
      const p = w.peds.get(m.pid);
      if (!p || p.dead) continue;
      // In its slot even if there's no room: what was there is put down.
      const got = giveGun(m.gear, p, wi, step.ammo ?? 34, false, true);
      if (got.out) dropThings(w, p.body.x, p.body.y, [got.out]);
      if (got.wi >= 0) p.wi = got.wi;
    }
    lines(w, run, step.lines);
  },
  tick: () => 'done',
};

export const escape: Verb<Step<'escape'>> = {
  start(_w, run, step) { run.objective = step.objective; run.point = null; },
  // (A driver who's yet to notice their doors open will: there's no getting away before they call it in.)
  tick: (_w, run) => (run.members.some((m) => m.wanted > 0) || run.loops?.some((l) => l.opened && l.step.notice && !l.noticed) ? 'run' : 'done'),
};

export const handin: Verb<Step<'handin'>> = {
  start(w, run, step) {
    const at = spotOf(w, run.host, step.at, run);
    if (!at) { run.failed = 'Nowhere to take it.'; return; }
    run.s.at = { x: at.x, y: at.y };
    run.objective = step.objective;
    run.point = { ...run.s.at, kind: MarkKind.Drop };
  },
  tick(w, run, step) {
    const at = run.s.at as Point;
    const there = run.members.some((m) => { const p = w.peds.get(m.pid); return !!p && !p.dead && !p.vehicle && Math.hypot(p.body.x - at.x, p.body.y - at.y) <= AT; });
    if (!there) return 'run';
    const item = itemIndex(step.item);
    let n = 0;
    for (const m of run.members) for (const t of removeWhere(m.gear, (t) => !isGun(t) && t.i === item)) n += isGun(t) ? 0 : t.n;
    if (!n) { run.failed = 'You\'ve nothing to hand over.'; return 'run'; }
    run.vars[step.id ?? 'handed'] = n;
    run.bonus = (run.bonus ?? 0) + n * (step.each ?? 0);
    lines(w, run, step.lines);
    return 'done';
  },
};
