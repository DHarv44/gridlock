// Where people sit: indoors, chairs and stools (one each), a desk's swivel chair (world/deskChair.ts),
// couches, booths and benches (one place every PLACE metres along them, against their back), on the
// ground floor or upstairs. Anyone can sit there: the customers a plan seats, or a player pressing E
// (server systems/seating.ts). A long seat's back is on the side nearest the room's wall
// (render/furniture.ts draws it there). Each place knows its cushion's height, so whoever sits there
// is drawn on it, a stool's as much as a chair's. Shared, so the server seats you where the client
// offers and draws the seat.
import type { Rect } from '../math';
import { TABLES } from '../packs';
import type { GameKind } from '../packs/types';
import type { City } from './cityTypes';
import { deskSeatH, deskSide } from './deskChair';
import type { Interior, Prop, PropKind, Spot } from './interiors';
import { floorOf } from './levels';
import { parkPieces } from './parkLayout';
import type { TableSpot } from './tables';

/** A seat's cushion height (m, life size), and how deep a long seat's back is. */
export const SEAT_H = 0.45, BACK = 0.24;
/** Room a person takes along a couch, booth or bench indoors (m); along a park bench. */
const PLACE = 0.65, OUT_PLACE = 0.9;
const SITS = new Set<PropKind>(['seat', 'stool', 'couch', 'booth', 'bench']);
/** Seats along a length (backed), rather than a single chair or stool. */
export const LONG_SEAT = new Set<PropKind>(['couch', 'booth', 'bench']);

const long = (r: Rect) => r.x1 - r.x0 >= r.y1 - r.y0;

/** How high a seat's cushion is: a stool's is its height, a low bench's its top, the rest a chair's. */
export function seatTop(p: Prop): number {
  switch (p.kind) {
    case 'stool': return p.h;
    case 'couch': return SEAT_H - 0.03;
    case 'bench': return p.h <= 0.6 ? p.h : SEAT_H;
    default: return SEAT_H;
  }
}

/** The way out of the room a long seat's back faces (a unit vector on x or y): toward the wall it's nearest. */
export function backOf(p: Prop, room: Rect): { x: number; y: number } {
  if (p.back) return p.back;
  const r = p.rect;
  return long(r)
    ? (r.y0 - room.y0 <= room.y1 - r.y1 ? { x: 0, y: -1 } : { x: 0, y: 1 })
    : (r.x0 - room.x0 <= room.x1 - r.x1 ? { x: -1, y: 0 } : { x: 1, y: 0 });
}

/** The nearest point of rect `r` to (x, y). */
const nearest = (r: Rect, x: number, y: number) => ({ x: Math.max(r.x0, Math.min(r.x1, x)), y: Math.max(r.y0, Math.min(r.y1, y)) });

/** A room to sit in: a ground floor's or an upper floor's, its furniture, and (a ground floor) its way in. */
export interface SeatRoom { room: Rect; props: Prop[]; way?: { x: number; y: number } }

/** Which way someone on a chair or stool faces: a chair the nearest table, desk or stage, a stool the
 *  nearest bar or counter; else the middle of the room. */
function facing(s: SeatRoom, p: Prop, x: number, y: number): number {
  const want: PropKind[] = p.kind === 'stool' ? ['bar', 'counter'] : ['stage', 'table', 'desk'];
  let to = { x: (s.room.x0 + s.room.x1) / 2, y: (s.room.y0 + s.room.y1) / 2 }, bd = Infinity;
  for (const q of s.props) {
    if (!want.includes(q.kind)) continue;
    const n = nearest(q.rect, x, y), d = Math.hypot(n.x - x, n.y - y);
    if (d > 0.05 && d < bd) { bd = d; to = n; }
  }
  return Math.atan2(to.y - y, to.x - x);
}

const outdoor = new WeakMap<City, Map<number, Spot[]>>();
const CELL = 16, cellKey = (i: number, j: number) => j * 4096 + i;

/** Places to sit out of doors near a point (within `r` m): two to every park, plaza and zoo bench
 *  (world/parkLayout.ts; the model's origin is the middle of its seat), facing the way it faces. */
export function outdoorSeatsNear(city: City, x: number, y: number, r: number): Spot[] {
  let grid = outdoor.get(city);
  if (!grid) {
    grid = new Map();
    for (const b of parkPieces(city)) {
      if (b.kind !== 'bench') continue;
      // Along the bench: square to the way it faces.
      const ax = -Math.sin(b.angle), ay = Math.cos(b.angle);
      for (const s of [-1, 1]) {
        const spot = { x: b.x + ax * s * OUT_PLACE / 2, y: b.y + ay * s * OUT_PLACE / 2, angle: b.angle };
        const k = cellKey(Math.floor(spot.x / CELL), Math.floor(spot.y / CELL));
        const cell = grid.get(k);
        if (cell) cell.push(spot); else grid.set(k, [spot]);
      }
    }
    outdoor.set(city, grid);
  }
  const out: Spot[] = [];
  for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (const s of grid.get(cellKey(i, j)) ?? []) if (Math.hypot(s.x - x, s.y - y) <= r) out.push(s);
    }
  }
  return out;
}

const within = (r: Rect, x: number, y: number) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;

