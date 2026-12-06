// What a sidewalk robot is called and how it talks (PedArchetype.rover.persona): a name or a unit
// number and a mood, picked as it rolls out; a line at a door when somebody's about to hear it, a
// shout when it's robbed, a complaint once it's back up. Pressing E at one: systems/roverChat.ts.
import { dist } from '../../../shared/math';
import type { RoverPersona } from '../../../shared/packs/types';
import type { StoryBubble } from '../../../shared/protocol';
import type { Ped, Player } from '../entities';
import type { World } from '../world';

/** How far off a robot's heard (m); how often it speaks up at a door with someone about. */
const HEAR = 12, CHATTY = 0.5;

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

/** It says `text` over itself to everyone in earshot (or just `only`), its name in `color`. */
export function speak(w: World, p: Ped, text: string, only?: Player, color = p.spec.rover!.blink): void {
  const line: StoryBubble = [p.npcName ?? p.spec.name, text, p.id, color];
  for (const pl of only ? [only] : w.players.values()) {
    const t = w.peds.get(pl.pid);
    if (!t) continue;
    const q = w.pedPos(t);
    if (dist(q.x, q.y, p.body.x, p.body.y) < HEAR) pl.send({ t: 'storyLines', lines: [line] });
  }
}

/** Anyone on foot near enough to hear it. */
export function heard(w: World, p: Ped): boolean {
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
  speak(w, p, pick(w, moodOf(w, p)[stop]));
}

/** A line in its mood: robbed, back on its wheels after a knock (or helped back onto them), a word
 *  with you, or handing you your order (to `only`). */
export function roverSays(w: World, p: Ped, what: 'robbed' | 'righted' | 'helped' | 'chat' | 'drop', only?: Player): void {
  const mood = moodOf(w, p);
  speak(w, p, pick(w, what === 'helped' ? mood.helped ?? mood.righted : mood[what]), only);
}
