// Story missions (docs/MISSIONS.md, docs/PLAN.md Q): a mission is a pack noun, a JSON file under a
// universe's content/story/ listing its steps; the server runs the steps with its verbs
// (server/game/story/verbs/) and the client plays the scenes, panels and bubbles. Nothing here
// names a character or a place: the content does.

/** Where something is: `place:<property id>` (the nearest of that kind of place to the player),
 *  `bay:<place id>` (the free bay nearest the player in that place's van lot, world/fleetLot.ts),
 *  `you` (the player who started it), `actor:<id>` (one of the mission's cast, spawned),
 *  `vehicle:<id>` (one of the mission's vehicles), `district:<name>` (the middle of a district), or
 *  one of a `street`'s houses: `house:<id>` (the step at its front door, facing out), `lawn:<id>`
 *  (its front yard, facing the street), `yard:<id>` (its back yard), `kerb:<id>` (the curb outside
 *  it) or `inside:<id>` (its front room). */
export type SpotRef = string;

/** A line said in a scene or on the way: who says it (`you`, or a cast id), and what. Lines are
 *  read as bubbles (no voice yet); a line's breaks are kept. */
export type StoryLine = [who: string, text: string];

/** How many: exactly this, or [least, most] picked each time it's played. */
export type Count = number | [number, number];

/** One comic panel: a drawing from the client's panel art (story/panelArt.ts), a caption over it,
 *  and words in it (a screen's text, a sign). */
export interface StoryPanel { art?: string; caption?: string; text?: string }

/** Someone in the mission: the ped archetype they're drawn and act as, the name their bubbles show,
 *  and their color. */
export interface StoryActor { arch: string; name: string; color?: string }

/** Signature drops on a route: `drops` of them (anywhere on it), where the customer takes `wait`
 *  seconds to come down; you stand at the door with the box until they do. `who`: the cast member
 *  who comes to each door (in turn, round again), `lines`: what's said when each does. */
export interface StorySign { drops: Count; wait: Count; who: string[]; lines?: StoryLine[][] }

/** A route against the clock: `s` seconds, plus `perDrop` a drop, `perKm` a km of the route (from
 *  the start, through every drop) and each signature's wait, so a long route isn't an unfair one.
 *  Over it: the var `late` (seconds), and `dock` $ off the pay a minute late. */
export interface RouteClock { s: number; perDrop?: number; perKm?: number; dock?: number }

/** A step: `do` names the verb, the rest is its own. `objective` (where a verb takes one) is the line
 *  under the radar while it runs. `if`: only when the run's var of that name (see `clock`, `meter`)
 *  is set (not zero); `"!late"`: only when it isn't. */
export type StoryStep = StepKind & { if?: string };

