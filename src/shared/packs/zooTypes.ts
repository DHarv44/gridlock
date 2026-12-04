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

/** A job at the zoo. `does` is the engine's verb for it:
 *  - 'care': each one looks after `per` animals; short of them, the animals fare worse.
 *  - 'cure': each one treats `per` sick animals a night.
 *  - 'guard': watches the grounds and the till.
 *  - 'sell': works the office window (the till that can be held up).
 *  `profession`: the PROFESSIONS id its holders take up (dress, title, shifts); they're census
 *  residents, hired post by post. `wage` is a day's pay, out of the till at midnight. `start` is how
 *  many the zoo has when it's bought; `most` is as many as it can take on. */
export interface ZooJob { id: string; name: string; does: 'care' | 'cure' | 'guard' | 'sell'; profession: string; wage: number; per: number; start: number; most: number }

/** A stand the owner can put up in one of the promenade's slots (Grounds.stalls; docs/ZOO.md slice 4).
 *  `model` is its art (art/zoo_stands.py), `size` its footprint and height (m: along the walk, deep,
 *  high), `price` what it costs to put up. The first of a kind makes the zoo a better day out:
 *  `draw` more visitors a day, and each stays `stay` hours longer. A stand with `sell` has a counter
 *  at its front, a vendor behind it (a census resident taking up `profession`, paid `wage` a day):
 *  while they're on, `share` of the visitors coming in buy, `spend` each, `serves` an hour at most. */
export interface ZooStand {
  id: string; name: string; model: string; size: [number, number, number]; price: number; draw: number; stay: number;
  sell?: { spend: number; share: number; serves: number; profession: string; wage: number };
}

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
  /** The jobs it can take people on for. */
  staff: ZooJob[];
  /** The stands it can put up along the promenade. */
  stands: ZooStand[];
  /** Who walks it (docs/ZOO.md slice 4b): residents on their day out, and for the rest of those the
   *  book has in, visitors from out of town dressed as ped archetype `tourist`; at most `most` about
   *  the grounds at once near a player. */
  visitors: { tourist: string; most: number };
  /** How often whoever's at the office window goes for a gun instead of the till (0..1). */
  office: { fightBack: number };
}
