// Crewmates on a story mission (docs/ACT1.md, Multiplayer). Whoever starts one hosts it, at their
// place in the story. Their crewmates in the room get a call from them asking them along; pick up
// while it's still getting going (before the first step that sets off: a `go` or a `deliver`) and
// you're brought to its start and play it with them. Anyone in no crew, or another crew, is never
// pulled in: they play their own, once this one's done (one run of a mission at a time).
import { Mode, type S2C } from '../../../shared/protocol';
import type { Player } from '../entities';
import { unseatPed } from '../factory';
import type { World } from '../world';
import { bubbles, type Run, standNear } from './run';
import { sceneFocus } from './verbs/talk';

/** Rings a player on the host's behalf (missions/cell.ts ringFrom): false if their phone's busy. */
export type Ring = (pl: Player, id: string, name: string, sub: string, answered: (yes: boolean) => void) => boolean;

/** Whether a run is still getting going: no step yet that sets off. */
export function opening(run: Run): boolean {
  if (run.retrying) return run.step === run.mission.checkpoints?.[0];
  const off = run.mission.steps.findIndex((s) => s.do === 'go' || s.do === 'deliver');
  return off < 0 || run.step < off;
}

/** Able to be asked along: here, alive, not busted. */
export function able(w: World, pl: Player): boolean {
  const p = w.peds.get(pl.pid);
  return !!p && !p.dead && !pl.down && !pl.jailed && pl.mode !== Mode.Busted && pl.mode !== Mode.Dead;
}

/** What a crewmate is busy with that joining would end (a job, or a story mission of their own),
 *  as the call names it; null: nothing. `drop` ends it. */
export interface Busy { what: (pl: Player) => string | null; drop: (pl: Player, why: string) => void }

/** The call's id on the phone: unique to the run. */
export const callId = (run: Run) => `crew:${run.host.id}:${run.mission.id}`;

/** Each crewmate gets a call from the host; `join` takes those who say yes in time. One busy with
 *  something of their own is told answering drops it, and picking up is choosing to; one who got
 *  busy after the call went out is asked again before anything's dropped. */
export function askCrew(w: World, run: Run, mates: Player[], ring: Ring, busy: Busy, join: (pl: Player) => void): void {
  const host = run.host, id = callId(run), title = run.mission.title;
  const over = () => run.failed || !run.members.includes(host) || host.storyRun !== run;
  const call = (pl: Player, warned: string | null) => {
    const sub = warned ? `Wants you on "${title}". Answering drops your ${warned}.` : `Wants you on "${title}"`;
    return ring(pl, id, host.name, sub, (yes) => {
      if (!yes) return;
      if (over()) { w.notify('info', `${host.name}'s mission is over.`, pl); return; }
      if (!opening(run)) { w.notify('info', `${host.name} has already set off.`, pl); return; }
      if (!able(w, pl) || pl.storyRun === run) return;
      const now = busy.what(pl);
      if (now && now !== warned) { call(pl, now); return; }
      if (now) busy.drop(pl, `You left your ${now} for ${host.name}'s.`);
      join(pl);
    });
  };
  for (const pl of mates) if (able(w, pl) && pl.storyRun !== run) call(pl, busy.what(pl));
}

/** A crewmate joining late sees what they missed: every comic panel so far, then the scenes so far
 *  as one (the last one's camera). Joining during a scene adds them to its wait. */
export function catchUp(w: World, run: Run, pl: Player): void {
  const seen = run.mission.steps.slice(0, run.step + 1);
  const panels = seen.flatMap((s) => (s.do === 'panels' ? s.panels : []));
  const scenes = seen.filter((s) => s.do === 'scene');
  const last = scenes[scenes.length - 1];
  if (!panels.length && !last) return;
  const scene = last && { focus: sceneFocus(w, run, last), zoom: last.zoom ?? 1, lines: bubbles(w, run, scenes.flatMap((s) => s.lines)) };
  run.ack?.waiting.add(pl.id);
  pl.send({ t: 'storyPlay', id: run.ack?.id ?? 0, ...(panels.length ? { panels } : {}), ...(scene ? { scene } : {}) } satisfies S2C);
}

/** Brings a joining crewmate to the mission's start: out of any vehicle, standing near the host. */
export function bringTo(w: World, pl: Player, at: { x: number; y: number }): void {
  const p = w.peds.get(pl.pid);
  if (!p) return;
  if (p.vehicle) unseatPed(w, p, false);
  const s = standNear(w, at.x, at.y, 5);
  p.body.x = s.x; p.body.y = s.y; p.body.vx = p.body.vy = 0; p.body.angle = s.angle;
  pl.send({ t: 'msg', kind: 'info', text: 'You\'re on the mission.' } satisfies S2C);
}