type StepKind =
  /** Comic panels, full screen; moves on when everyone has read them. */
  | { do: 'panels'; panels: StoryPanel[] }
  /** A cutscene: letterbox bars, the camera on `focus` (pushed in by `zoom`), the lines as bubbles
   *  over whoever says them; moves on when everyone has seen it. */
  | { do: 'scene'; focus?: SpotRef; zoom?: number; lines: StoryLine[] }
  /** Bubbles while you play (in the car, on the way); doesn't wait. `any`: one of these exchanges,
   *  picked at random, instead (a repeat job's lines vary). */
  | { do: 'say'; lines?: StoryLine[]; any?: StoryLine[][] }
  /** A text to the phone, from whoever (`from` as the phone shows it). */
  | { do: 'text'; from: string; body: string }
  /** Puts a cast member at a spot (`near`: within that many meters, on the sidewalk), standing. One
   *  riding in a vehicle close by gets out and walks there instead. */
  | { do: 'spawn'; actor: string; at: SpotRef; near?: number }
  /** Puts a vehicle (a pack id) at a spot, parked at the curb nearest it (an animal: right there). */
  | { do: 'vehicle'; id: string; model: string; at: SpotRef; color?: number }
  /** Get in `vehicle` to drive; the `riders` (cast ids) get in beside you. */
  | { do: 'board'; vehicle: string; riders?: string[]; objective: string }
  /** Go to a spot (`radius` m; on foot or `driving` there). */
  | { do: 'go'; to: SpotRef; radius?: number; driving?: boolean; objective: string }
  /** A delivery route in `vehicle`: `drops` from `from`, `inside` of them to a business (a shop's,
   *  bar's or office lobby's counter, on the ground floor) and the rest to a house's front door (a
   *  number, or [least, most] picked each time), picked at random from all the city's, so no two
   *  routes are alike; each: pull up at the curb, take a box from the van, carry it to the door (or
   *  in to the counter). `arrive` lines play on pulling up at each drop, `say` lines when each is
   *  done (one exchange per drop, in order; `shuffle`: drawn at random instead, each once). A
   *  signature is only ever at a house. */
  | { do: 'deliver'; vehicle: string; from: SpotRef; drops: Count; inside?: Count; arrive?: StoryLine[][]; say?: StoryLine[][]; shuffle?: boolean; sign?: StorySign; clock?: RouteClock }
  /** A clock on what's left of the run: the job panel counts `s` seconds down, then how far over;
   *  `dock`: $ off the pay a minute over. `stop`: stops it and keeps how late it ran as the var
   *  `late` (seconds). */
  | { do: 'clock'; s?: number; dock?: number; stop?: boolean }
  /** A need, a bar named `label` on the job panel, that fills as you drive (full after `fill` s at
   *  the wheel). Standing inside one of the `empty` places (pack ids) empties it in `rest` s, but
   *  each second in there is kept as the var `id` (seconds) and docks `dock` $ a minute. `warn`
   *  lines once it's nearly full; `full` lines when it fills, and it starts over. `stop`: it's
   *  taken off. Lines can say a var: "{id}" reads as a time ("4 minutes"). */
  | { do: 'meter'; id: string; label?: string; fill?: number; empty?: string[]; rest?: number; dock?: number; warn?: StoryLine[]; full?: StoryLine[]; stop?: boolean }
  /** A row of houses side by side on one street, named for the run: `houses` are their ids, in order
   *  along it (spots `house:`, `lawn:`, `yard:`, `kerb:` + id, and `inside:` in its front room). The
   *  same street every time (the row nearest `near`, at least `min` m off, in a `zone`), so a
   *  character can live there. `walkIn`: houses that must have rooms to walk into. `decorate`: a
   *  house's own holiday decorations, by its id (`laser`: a laser projector's dots over it). */
  | { do: 'street'; near: SpotRef; houses: string[]; zone?: string; min?: number; walkIn?: string[]; decorate?: Record<string, string> }
  /** A box from `vehicle` to a house's door (`at`): grab one from the back (unless you're carrying
   *  one), carry it there, knock (`knock` s); `who` (a cast member) comes to the door, or nobody
   *  does. Then `lines`, and the box is handed over, or (`keep`) you're still holding it. */
  | { do: 'door'; at: SpotRef; vehicle: string; who?: string; knock?: number; keep?: boolean; objective?: string; lines?: StoryLine[] }
  /** Pick something up at a spot: you're carrying it (a `door` step hands it over). */
  | { do: 'pickup'; at: SpotRef; objective: string; lines?: StoryLine[] }
  /** A dog (`model`, an animal pack id; `name` in its barks) put at `at` that guards `guard` (else
   *  `at`): it goes for anyone on foot within `range` m of it, nips (`bite` hp a second), and gives up
   *  past `leash` m, back home. `barks` once when it first goes for someone. Stays till the end, or
   *  `stop`. */
  | { do: 'dog'; id: string; model?: string; name?: string; at?: SpotRef; guard?: SpotRef; range?: number; leash?: number; bite?: number; barks?: StoryLine[]; stop?: boolean }
  /** A cast member watching (`actor`, from `at`, facing the way that spot faces), looking `sweep`
   *  radians either side every `period` s; seeing anyone in the mission (within `range` m, `cone`
   *  radians wide, nothing in the way) inside `area`'s lot sets the var `id`, docks `dock` $, and
   *  says `seen` (once). The client draws what they can see. `stop`: they stop. */
  | { do: 'watch'; id: string; actor: string; at?: SpotRef; area?: SpotRef; range?: number; cone?: number; sweep?: number; period?: number; dock?: number; seen?: StoryLine[]; text?: { from: string; body: string }; stop?: boolean }
  /** A vehicle (`id`, a pack `model`) on the road in a `zone`, at least `min` m from you, with a cast
   *  member (`driver`) at the wheel going round that part of town till the end, or `stop`. If its back
   *  doors are shot open (spec.cargoDoors), `notice` s later the driver notices and radios it in:
   *  `stars` for everyone in it, `lines`, a `text`, and the var `noticed`. */
  | { do: 'loop'; id: string; model?: string; driver?: string; zone?: string; min?: number; color?: number; notice?: { after: number; stars?: number; lines?: StoryLine[]; text?: { from: string; body: string } }; stop?: boolean }
  /** Follow a vehicle: `s` seconds within `near` m of it, all told. Once you've caught it up, more
   *  than `lose` m behind fails it. */
  | { do: 'tail'; vehicle: string; s: number; near?: number; lose?: number; objective: string }
  /** Shoot a truck's back doors open (spec.cargoDoors); `tyres`: said if a tire goes instead.
   *  `shooters`: cast riding with you who shoot at the doors too, each with this gun (a pack weapon id). */
  | { do: 'doors'; vehicle: string; lose?: number; objective: string; tyres?: StoryLine[]; shooters?: { actor: string; weapon: string }[] }
  /** Pick up what fell out of it (the objective counts what you've got): done once there's nothing
   *  left lying there or in it, or you've `least` and have driven off. None at all fails it. */
  | { do: 'collect'; vehicle: string; least?: number; objective: string }
  /** A gun (a pack weapon id, `ammo` rounds) for everyone in it. */
  | { do: 'arm'; weapon: string; ammo?: number; lines?: StoryLine[] }
  /** Lose the police: done once nobody in it is wanted (and a `loop`'s driver who's yet to notice
   *  has called it in). */
  | { do: 'escape'; objective: string }
  /** Hand over every `item` (a pack item id) anyone in it has, at a spot: kept as the var `id`
   *  (default `handed`), `each` $ a one on top of the pay, then `lines`. None fails it. */
  | { do: 'handin'; item: string; at: SpotRef; id?: string; each?: number; objective: string; lines?: StoryLine[] }
  /** Wait this many seconds. */
  | { do: 'wait'; s: number }
  /** Cast members go about their business (and are let go); `all`: everyone the mission spawned. */
  | { do: 'dismiss'; actors?: string[] };

