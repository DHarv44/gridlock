// Where each story marker a player can start stands. A repeat job (the Swiftbox shift) that would
// share its spot with the next mission of the story (1.2 at the same depot) stands beside it
// instead, a few steps off, so both are there to walk into.
import type { StoryMission } from '../../../shared/story/types';
import type { Player } from '../entities';
import type { World } from '../world';
import { spotOf } from './run';

/** Markers closer than this (m) share a spot; a repeat job's then stands this far off (m). */
const SHARED = 10, BESIDE = 7;

export interface MarkerAt { m: StoryMission; x: number; y: number }

/** Where a job's marker steps aside to from a spot (the same every time: clear ground in sight of
 *  it, the first of eight directions round it that is). */
const besideOf = new Map<string, { x: number; y: number }>();
function beside(w: World, x: number, y: number): { x: number; y: number } {
  const key = `${Math.round(x)},${Math.round(y)}`;
  let at = besideOf.get(key);
  if (at) return at;
  at = { x, y: y + BESIDE };
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, px = x + Math.cos(a) * BESIDE, py = y + Math.sin(a) * BESIDE;
    if (w.map.isWater(px, py) || w.statics.resolveCircle({ x: px, y: py }, 0.6) || w.statics.raycast(x, y, px, py, 1.2, false)) continue;
    at = { x: px, y: py };
    break;
  }
  besideOf.set(key, at);
  return at;
}

export function markerSpots(w: World, pl: Player, list: StoryMission[]): MarkerAt[] {
  const all = list.flatMap((m) => { const s = spotOf(w, pl, m.start.at); return s ? [{ m, x: s.x, y: s.y }] : []; });
  return all.map((a) => {
    if (!a.m.repeat || !all.some((b) => !b.m.repeat && Math.hypot(a.x - b.x, a.y - b.y) < SHARED)) return a;
    return { m: a.m, ...beside(w, a.x, a.y) };
  });
}
