// Each arcade cabinet's high-score table, as the server last said (systems/arcade.ts; a cabinet it's
// said nothing about still has the one it came with), and the play your last coin bought. Read by the
// cabinet's screen in the box (client/arcade/screen.ts), the lit screens on the cabinets and the
// board by the door (render/arcadeFace.ts).
import { arcadeGame } from '../../shared/arcade';
import { type ArcadeRow, seedRows } from '../../shared/arcade/types';
import { TABLES } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';

const boards = new Map<number, ArcadeRow[]>();
const listeners: ((table: number) => void)[] = [];

/** A cabinet's table, best first. */
export function arcadeBoard(city: City, table: number): ArcadeRow[] {
  const had = boards.get(table);
  if (had) return had;
  const spot = city.tables[table];
  const g = spot ? arcadeGame(TABLES[spot.spec].cabinet) : undefined;
  return g ? seedRows(g) : [];
}

export function setArcadeBoard(table: number, rows: ArcadeRow[]): void {
  boards.set(table, rows);
  for (const fn of listeners) fn(table);
}

export function onArcadeBoard(fn: (table: number) => void): void { listeners.push(fn); }

/** The play your last coin bought: which cabinet, its id (sent back with the score), its seed. */
export interface ArcadePlay { table: number; play: number; seed: number }
let pending: ArcadePlay | null = null;
export const setArcadePlay = (p: ArcadePlay) => { pending = p; };
/** Takes the play the server's handed you on this cabinet, once. */
export function takeArcadePlay(table: number): ArcadePlay | null {
  if (!pending || pending.table !== table) return null;
  const p = pending;
  pending = null;
  return p;
}

/** The best `n` scores across several cabinets of one game (each came with the same factory table:
 *  a line on more than one is shown once). */
export function bestOf(city: City, tables: number[], n: number): ArcadeRow[] {
  const seen = new Set<string>();
  return tables.flatMap((t) => arcadeBoard(city, t)).sort((a, b) => b.s - a.s)
    .filter((r) => { const k = `${r.n}|${r.s}|${r.by ?? ''}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, n);
}

/** The cabinets in a walk-in place (by its index in city.interiors), in their order. */
export const cabinetsIn = (city: City, interior: number) =>
  city.tables.filter((t) => t.interior === interior && TABLES[t.spec].game === 'arcade' && !!TABLES[t.spec].cabinet);
