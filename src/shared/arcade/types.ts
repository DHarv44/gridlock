// What an arcade cabinet's game is (one file each in shared/arcade, listed in shared/arcade/index.ts;
// its look in client/arcade). Every game is a small deterministic simulation: started from a seed and
// stepped at a fixed 60 a second by what the stick and buttons are doing, so the same inputs always
// play out the same way. The cabinet's attract mode is the same game played by its own `demo` hands.
// The server (systems/arcade.ts) keeps each cabinet's high-score table and sells the plays.

/** The stick (-1..1 each way, +y down the screen) and the two buttons, this step. */
export interface PadIn { x: number; y: number; a: boolean; b: boolean }
export const NO_INPUT: PadIn = { x: 0, y: 0, a: false, b: false };

/** Seconds a step. */
export const STEP = 1 / 60;

/** One line of a cabinet's high-score table: three-letter initials, the score, who it was. */
export interface ArcadeRow { n: string; s: number; by?: string }
/** How many lines a high-score table keeps. */
export const BOARD_ROWS = 10;

export interface ArcadeGame<S = unknown> {
  id: string;
  /** The name on its marquee. */
  name: string;
  /** What kind of game it is, in a word or two ("Brick-breaker"). */
  genre: string;
  /** Its colours: the marquee and the cabinet's trim. */
  colors: { main: string; accent: string };
  /** The instruction card on its attract screen, a line each. */
  howTo: string[];
  /** The screen, in its own pixels (drawn scaled up, pixel-sharp). */
  w: number;
  h: number;
  /** More than this many points a second of play can't be had: a score past it isn't taken. */
  maxPerSec: number;
  /** The table a cabinet comes with from the factory, best first. */
  seed: [string, number][];
  /** How many can play one game together, up to MAX_SEATS (client/arcade/link.ts keeps their
   *  machines in step); 1 or unset, a game for one. */
  players?: number;
  /** `players`: how many are playing (1 unless the game takes more). */
  start(seed: number, players?: number): S;
  /** `others`: the other seats' inputs in a game for several (seat 1 first). */
  step(s: S, input: PadIn, others?: PadIn[]): void;
  /** A seat's player has left the cabinet: their side plays itself from now on. */
  leave?(s: S, seat: number): void;
  over(s: S): boolean;
  /** `seat`: whose (0 the one who put the first coin in, then in the order they joined). */
  score(s: S, seat?: number): number;
  /** The attract mode's player: what it does with the stick this step. */
  demo(s: S): PadIn;
}

/** A small seeded random number generator kept in a game's state (mulberry32), so a game replays
 *  exactly from its seed. */
export function rand(s: { rng: number }): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The most players one cabinet takes in a game. */
export const MAX_SEATS = 6;

/** In a game for several, how many steps after it's pressed an input takes effect (on every machine
 *  alike), time for it to reach the others; the first this many steps have nothing pressed. */
export const LINK_DELAY = 8;

/** A stick-and-buttons as one character, for sending a shared game's inputs (and the same rounding
 *  applied to every player's own, so every machine steps on exactly the same inputs). The
 *  stick across in five steps, up and down in three. */
export function packInput(p: PadIn): string {
  const xi = Math.max(0, Math.min(4, Math.round((p.x + 1) * 2))), yi = p.y < -0.5 ? 0 : p.y > 0.5 ? 2 : 1;
  return String.fromCharCode(48 + ((xi * 3 + yi) * 2 + (p.a ? 1 : 0)) * 2 + (p.b ? 1 : 0));
}
export function unpackInput(c: string): PadIn {
  const v = c.charCodeAt(0) - 48, b = v & 1, a = (v >> 1) & 1, xy = v >> 2;
  return { x: Math.floor(xy / 3) / 2 - 1, y: (xy % 3) - 1, a: !!a, b: !!b };
}

/** The factory table as rows. */
export const seedRows = (g: ArcadeGame): ArcadeRow[] => g.seed.map(([n, s]) => ({ n, s }));

/** Does `score` make the table (and at which line)? -1 when it doesn't. */
export function placeOf(rows: ArcadeRow[], score: number): number {
  if (score <= 0) return -1;
  const i = rows.findIndex((r) => score > r.s);
  return i >= 0 ? i : rows.length < BOARD_ROWS ? rows.length : -1;
}

/** Initials as a cabinet takes them: three of A–Z, 0–9, a dot or a space. */
export function cleanInitials(s: string): string {
  const t = (s ?? '').toUpperCase().replace(/[^A-Z0-9. ]/g, '').slice(0, 3);
  return t.trim() ? t.padEnd(3, ' ') : '';
}
