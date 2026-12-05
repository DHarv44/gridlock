// Shuffleboard's play in a bar match (systems/barPlay.ts runs the others): a player's throw, with
// the wobble their knack leaves in it; the regular's throw; the board cleared between frames; what
// each screen is sent. The rules are shared (games/shuffleRules.ts), the slide too: the server plays
// it out and sends it, and every screen replays the same slide (client hud/shuffleCanvas.ts).
import { shuffleScatter } from '../../../shared/games/barSkill';
import { aiSlide } from '../../../shared/games/shuffleAi';
import { HAND_X, R, slide, SPAN_Y, START_X } from '../../../shared/games/shuffleboard';
import { afterThrow, frameDone, newShuffle, nextFrame, nextWeight, throwWeight } from '../../../shared/games/shuffleRules';
import type { ShuffleView } from '../../../shared/protocol';
import type { World } from '../world';
import type { BarMatch } from './barPlay';
import { gainSkill, knack, XP } from './barSkill';

/** The furthest off straight down the board you can send one (radians). */
const MAX_ANGLE = 0.2;

const names = (m: BarMatch): [string, string] => [m.sides[0]?.name ?? '', m.sides[1]?.name ?? ''];
const gauss = (w: World) => (w.rng.next() + w.rng.next() + w.rng.next() + w.rng.next() - 2) * 1.22;

export function newShuffleGame(m: BarMatch, first: number): void {
  m.shuffle = newShuffle(first);
  m.shuffle.said = `First to 15. ${m.sides[first].name} throws first, ${m.sides[1 - first].name} has the hammer.`;
  m.slide = null;
}

/** A player's throw: where they let go across the board (mm), the heading ×10000; k: the power
 *  ×1000, how far down the board they let go (mm). */
export function shuffleMove(w: World, m: BarMatch, seat: number, msg: { op: string; n?: number; m?: number; k?: number[] }): string | null {
  const s = m.shuffle!;
  if (msg.op !== 'slide' || frameDone(s)) return null;
  const y = Number(msg.n) / 1000, angle = Number(msg.m) / 10000, power = Number(msg.k?.[0]) / 1000, x = Number(msg.k?.[1] ?? START_X * 1000) / 1000;
  if (![y, angle, power, x].every(Number.isFinite)) return null;
  const id = m.sides[seat]?.pl, pl = id === undefined ? undefined : w.players.get(id);
  const off = pl ? shuffleScatter(knack(pl, 'shuffleboard')) : { power: 0.035, angle: 0.014 };
  const a = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle)) + gauss(w) * off.angle;
  throwIt(w, m, y, a, Math.max(0.02, Math.min(1, power) * (1 + gauss(w) * off.power)), x);
  // (The other screens see the last of the push before the slide.)
  m.busyUntil += 0.3;
  return null;
}

/** Your weight in your hand, for the other screens at the table to watch (mm; n < 0: put down). */
export function shuffleHand(m: BarMatch, seat: number, msg: { n?: number; m?: number }): void {
  const s = m.shuffle;
  if (!s || m.waiting || m.over || s.turn !== seat || frameDone(s)) return;
  const x = Number(msg.n) / 1000, y = Number(msg.m) / 1000;
  m.hand = Number.isFinite(x) && Number.isFinite(y) && x >= 0 ? [Math.max(R, Math.min(HAND_X, x)), Math.max(-SPAN_Y, Math.min(SPAN_Y, y))] : null;
  m.dirty = true;
}

function throwIt(w: World, m: BarMatch, y: number, angle: number, power: number, x = START_X): void {
  const s = m.shuffle!, n = nextWeight(s), was = [...s.score];
  const before = s.weights.map((q): [number, number, number] => [q.n, q.x, q.y]);
  const sl = slide(y, angle, power, x);
  const ev = throwWeight(s, sl);
  afterThrow(s, ev, names(m));
  // A frame taken: XP at shuffleboard for its points.
  s.score.forEach((sc, side) => {
    const id = m.sides[side]?.pl, pl = id === undefined ? undefined : w.players.get(id);
    if (pl && sc > was[side]) gainSkill(w, pl, 'shuffleboard', (sc - was[side]) * XP.point);
  });
  m.slide = { id: ++m.shotId, before, n, x: sl.x, y: sl.y, vx: sl.vx, vy: sl.vy };
  m.hand = null;
  m.log.push(s.said);
  // The slide plays out on every screen; a finished frame stays up a moment to be seen.
  m.busyUntil = w.time + ev.time + 0.5 + (frameDone(s) ? 2.2 : 0);
  m.dirty = true;
}

/** Out of time (systems/barClock.ts): the weight's let go of with no push, dead short of the line,
 *  and the throw passes on. */
export function shuffleTimeOut(w: World, m: BarMatch): void {
  if (!frameDone(m.shuffle!)) throwIt(w, m, 0, 0, 0.02);
}

/** Once nothing's going on: the next frame, or the regular's throw. True when something changed. */
export function shuffleStep(w: World, m: BarMatch): boolean {
  const s = m.shuffle!;
  if (s.winner >= 0) return false;
  if (frameDone(s)) { nextFrame(s); s.said = `Frame ${s.frame}. ${m.sides[s.turn].name} to throw.`; m.slide = null; return true; }
  const side = m.sides[s.turn];
  if (!side || side.pl !== undefined) return false;
  const p = aiSlide(s, side.skill, () => w.rng.next());
  throwIt(w, m, p.y, p.angle, p.power, p.x);
  // The screens show the regular picking it up, lining up and pushing it away before the slide.
  m.busyUntil += 1.6;
  return true;
}

export function shuffleView(m: BarMatch): ShuffleView {
  const s = m.shuffle!;
  return { weights: s.weights.filter((q) => q.on).map((q) => [q.n, q.x, q.y]), score: [...s.score] as [number, number], first: s.first, thrown: s.thrown, frame: s.frame, frames: s.frames, slide: m.slide ?? null, hand: m.hand ?? null };
}
