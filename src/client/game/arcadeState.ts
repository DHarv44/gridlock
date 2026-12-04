// Each arcade cabinet's high-score table, as the server last said (systems/arcade.ts; a cabinet it's
// said nothing about still has the one it came with), and the play your last coin bought. Read by the
// cabinet's screen in the box (client/arcade/screen.ts), the lit screens on the cabinets and the
// board by the door (render/arcadeFace.ts). Also the two-player cabinets waiting for a second
// player, and your partner's inputs as they come in.
import { arcadeGame } from '../../shared/arcade';
import { type ArcadeRow, LINK_DELAY, seedRows } from '../../shared/arcade/types';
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

/** The play your last coin bought: which cabinet, its id (sent back with the score), its seed; on a
 *  two-player cabinet, `wait` while a second player can join, then `pair` and your `side`. */
export interface ArcadePlay { table: number; play: number; seed: number; wait?: boolean; pair?: boolean; side?: number }
let pending: ArcadePlay | null = null;
export function setArcadePlay(p: ArcadePlay): void {
  pending = p;
  // A two-player game starting: whatever came in from a partner before is from an old game.
  if (p.pair) remote.set(p.table, { from: LINK_DELAY, s: '', gone: false });
}
/** Takes the play the server's handed you on this cabinet, once. */
export function takeArcadePlay(table: number): ArcadePlay | null {
  if (!pending || pending.table !== table) return null;
  const p = pending;
  pending = null;
  return p;
}

/** Two-player cabinets someone's put a coin in, with room for one more. */
const open = new Set<number>();
export function setArcadeOpen(table: number, on: boolean): void { if (on) open.add(table); else open.delete(table); }
export const arcadeOpen = (table: number) => open.has(table);

/** Your partner's inputs on a two-player cabinet: a character a step, from step `from`; `gone` when they've left. */
const remote = new Map<number, { from: number; s: string; gone: boolean }>();
export function arcadeInput(table: number, n: number, s: string, gone?: boolean): void {
  const r = remote.get(table) ?? { from: LINK_DELAY, s: '', gone: false };
  if (gone) r.gone = true;
  else if (n === r.from + r.s.length) r.s += s;
  else if (n < r.from + r.s.length) r.s += s.slice(r.from + r.s.length - n);
  remote.set(table, r);
}
export const partnerInputs = (table: number) => remote.get(table) ?? { from: LINK_DELAY, s: '', gone: false };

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
