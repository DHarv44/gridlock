// Story verbs that keep going while the steps after them play: a dog guarding a yard (it goes for
// anyone on foot who comes in, nips, and gives up once they're well clear), and someone watching
// (whoever in the mission they see on their property sets a var: caught).
import { clamp, angleDiff } from '../../../../shared/math';
import type { S2C } from '../../../../shared/protocol';
import type { StoryStep } from '../../../../shared/story/types';
import { damagePed } from '../../combat/damage';
import type { Ped, Vehicle } from '../../entities';
import { spawnVehicle } from '../../factory';
import { textTo } from '../../missions/cell';
import { setTask } from '../../ai/tasks';
import type { World } from '../../world';
import { actorPed, modelOf, type Run, spotOf, standNear } from '../run';
import { lines } from './deliver';
import type { Verb } from './index';

type Step<K extends StoryStep['do']> = Extract<StoryStep, { do: K }>;
type Point = { x: number; y: number };

/** A dog: goes for someone this close (m) to its yard, gives up this far out, nips this hard (hp)
 *  this close (m), once a second. Home this close counts as home. */
const RANGE = 14, LEASH = 30, BITE = 4, NIP = 1.3, HOME = 1.5;
/** Watching: sees this far (m), this wide (rad); looks this far (rad) either side, every this long (s). */
const SEES = 18, CONE = 1.6, SWEEP = 0.9, PERIOD = 8;
/** Eyes and a body this high (m): a wall, fence or car taller than that is in the way. */
const EYE = 1.3;

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const crewOf = (w: World, run: Run): Ped[] => run.members.map((m) => w.peds.get(m.pid)).filter((p): p is Ped => !!p && !p.dead && !p.vehicle);
const send = (run: Run, m: S2C) => { for (const pl of run.members) pl.send(m); };

export const dog: Verb<Step<'dog'>> = {
  start(w, run, step) {
    run.dogs ??= [];
    if (step.stop) { const d = run.dogs.find((x) => x.id === step.id); if (d) letGo(w, d); run.dogs = run.dogs.filter((x) => x !== d); return; }
    const at = step.at && spotOf(w, run.host, step.at, run), guard = spotOf(w, run.host, step.guard ?? step.at ?? 'you', run) ?? at;
    if (!at || !guard) { run.failed = 'Nowhere for the dog.'; return; }
    const s = standNear(w, at.x, at.y, 2);
    const v = spawnVehicle(w, modelOf(step.model ?? 'dog'), s.x, s.y, s.angle);
    v.persistent = true;
    v.scripted = true;
    run.vehicles.set(step.id, v.id);
    run.spawned.push(v.id);
    run.dogs.push({ id: step.id, vid: v.id, home: { x: guard.x, y: guard.y }, step, after: 0, bitT: 0, barked: false });
  },
  tick: () => 'done',
};

export const watch: Verb<Step<'watch'>> = {
  start(w, run, step) {
    if (step.stop) { stopWatch(run); return; }
    const p = actorPed(w, run, step.actor), at = step.at ? spotOf(w, run.host, step.at, run) : null;
    if (!p) { run.failed = `Nobody to watch: ${step.actor}.`; return; }
    const face = at?.angle ?? p.body.angle;
    p.ai!.post = { x: at?.x ?? p.body.x, y: at?.y ?? p.body.y, angle: face };
    setTask(p, 'stand');
    run.watch = { pid: p.id, face, t0: w.time, step };
    send(run, { t: 'storySight', ped: p.id, range: step.range ?? SEES, cone: step.cone ?? CONE, face, sweep: step.sweep ?? SWEEP, period: step.period ?? PERIOD, at: 0 });
  },
  tick: () => 'done',
};

function stopWatch(run: Run): void {
  if (!run.watch) return;
  run.watch = null;
  send(run, { t: 'storySight', ped: 0 });
}

function letGo(w: World, d: { vid: number }): void {
  const v = w.vehicles.get(d.vid);
  if (!v) return;
  v.scripted = false;
  v.persistent = false;
  v.ctl.throttle = 0; v.ctl.steer = 0; v.ctl.sprint = false;
}

/** Heads a dog for a point (`gait`: its throttle); true once there. */
function head(v: Vehicle, to: Point, gait: number, there: number): boolean {
  if (far(v.body, to) <= there) { v.ctl.throttle = 0; v.ctl.steer = 0; return true; }
  v.ctl.steer = clamp(angleDiff(v.body.angle, Math.atan2(to.y - v.body.y, to.x - v.body.x)) * 2, -1, 1);
  v.ctl.throttle = gait;
  v.ctl.sprint = false;
  return false;
}

function tickDogs(w: World, run: Run): void {
  run.dogs = (run.dogs ?? []).filter((d) => {
    const v = w.vehicles.get(d.vid);
    if (!v || v.wrecked) return false;
    const range = d.step.range ?? RANGE, leash = d.step.leash ?? LEASH;
    const crew = crewOf(w, run);
    let after = crew.find((p) => p.id === d.after && far(p.body, d.home) <= leash);
    if (!after) {
      after = crew.filter((p) => far(p.body, d.home) <= range).sort((a, b) => far(a.body, v.body) - far(b.body, v.body))[0];
      if (after && !d.barked) { d.barked = true; lines(w, run, d.step.barks); }
    }
    d.after = after?.id ?? 0;
    if (!after) { head(v, d.home, 0.6, HOME); return true; }
    if (head(v, after.body, 1, NIP) && w.time - d.bitT >= 1) {
      d.bitT = w.time;
      damagePed(w, after, d.step.bite ?? BITE, 0, { melee: true });
    }
    return true;
  });
}

function tickWatch(w: World, run: Run): void {
  const watching = run.watch;
  if (!watching) return;
  const p = w.peds.get(watching.pid), st = watching.step;
  if (!p || p.dead) { stopWatch(run); return; }
  const face = watching.face + (st.sweep ?? SWEEP) * Math.sin(((w.time - watching.t0) / (st.period ?? PERIOD)) * Math.PI * 2);
  if (p.ai?.post) p.ai.post.angle = face;
  const area = st.area ? run.spots?.[st.area] : undefined, lot = area?.lot !== undefined ? w.city.lots[area.lot].rect : undefined;
  const inside = (q: Point) => !st.area || (lot ? q.x >= lot.x0 && q.x <= lot.x1 && q.y >= lot.y0 && q.y <= lot.y1 : !!area && far(q, area) < 12);
  const seen = crewOf(w, run).find((q) => inside(q.body) && far(q.body, p.body) <= (st.range ?? SEES)
    && Math.abs(angleDiff(face, Math.atan2(q.body.y - p.body.y, q.body.x - p.body.x))) <= (st.cone ?? CONE) / 2
    && !w.statics.raycast(p.body.x, p.body.y, q.body.x, q.body.y, EYE));
  if (!seen) return;
  run.vars[st.id] = 1;
  run.docked += st.dock ?? 0;
  lines(w, run, st.seen);
  if (st.text) for (const m of run.members) textTo(m, st.text.from, st.text.body);
  stopWatch(run);
}

/** Every tick of a run: its dogs and whoever's watching. */
export function tickGuards(w: World, run: Run): void {
  tickDogs(w, run);
  tickWatch(w, run);
}

/** The run's over: its dogs are let be (they stop chasing) and nobody's watching. */
export function releaseGuards(w: World, run: Run): void {
  for (const d of run.dogs ?? []) letGo(w, d);
  run.dogs = [];
  stopWatch(run);
}
