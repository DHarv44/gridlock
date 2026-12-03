// Story missions (docs/MISSIONS.md, docs/PLAN.md Q): a mission is a pack noun, a JSON file under a
// universe's content/story/ listing its steps; the server runs the steps with its verbs
// (server/game/story/verbs/) and the client plays the scenes, panels and bubbles. Nothing here
// names a character or a place: the content does.

/** Where something is: `place:<property id>` (the nearest of that kind of place to the player),
 *  `you` (the player who started it), `actor:<id>` (one of the mission's cast, spawned), or
 *  `vehicle:<id>` (one of the mission's vehicles). */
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
 *  and their colour. */
export interface StoryActor { arch: string; name: string; color?: string }

/** A step: `do` names the verb, the rest is its own. `objective` (where a verb takes one) is the line
 *  under the radar while it runs. */
export type StoryStep =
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
  /** Puts a cast member at a spot (`near`: within that many metres, on the pavement), standing. */
  | { do: 'spawn'; actor: string; at: SpotRef; near?: number }
  /** Puts a vehicle (a pack id) at a spot, parked at the kerb nearest it. */
  | { do: 'vehicle'; id: string; model: string; at: SpotRef; color?: number }
  /** Get in `vehicle` to drive; the `riders` (cast ids) get in beside you. */
  | { do: 'board'; vehicle: string; riders?: string[]; objective: string }
  /** Go to a spot (`radius` m; on foot or `driving` there). */
  | { do: 'go'; to: SpotRef; radius?: number; driving?: boolean; objective: string }
  /** A delivery route in `vehicle`: `drops` homes from `from`, `upstairs` of them up in a flat (a
   *  number, or [least, most] picked each time), picked at random from all the city's homes and
   *  flats, so no two routes are alike; each: park near the door, take a box out of the back, carry
   *  it to the door. `arrive` lines play on pulling up at each drop, `say` lines when each is done
   *  (one exchange per drop, in order; `shuffle`: drawn at random instead, each once). */
  | { do: 'deliver'; vehicle: string; from: SpotRef; drops: Count; upstairs?: Count; arrive?: StoryLine[][]; say?: StoryLine[][]; shuffle?: boolean }
  /** Wait this many seconds. */
  | { do: 'wait'; s: number }
  /** Cast members go about their business (and are let go); `all`: everyone the mission spawned. */
  | { do: 'dismiss'; actors?: string[] };

export interface StoryMission {
  /** act.scene: "1.1". */
  id: string;
  title: string;
  /** Who it comes from, as the marker and the job panel show it, and their colour. */
  giver: string;
  color: string;
  /** Missions done first. */
  needs: string[];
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

/** A marker for a mission you can start: [mission id, title, giver, colour, x, y]. */
export type StoryMarker = [string, string, string, string, number, number];
