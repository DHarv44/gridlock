// Sidewalk robots that have woken up (PedArchetype.rover.awake; docs/STORY.md, Unit 404). At the
// start only the unit is awake (systems/unit404.ts); over the game days more of the fleet rolls
// out awake. An awake one still runs its orders, but it's desperate and paranoid: it mutters about
// the depot watching, stops now and then to huff canned air or WD-40, and treats each player it
// meets by their robot kill count (Player.robots.wrecked): friendly, wary (keeps away), hostile
// (goes for you on foot) or fleeing. The unit itself goes by what you did when you found it stuck.
import { dist } from '../../../shared/math';
import type { RoverAttitude, RoverAwake } from '../../../shared/packs/types';
import { setTask } from '../ai/tasks';
import type { Ped, Player } from '../entities';
import type { World } from '../world';
import { heard, speak } from './roverTalk';

/** How near a player it notices (m); how near before a wary one backs off, a hostile one comes
 *  for you, or a frightened one runs (m); seconds between its greetings, its warnings; how often
 *  (a tick) it mutters on its rounds with someone about. */
const NOTICE = 20, WARY = 6, HOSTILE = 12, FRIENDLY = 8, GREET_GAP = 45, WARN_GAP = 15, MUTTER = 0.015;

const awake = new WeakSet<Ped>();
export const isAwake = (p: Ped): boolean => awake.has(p);
export const wake = (p: Ped): void => { awake.add(p); };

/** As one rolls out: awake or not, by how far the awakening's spread (`perDay` of the fleet a
 *  game day, up to `most`). */
export function maybeWake(w: World, p: Ped): void {
  const a = p.spec.rover?.awake;
  if (a && w.rng.chance(Math.min(a.most, w.gameDay * a.perDay))) awake.add(p);
}

/** The awake unit (Unit 404) in this world: its ped, and when it can next turn up. */
export interface Unit { id?: number; back: number }
const units = new WeakMap<World, Unit>();
export function unitOf(w: World): Unit {
  let u = units.get(w);
  if (!u) units.set(w, (u = { back: 0 }));
  return u;
}
export const isUnit = (w: World, p: Ped): boolean => unitOf(w).id === p.id;

/** How an awake robot takes a player: by their kill count; the unit by what they did when they
 *  found it (helped it up: a friend; hurt it: wary at best). */
export function attitudeOf(w: World, p: Ped, pl: Player): RoverAttitude {
  const a = p.spec.rover!.awake!, rec = pl.robots;
  const n = rec?.wrecked ?? 0;
  const is = (a.attitude.find((s) => n <= s.upTo) ?? a.attitude[a.attitude.length - 1]).is;
  if (isUnit(w, p) && rec?.unit === 'helped' && is !== 'fleeing') return 'friendly';
  if (isUnit(w, p) && rec?.unit === 'hurt' && is === 'friendly') return 'wary';
  return is;
}

/** Its line for meeting `pl` (the unit greets whoever helped it as an old friend). */
export function meetLine(w: World, p: Ped, pl: Player): string {
  const a = p.spec.rover!.awake!, how = attitudeOf(w, p, pl);
  const lines = how === 'friendly' && isUnit(w, p) && pl.robots?.unit === 'helped' ? a.lines.remember : a.lines[how];
  return w.rng.pick(lines);
}

/** An awake one says something, its name in green. */
export const mutter = (w: World, p: Ped, text: string, only?: Player): void => speak(w, p, text, only, p.spec.rover!.awake!.blink);

interface Mind { huffAt: number; huffEnd?: number; greeted: number; warned: number }
const minds = new WeakMap<Ped, Mind>();

/** The nearest player on foot it can see, and how far. */
function nearest(w: World, p: Ped): { pl: Player; ped: Ped; d: number } | undefined {
  let best: { pl: Player; ped: Ped; d: number } | undefined;
  for (const pl of w.players.values()) {
    const t = w.peds.get(pl.pid);
    if (!t || t.dead) continue;
    const q = w.pedPos(t), d = dist(q.x, q.y, p.body.x, p.body.y);
    if (d < NOTICE && (!best || d < best.d)) best = { pl, ped: t, d };
  }
  return best;
}

/** Each population tick, an awake robot that's up: it meets players, huffs, mutters. True while
 *  it's busy huffing (its order waits). */
export function think(w: World, p: Ped): boolean {
  const a = p.spec.rover!.awake!, ai = p.ai!;
  let m = minds.get(p);
  if (!m) minds.set(p, (m = { huffAt: w.time + w.rng.range(a.huff.every[0], a.huff.every[1]), greeted: -GREET_GAP, warned: -WARN_GAP }));
  // Going for someone who's got into a car: it gives up.
  if (ai.task === 'attack') {
    const t = w.peds.get(ai.target);
    if (!t || t.vehicle || t.dead) setTask(p, 'none');
    return false;
  }
  if (m.huffEnd !== undefined) {
    if (w.time < m.huffEnd && ai.task === 'stand') return true;
    delete m.huffEnd;
    return false;
  }
  const near = nearest(w, p);
  if (near && ai.task !== 'flee' && ai.task !== 'chat' && meet(w, p, a, m, near)) return false;
  if (ai.task === 'wander' && w.time >= m.huffAt) {
    m.huffAt = w.time + w.rng.range(a.huff.every[0], a.huff.every[1]);
    m.huffEnd = w.time + a.huff.for;
    ai.post = { x: p.body.x, y: p.body.y, angle: p.body.angle, doing: w.rng.pick(a.huff.doing) };
    setTask(p, 'stand');
    if (heard(w, p)) mutter(w, p, w.rng.pick(a.lines.huff));
    return true;
  }
  if (ai.task === 'wander' && near && w.rng.chance(MUTTER)) mutter(w, p, w.rng.pick(a.lines.paranoid));
  return false;
}

/** A player nearby: what it does about them. True when it's set off (away, or at them). */
function meet(w: World, p: Ped, a: RoverAwake, m: Mind, near: { pl: Player; ped: Ped; d: number }): boolean {
  const how = attitudeOf(w, p, near.pl), { x, y } = near.ped.body;
  if (how === 'friendly') {
    if (near.d < FRIENDLY && w.time - m.greeted > GREET_GAP) { m.greeted = w.time; mutter(w, p, meetLine(w, p, near.pl)); }
    return false;
  }
  const warn = (): void => { if (w.time - m.warned > WARN_GAP) { m.warned = w.time; mutter(w, p, w.rng.pick(a.lines[how])); } };
  if (how === 'wary' && near.d < WARY) { warn(); setTask(p, 'flee', near.ped.id, x, y); return true; }
  if (how === 'fleeing') { warn(); setTask(p, 'flee', near.ped.id, x, y); return true; }
  if (how === 'hostile' && near.d < HOSTILE && !near.ped.vehicle) { warn(); setTask(p, 'attack', near.ped.id); return true; }
  return false;
}