export interface StoryMission {
  /** act.scene: "1.1". */
  id: string;
  title: string;
  /** Who it comes from, as the marker and the job panel show it, and their color. */
  giver: string;
  color: string;
  /** Safe re-entry steps, beginning at the mission vehicle. */
  checkpoints?: number[];
  portrait?: 'courier' | 'driver';
  /** Missions done first. */
  needs: string[];
  /** Remember the name used for this milestone on the character's next rename. */
  rememberName?: boolean;
  /** Only offered under a different name after receiving credit for this mission. */
  aliasAfter?: string;
  /** Game days that go by after those are done before this one opens (time to drive around). */
  gap?: number;
  /** A job, not a chapter: open again as soon as it's done (no story credit, and several players can
   *  run it at once), until `until` is passed (a later mission that ends it: being fired). */
  repeat?: boolean;
  until?: string;
  /** Where its marker stands, and (optionally) a text sent once it's there for you: that sends
   *  you there (your objective until you start it). `urgent`: and nobody rings with other work
   *  (crews, payphones) until you've started it. */
  start: { at: SpotRef; text?: { from: string; body: string }; urgent?: boolean };
  cast: Record<string, StoryActor>;
  steps: StoryStep[];
  /** Paid when it's passed. */
  pay?: number;
  /** XP for everyone on it when it's passed (else RULES.xp.story). */
  xp?: number;
}

/** A marker for a mission you can start: [mission id, title, giver, color, x, y]. */
export type StoryMarker = [string, string, string, string, number, number];
