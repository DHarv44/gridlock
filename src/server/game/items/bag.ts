// A bag of items (packs ITEMS): rows of one kind each, limited by weight. The same rows hold a
// player's bag and a property's stash. Keys are one to a row, each for its own car (a VIN).
// What was paid for (over a counter, or from another player) is `bought`: it stays with you when you
// die; what was picked up is left on the body. The two never share a row.
import { ITEMS, itemIndex, type SavedStack, VEHICLES } from '../../../shared/packs';
import type { BagRow } from '../../../shared/protocol';

export interface Stack { i: number; n: number; vin?: string; bought?: true }

const MAX_STACK = 99;
const VIN = /^[a-f0-9-]{36}$/;

export const weightOf = (bag: readonly Stack[]): number => bag.reduce((kg, s) => kg + ITEMS[s.i].weight * s.n, 0);

/** How many of item `i` would still fit under `cap` kilograms. */
export function roomFor(bag: readonly Stack[], i: number, cap: number): number {
  const w = ITEMS[i].weight;
  return w <= 0 ? MAX_STACK : Math.max(0, Math.floor((cap - weightOf(bag)) / w + 1e-9));
}

/** Puts up to `n` in (as many as fit); how many went in. */
export function put(bag: Stack[], i: number, n: number, cap: number, vin?: string, bought = false): number {
  const fits = Math.min(n, roomFor(bag, i, cap));
  if (fits <= 0) return 0;
  const paid = bought ? { bought: true as const } : {};
  if (vin || ITEMS[i].key) { for (let k = 0; k < fits; k++) bag.push({ i, n: 1, ...(vin ? { vin } : {}), ...paid }); return fits; }
  let left = fits;
  for (const s of bag) {
    if (s.i !== i || s.vin || !!s.bought !== bought || s.n >= MAX_STACK) continue;
    const add = Math.min(left, MAX_STACK - s.n);
    s.n += add; left -= add;
    if (!left) return fits;
  }
  while (left > 0) { const add = Math.min(left, MAX_STACK); bag.push({ i, n: add, ...paid }); left -= add; }
  return fits;
}

/** Puts a stack (taken from somewhere else) in, keeping whether it was bought; how many went in. */
export const putStack = (bag: Stack[], s: Stack, cap: number, bought = !!s.bought): number => put(bag, s.i, s.n, cap, s.vin, bought);

/** Takes `n` from row `slot` (at most what's there); what came out, or null. */
export function take(bag: Stack[], slot: number, n = 1): Stack | null {
  const s = bag[slot];
  if (!s || !Number.isInteger(n) || n < 1) return null;
  const k = Math.min(n, s.n);
  s.n -= k;
  if (s.n <= 0) bag.splice(slot, 1);
  return { i: s.i, n: k, ...(s.vin ? { vin: s.vin } : {}), ...(s.bought ? { bought: true } : {}) };
}

export const holdsKey = (bag: readonly Stack[], vin: string): boolean => bag.some((s) => s.vin === vin && ITEMS[s.i].key);

/** What the client is shown: ids (the pack's), and for a key the model it's for. */
export function rowsOf(bag: readonly Stack[], carOf: (vin: string) => number | undefined): BagRow[] {
  return bag.map((s) => {
    const type = s.vin ? carOf(s.vin) : undefined;
    return { id: ITEMS[s.i].id, n: s.n, ...(type !== undefined ? { car: VEHICLES[type].name } : {}), ...(s.bought ? { bought: true } : {}) };
  });
}

export const saveBag = (bag: readonly Stack[]): SavedStack[] =>
  bag.map((s) => (s.bought ? [ITEMS[s.i].id, s.n, s.vin ?? '', 1] : s.vin ? [ITEMS[s.i].id, 1, s.vin] : [ITEMS[s.i].id, s.n]));

/** A saved bag made safe: known items only, sane counts, keys with real VINs, no more than fits. */
export function loadBag(raw: unknown, cap: number): Stack[] {
  const bag: Stack[] = [];
  for (const row of Array.isArray(raw) ? raw.slice(0, 200) : []) {
    if (!Array.isArray(row)) continue;
    const i = itemIndex(String(row[0]));
    const n = Math.floor(Number(row[1]));
    if (i < 0 || !Number.isFinite(n) || n < 1) continue;
    const vin = typeof row[2] === 'string' && VIN.test(row[2]) ? row[2] : undefined;
    if (ITEMS[i].key && !vin) continue;
    put(bag, i, Math.min(n, MAX_STACK), cap, ITEMS[i].key ? vin : undefined, row[3] === 1);
  }
  return bag;
}
