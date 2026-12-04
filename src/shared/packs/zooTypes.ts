// What a zoo you can own is made of (ServiceSpec.zoo; docs/ZOO.md): the nouns. The rules that run it
// (who comes, what they pay, how the animals fare) are the engine's (shared/zoo/, server/game/zoo/),
// so a pack could make the same verbs a wildlife park or a circus menagerie.

/** What a species wants of its pen: the grounds it likes (best first), whether it wants a pool and a
 *  shelter, whether it's dangerous (only behind a glass front), the room each wants (m²), and how many
 *  it likes together. */
export interface ZooWants { grounds: string[]; pool?: boolean; shelter?: boolean; glass?: boolean; room: number; herd: [number, number] }

/** One species it can keep: `animal` a vehicle id that `grazes`. `price` to buy one in, `feed` a day
 *  each, `draw` how many visitors one brings in a day at a fair price (the first of a kind draws
 *  most; more of them add less). */
export interface ZooSpecies { animal: string; price: number; feed: number; draw: number; wants: ZooWants }

/** A pen floor it can lay: its name and colour. */
export interface ZooGround { id: string; name: string; color: string }

export interface ZooSpec {
  /** What the zoo sells for. */
  price: number;
  /** The ticket: what it starts at, the price people think fair, and the most it can be set to. */
  ticket: { start: number; fair: number; max: number };
  /** The gates' hours (game hours, open..close). */
  hours: [number, number];
  /** How many come in a day with nothing to see (the grounds, the walk). */
  base: number;
  species: ZooSpecies[];
  /** The floors a pen can have (an exhibit's `ground` colour is the one it starts with). */
  grounds: ZooGround[];
  /** What the works cost: a new floor, a pool dug, a shelter put up, the front glazed. */
  build: { ground: number; pool: number; shelter: number; glass: number };
}
