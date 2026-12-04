// What ordinary people say when you walk up and talk to them (server systems/meet.ts): the
// universe's lines (Universe.chatter), picked by the engine from how they feel about you and what
// they're doing. A line may name them or you: {first} their first name, {you} yours.

/** How someone feels about you, in the steps the engine picks lines by (server game/feelings.ts):
 *  `stranger` never talked with you, `known` has but feels nothing either way. */
export type Mood = 'hates' | 'wary' | 'stranger' | 'known' | 'friendly' | 'likes';

export interface Chatter {
  /** Their answer to you saying hello, by how they feel about you. */
  greet: Record<Mood, string[]>;
  /** You're wanted, or have a gun out: they back off (and run). */
  scared: string[];
  /** Caught busy (working a post, in a hurry): a word, and they go on with it. */
  busy: string[];
}

/** The installed universe's lines (packs/index.ts installUniverse); empty lists: just the card. */
export const CHATTER: Chatter = {
  greet: { hates: [], wary: [], stranger: [], known: [], friendly: [], likes: [] },
  scared: [],
  busy: [],
};

export function installChatter(c: Chatter | undefined): void {
  CHATTER.greet = { hates: [], wary: [], stranger: [], known: [], friendly: [], likes: [], ...c?.greet };
  CHATTER.scared = c?.scared ?? [];
  CHATTER.busy = c?.busy ?? [];
}
