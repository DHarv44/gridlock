// What a sidewalk robot is called and how it talks (PedArchetype.rover.persona): a name or a unit
// number and a mood, picked as it rolls out; a line at a door when somebody's about to hear it, and
// a word when you walk up and press E (systems/faceTalk.ts hands those here).
import { dist } from '../../../shared/math';
import type { RoverPersona } from '../../../shared/packs/types';
import type { StoryBubble } from '../../../shared/protocol';
import { setTask } from '../ai/tasks';
import type { Ped, Player, TaskName } from '../entities';
import type { World } from '../world';

/** How far off a robot's heard (m); how often it speaks up at a door with someone about. */
const HEAR = 12, CHATTY = 0.5;
/** How long it stops for you (s). */
const CHAT_S = 6;
/** What it can be at and still stop for you. */
const IDLE = new Set<TaskName>(['wander', 'stand', 'chat', 'none']);

type Mood = RoverPersona['moods'][number];
const moods = new WeakMap<Ped, Mood>();

const pick = <T>(w: World, list: T[]): T => w.rng.pick(list);

/** A robot rolling out: its name (or unit number) and the mood it's in. */
export function christen(w: World, p: Ped): void {
  const persona = p.spec.rover!.persona;
  p.npcName = persona.names.length && w.rng.chance(persona.named)
    ? pick(w, persona.names)
    : persona.unit.replace('{n}', String(1000 + Math.floor(w.rng.next() * 9000)));
  moods.set(p, pick(w, persona.moods));
}

const moodOf = (w: World, p: Ped): Mood => {
  let m = moods.get(p);
  if (!m) moods.set(p, (m = pick(w, p.spec.rover!.persona.moods)));
  return m;
};

/** It says `text` over itself to everyone in earshot. */
function say(w: World, p: Ped, text: string, only?: Player): void {
  const line: StoryBubble = [p.npcName ?? p.spec.name, text, p.id, p.spec.rover!.blink];
  for (const pl of only ? [only] : w.players.values()) {
    const t = w.peds.get(pl.pid);
    if (!t) continue;
    const q = w.pedPos(t);
    if (dist(q.x, q.y, p.body.x, p.body.y) < HEAR) pl.send({ t: 'storyLines', lines: [line] });
  }
}

/** Anyone on foot near enough to hear it. */
function heard(w: World, p: Ped): boolean {
  for (const pl of w.players.values()) {
    const t = w.peds.get(pl.pid);
    if (!t || t.dead) continue;
    const q = w.pedPos(t);
    if (dist(q.x, q.y, p.body.x, p.body.y) < HEAR) return true;
  }
  return false;
}

/** At a door, picking an order up or dropping it off: now and then a word, if anyone's about. */
export function doorLine(w: World, p: Ped, stop: 'pickup' | 'drop'): void {
  if (!heard(w, p) || !w.rng.chance(CHATTY)) return;
  say(w, p, pick(w, moodOf(w, p)[stop]));
}

/** It speaks up in its mood: robbed, or back on its wheels after a knock. */
export function roverSays(w: World, p: Ped, what: 'robbed' | 'righted'): void {
  say(w, p, pick(w, moodOf(w, p)[what]));
}

/** A player walked up and pressed E: it stops, turns to them and says something in its mood. */
export function roverChat(w: World, pl: Player, you: Ped, p: Ped): string | null {
  if (!IDLE.has(p.ai!.task)) return null;
  setTask(p, 'chat', you.id, CHAT_S);
  say(w, p, pick(w, moodOf(w, p).chat), pl);
  return null;
}
