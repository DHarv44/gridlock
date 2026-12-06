// A tuning garage's parts (nouns; what fitting one does lives in shared/garage.ts and the systems
// that read it). A part is fitted to one car and stays with it: bought once, it's that car's for
// good, and swapping back to a part it already has costs nothing.

/** Where a part goes on a car: one of each at a time. */
export type ModSlot = 'finish' | 'tires' | 'engine' | 'suspension' | 'lift' | 'nitrous' | 'decal' | 'armor';

/** What a vehicle must be marked as to take a part (VehicleSpec.armorable, VehicleSpec.liftable). */
export type PartNeeds = 'armorable' | 'liftable';

export interface CarPart {
  id: string;
  slot: ModSlot;
  name: string;
  price: number;
  /** One short line under its name in the garage. */
  blurb?: string;
  /** Every car has it to start with (free, fitted unless something else is): one per slot. */
  stock?: boolean;
  /** Only vehicles marked so take it. */
  needs?: PartNeeds;
  /** A paint finish: how the paint takes the light (0..1). `pearl`: a color shift at a glancing look. */
  paint?: { metalness: number; roughness: number; clearcoat?: number; pearl?: number };
  /** How it changes the way the car drives (shared/sim/tuning.ts): only on what the garage can tune. */
  tune?: PartTune;
  /** How it sits (shown to everyone): the body raised (+) or lowered (-) this far (m) over its
   *  wheels, and its wheels this much bigger (× their size). */
  stance?: { ride: number; wheels?: number };
  /** Tires with something on the tread that shows (client render/garageLooks.ts treadWheels). */
  tread?: 'chains' | 'studs';
  /** A nitrous kit: a bottle good for `seconds` of boost (held on the gallop action, in a car), the
   *  pull and top speed it gives (×), refilled at the garage for `refill`. */
  nitro?: { seconds: number; accel: number; maxSpeed: number; refill: number };
  /** Armor (with `needs: 'armorable'`): the car counts as armored (VehicleSpec.armored: small arms
   *  don't reach who's inside, no one drags them out), takes `hull` of the damage it would (×), and
   *  with `runFlats` no bullet punctures a tire. */
  armor?: { hull: number; runFlats?: boolean };
  /** A decal (shown to everyone): one of the engine's patterns (client render/decals.ts) in the
   *  pack's colors (hex); `text`: what a pattern with lettering says (a race number). */
  decal?: { pattern: DecalPattern; colors: number[]; text?: string };
}

/** The decal patterns the client can draw: twin stripes over the hood, roof and trunk; flames
 *  licking back along the sides; a checkered band along the sides; a lightning bolt down each side;
 *  a race number in a roundel on each door. */
export type DecalPattern = 'stripes' | 'flames' | 'checker' | 'bolt' | 'roundel';

/** A part's effect on the car's spec: multipliers (1, or absent: no change), except `topSpeed`, a cap
 *  (m/s), and `turnIn`, added. `traction` is how it copes with snow (VehicleSpec.traction); `grip`
 *  its hold on any road, dry included. */
export interface PartTune {
  grip?: number; traction?: number; accel?: number; maxSpeed?: number; topSpeed?: number;
  turnRate?: number; turnIn?: number; brake?: number; mass?: number;
  /** How loud it is on a bare road, 0..1 (chains clatter, studs buzz). */
  noise?: number;
}

/** A heading in the garage's menu and the slots it lists (in order). `paint`: it also offers a new
 *  coat of paint (the color chips). */
export interface GarageHeading { name: string; slots: ModSlot[]; paint?: boolean }

export interface GarageCatalog { menu: GarageHeading[]; parts: CarPart[] }

/** What's been done to a car: its parts fitted (by slot), the parts it has (bought: free to fit
 *  again), its paint (a palette index; absent, as it came), and the seconds of nitrous left in its bottle. */
export interface CarMods { fit: Partial<Record<ModSlot, string>>; own: string[]; color?: number; nitro?: number }

/** One of a character's cars and what's been done to it, as saved: its model (a pack vehicle id)
 *  and which car it is (`id`, kept on the car's registration in every room it's been in). A garage
 *  keeps only its cars' models, so in a room that hasn't seen that car the entry goes on one of
 *  their cars of that model that isn't another's (server systems/carMods.ts applyMods), and stays
 *  with that car there from then on. */
export interface CarModsOf { model: string; id?: string; mods: CarMods }