/** The room a point's in, on the ground floor or upstairs (world/levels.ts), if it's in one. */
export function seatRoomAt(city: City, x: number, y: number): SeatRoom | undefined {
  const f = floorOf(x);
  for (const i of city.interiors) {
    if (f === 0) { if (within(i.room, x, y)) return { room: i.room, props: i.props, way: i.place }; continue; }
    const fl = i.floors[f - 1];
    if (fl && within(fl.rect, x, y)) return { room: fl.rect, props: fl.props };
  }
  return undefined;
}

const cache = new WeakMap<Prop[], Spot[]>();

/** Every place to sit in a room: where you sit, facing out from the seat, and its cushion's height. */
export function spotsIn(s: SeatRoom): Spot[] {
  const have = cache.get(s.props);
  if (have) return have;
  const out: Spot[] = [];
  for (const p of s.props) {
    // A desk's swivel chair, if it's drawn one.
    if (p.kind === 'desk') {
      const d = deskSide(p, s.room, s.props, s.way);
      if (d.chair) {
        const c = d.f.at(d.u, d.u, d.v, d.v), e = d.f.at(d.u, d.u, 0, 0);
        out.push({ x: c.x0, y: c.y0, angle: Math.atan2(e.y0 - c.y0, e.x0 - c.x0), h: deskSeatH(p) });
      }
      continue;
    }
    if (!SITS.has(p.kind)) continue;
    const r = p.rect, mx = (r.x0 + r.x1) / 2, my = (r.y0 + r.y1) / 2, h = seatTop(p);
    if (!LONG_SEAT.has(p.kind)) { out.push({ x: mx, y: my, angle: facing(s, p, mx, my), h }); continue; }
    // Along its length, in the middle of the seat in front of the back.
    const b = backOf(p, s.room), along = long(r);
    const len = along ? r.x1 - r.x0 : r.y1 - r.y0, depth = along ? r.y1 - r.y0 : r.x1 - r.x0;
    const back = p.kind === 'bench' && p.h <= 0.6 ? 0 : Math.min(BACK, depth / 3);
    const inFront = (depth - back) / 2 + back; // from the back edge
    const angle = Math.atan2(-b.y, -b.x);
    const n = Math.max(1, Math.floor(len / PLACE + 0.01));
    for (let k = 0; k < n; k++) {
      const t = (along ? r.x0 : r.y0) + ((k + 0.5) * len) / n;
      const edge = b.x > 0 ? r.x1 : b.x < 0 ? r.x0 : b.y > 0 ? r.y1 : r.y0;
      const d = edge - (b.x + b.y) * inFront;
      out.push(along ? { x: t, y: d, angle, h } : { x: d, y: t, angle, h });
    }
  }
  cache.set(s.props, out);
  return out;
}

/** Every place to sit in a walk-in place's ground floor. */
export const sitSpots = (i: Interior): Spot[] => spotsIn({ room: i.room, props: i.props, way: i.place });

/** The places to sit near a point: in the room it's in (any floor), else out of doors. */
export function seatsNear(city: City, x: number, y: number, r: number): Spot[] {
  const s = seatRoomAt(city, x, y);
  return s ? spotsIn(s).filter((p) => Math.hypot(p.x - x, p.y - y) <= r) : outdoorSeatsNear(city, x, y, r);
}

/** Games played sitting down (render/gameTables.ts draws chairs at them: for you, and at poker for
 *  everyone), and the cushions of those chairs and of a slot machine's stool (art/furniture.py). */
export const SEATED_GAMES = new Set<GameKind>(['holdem', 'draw', 'stud', 'blackjack', 'twentyone', 'faro']);
export const GAME_CHAIR_H = 0.5, SLOT_STOOL_H = 0.83;
/** The games where the others sit round the table with you (at the house games the dealer stands). */
export const POKER = new Set<GameKind>(['holdem', 'draw', 'stud']);

/** Where you sit to play at a game table, and its cushion (null: a game you play standing). */
export function gameSeat(spot: TableSpot): Spot | null {
  const g = TABLES[spot.spec].game;
  if (g !== 'slots' && !SEATED_GAMES.has(g)) return null;
  return { ...spot.at, h: g === 'slots' ? SLOT_STOOL_H : GAME_CHAIR_H };
}

/** The cushion of a game table's chair or stool at (x, y) (its player's or, at poker, the others'), or 0. */
function gameChairAt(city: City, x: number, y: number): number {
  for (const t of city.tables) {
    const s = gameSeat(t);
    if (!s) continue;
    if (Math.hypot(s.x - x, s.y - y) < 0.35) return s.h!;
    if (POKER.has(TABLES[t.spec].game) && t.seats.some((o) => Math.hypot(o.x - x, o.y - y) < 0.35)) return GAME_CHAIR_H;
  }
  return 0;
}

const heights = new Map<string, number>();

/** How high the cushion is under someone sat at (x, y) (a chair's, by default). */
export function seatHeightAt(city: City, x: number, y: number): number {
  const key = `${x.toFixed(2)},${y.toFixed(2)}`;
  const had = heights.get(key);
  if (had !== undefined) return had;
  let h = gameChairAt(city, x, y) || SEAT_H, bd = 0.35;
  for (const s of seatsNear(city, x, y, bd)) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bd) { bd = d; h = s.h ?? SEAT_H; }
  }
  if (heights.size > 512) heights.clear();
  heights.set(key, h);
  return h;
}
