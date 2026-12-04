// A darts match as the pros play it (games/dartsGame.ts plays each game): a game is a leg, and a match
// is first to so many legs, or first to so many sets (a set: first to so many legs). The throw goes
// round the players a leg at a time; in sets, a set at a time, and round again inside each set.
// Only the games with a finish to race to (x01, cricket: DartsRules.legs) are played in legs; the
// pub games (killer, the clock, shanghai...) are one game. Shared by the server and the board screen.

/** First to `legs` legs (a set's legs, with sets); first to `sets` sets (1: no sets, just legs). */
export interface DartsFormat { legs: number; sets: number }
export const ONE_LEG: DartsFormat = { legs: 1, sets: 1 };
/** What can be picked: first to 1 to 11 legs; no sets (1), or first to 2 to 7 sets (the world
 *  final's first to 7). */
export const LEGS_TO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], SETS_TO = [1, 2, 3, 4, 5, 6, 7];

/** The match so far: legs won this set (or match), sets won, who threw first in the match. */
export interface DartsTally { legs: number[]; sets: number[]; first: number; legsPlayed: number; setsPlayed: number; counted: boolean }

const clamp = (k: unknown, to: number[]) => (to.includes(Number(k)) ? Number(k) : 1);
/** A format off the wire (anything odd: one leg). */
export const formatOf = (f: unknown): DartsFormat => (Array.isArray(f) ? { legs: clamp(f[0], LEGS_TO), sets: clamp(f[1], SETS_TO) } : ONE_LEG);
export const isOneLeg = (f: DartsFormat) => f.legs === 1 && f.sets === 1;

/** "First to 3 legs", "First to 2 sets (3 legs a set)"; nothing for a single game. */
export function formatName(f: DartsFormat): string {
  const legs = `${f.legs} leg${f.legs === 1 ? '' : 's'}`;
  if (f.sets > 1) return `First to ${f.sets} sets (${legs} a set)`;
  return f.legs > 1 ? `First to ${legs}` : '';
}

export const newTally = (n: number, first: number): DartsTally => ({ legs: Array(n).fill(0), sets: Array(n).fill(0), first, legsPlayed: 0, setsPlayed: 0, counted: false });

/** A leg's won: counted once. What it settled ('leg', 'set', or the 'match'), and the line said. */
export function legWon(t: DartsTally, f: DartsFormat, winner: number, names: string[]): { won: 'leg' | 'set' | 'match'; said: string } {
  t.counted = true;
  t.legs[winner]++; t.legsPlayed++;
  const who = names[winner], score = (a: number[]) => a.join('–');
  if (t.legs[winner] < f.legs) return { won: 'leg', said: `${who} takes the leg. Legs ${score(t.legs)}.` };
  if (f.sets === 1) return { won: 'match', said: `${who} wins the match, ${score(t.legs)} in legs.` };
  t.sets[winner]++; t.setsPlayed++;
  const legs = score(t.legs);
  t.legs = t.legs.map(() => 0);
  if (t.sets[winner] < f.sets) return { won: 'set', said: `${who} takes the set ${legs}. Sets ${score(t.sets)}.` };
  return { won: 'match', said: `${who} wins the match, ${score(t.sets)} in sets.` };
}

/** Who throws first in the next leg: round the players a leg at a time (in sets: each set's first leg
 *  goes round a set at a time, and the legs inside it go round from there). */
export function legStarter(t: DartsTally, f: DartsFormat, n: number): number {
  if (f.sets === 1) return (t.first + t.legsPlayed) % n;
  const inSet = t.legs.reduce((a, b) => a + b, 0);
  return (t.first + t.setsPlayed + inSet) % n;
}

/** The match decided: someone's won enough sets (or legs). */
export function matchWinner(t: DartsTally, f: DartsFormat): number {
  return f.sets > 1 ? t.sets.findIndex((k) => k >= f.sets) : t.legs.findIndex((k) => k >= f.legs);
}
