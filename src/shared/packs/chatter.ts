// What ordinary people say when you walk up and talk to them (server systems/meet.ts): the
// universe's lines (Universe.chatter), picked by the engine from how they feel about you and what
// they're doing. A line may name them or you: {first} their first name, {you} yours.

/** How someone feels about you, in the steps the engine picks lines by (server game/feelings.ts):
 *  `stranger` never talked with you, `known` has but feels nothing either way. `saved`: you got them
 *  up off the ground once and they haven't turned on you since; `killer`: you killed them once
 *  (someone got them up again) and they hate you for it. */
export type Mood = 'hates' | 'wary' | 'stranger' | 'known' | 'friendly' | 'likes' | 'saved' | 'killer';

export interface Chatter {
  topics?: Record<import('../conversations').Topic, string> & { rumors: string[]; hiring: boolean };
  /** Their answer to you saying hello, by how they feel about you (no `saved` lines: their `likes`;
   *  no `killer` lines: their `hates`). Someone who owes you their life, or whom you killed, also
   *  says their line on seeing you. */
  greet: Partial<Record<'saved' | 'killer', string[]>> & Record<Exclude<Mood, 'saved' | 'killer'>, string[]>;
  /** Got up off the ground by you, to you, as they come around. */
  thanks?: string[];
  /** You're wanted, or have a gun out: they back off (and run). */
  scared: string[];
  /** Caught busy (working a post, in a hurry): a word, and they go on with it. */
  busy: string[];
}

/** As installed: every list there. */
export interface Lines { topics?: Chatter['topics']; greet: Record<Mood, string[]>; thanks: string[]; scared: string[]; busy: string[] }

const none = (): Record<Mood, string[]> => ({ hates: [], wary: [], stranger: [], known: [], friendly: [], likes: [], saved: [], killer: [] });

/** The installed universe's lines (packs/index.ts installUniverse); empty lists: just the card. */
export const CHATTER: Lines = { greet: none(), thanks: [], scared: [], busy: [] };

export function installChatter(c: Chatter | undefined): void {
  const g: Record<Mood, string[]> = { ...none(), ...c?.greet };
  if (!g.saved.length) g.saved = g.likes;
  if (!g.killer.length) g.killer = g.hates;
  CHATTER.topics = c?.topics;
  CHATTER.greet = g;
  CHATTER.thanks = c?.thanks ?? [];
  CHATTER.scared = c?.scared ?? [];
  CHATTER.busy = c?.busy ?? [];
}
