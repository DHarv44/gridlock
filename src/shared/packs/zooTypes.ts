// What a zoo you can own is made of (ServiceSpec.zoo; docs/ZOO.md): the nouns. The rules that run it
// (who comes, what they pay, how the animals fare) are the engine's (shared/zoo/, server/game/zoo/),
// so a pack could make the same verbs a wildlife park or a circus menagerie.

/** One species it can keep: `animal` a vehicle id that `grazes`. `price` to buy one in, `feed` a day
 *  each, `draw` how many visitors one brings in a day at a fair price (the first of a kind draws
 *  most; more of them add less). */
export interface ZooSpecies { animal: string; price: number; feed: number; draw: number }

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
}
