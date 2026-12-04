// Headless checks of the airport's terminal (world/terminalLayout.ts) and its bar: the bar is the
// terminal's property, the floor has its three front doors and a gate in the glass at each stand,
// you walk in, through a security arch (the only way airside), to the bar's counter and out of every
// gate; the bar has its stools, carry-ons, boards and the glass; its prices are an airport's.
// `npx tsx scripts/airport-terminal.ts [seed]`
import { ITEMS, PROPERTIES, RULES } from '../src/shared/packs';
import { generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';
import { doorsOf } from '../src/shared/world/doors';
import { sitSpots } from '../src/shared/world/seats';
import type { Rect } from '../src/shared/math';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const within = (r: Rect, x: number, y: number) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;

const seed = Number(process.argv[2] ?? RULES.citySeed);
const city = generateCity(seed);
const statics = new StaticWorld(city);
const ap = city.airports?.[0];
check(!!ap, 'an airport');
if (!ap) process.exit(1);
const bars = city.properties.filter((p) => PROPERTIES[p.spec].airport);
check(bars.length === 1 && bars[0].lot === ap.terminal, `its bar is the terminal's (${bars.map((b) => b.name).join(', ')})`);
check(city.lots[ap.terminal].name === ap.name, `the terminal keeps its name (${city.lots[ap.terminal].name})`);
const room = city.interiors.find((i) => i.layout === 'terminal');
const t = room?.terminal;
check(!!room && !!t, 'the terminal has its floor');
if (!room || !t) process.exit(1);
const k = city.interiors.indexOf(room);
const doors = doorsOf(city).filter((d) => d.k === k);
check(t.gates.length === ap.stands.length, `a gate for each of the ${ap.stands.length} stands`);
check(ap.stands.every((s) => t.gates.some((g) => Math.hypot(g.x - s.x, g.y - s.y) < 11)), 'each gate across from its stand');
check(t.gates.every((g) => doors.some((d) => Math.hypot(d.x - g.x, d.y - g.y) < 1.2)), 'each gate a door in the glass');
check(doors.filter((d) => Math.hypot(d.x - room.place.x, d.y - room.place.y) < 3).length === 1 && doors.some((d) => d.street), 'the street door at the place');
check(room.walls.some((w) => w.glass), 'glass onto the apron');
const kinds = (kind: string, r?: Rect) => room.props.filter((p) => p.kind === kind && (!r || within(r, (p.rect.x0 + p.rect.x1) / 2, (p.rect.y0 + p.rect.y1) / 2)));
check(kinds('arch').length >= 2 && kinds('belt').length >= 6, `security lanes (${kinds('arch').length} arches) and check-in belts`);
check(kinds('departures').length >= 3 && kinds('departures', t.bar).length >= 1, `departure boards, one in the bar (${kinds('departures').length})`);
const stools = kinds('stool', t.bar), bags = kinds('luggage', t.bar);
check(stools.length >= 30 && bags.length >= 6, `the bar: ${stools.length} stools, ${bags.length} carry-ons by them`);
check(within(t.bar, room.counter.x, room.counter.y) && within(t.airside, room.counter.x, room.counter.y), 'its counter airside, in the bar');
const seats = sitSpots(room).filter((s) => within(t.airside, s.x, s.y));
check(seats.length >= 150, `${seats.length} seats airside`);

// Walking it: a 0.25 m grid over the room, a cell open if a person fits there (doors open).
const R = 0.3, C = 0.25, r = room.room, W = Math.ceil((r.x1 - r.x0) / C), H = Math.ceil((r.y1 - r.y0) / C);
const arches = kinds('arch').map((p) => p.rect);
const openCell = (x: number, y: number, noArch: boolean) => !statics.resolveCircle({ x, y }, R, 0, false) && !(noArch && arches.some((a) => within(a, x, y)));
const cell = (p: { x: number; y: number }) => Math.max(0, Math.min(W - 1, Math.floor((p.x - r.x0) / C))) + W * Math.max(0, Math.min(H - 1, Math.floor((p.y - r.y0) / C)));
function reach(from: { x: number; y: number }, noArch: boolean): Uint8Array {
  const seen = new Uint8Array(W * H), q = [cell(from)];
  seen[q[0]] = 1;
  while (q.length) {
    const c = q.pop()!, i = c % W, j = (c - i) / W;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj, n = a + W * b;
      if (a < 0 || b < 0 || a >= W || b >= H || seen[n]) continue;
      if (!openCell(r.x0 + (a + 0.5) * C, r.y0 + (b + 0.5) * C, noArch)) continue;
      seen[n] = 1; q.push(n);
    }
  }
  return seen;
}
// In from the street door: half a meter inside it, toward the room.
const mid = { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 }, pl = room.place;
const inDoor = Math.abs(pl.x - r.x0) < 2 || Math.abs(pl.x - r.x1) < 2
  ? { x: pl.x + Math.sign(mid.x - pl.x) * 1.6, y: pl.y } : { x: pl.x, y: pl.y + Math.sign(mid.y - pl.y) * 1.6 };
const all = reach(inDoor, false), noSec = reach(inDoor, true);
/** Reached within `m` cells (a seat's spot is on its solid bench: you sit down from in front of it). */
const got = (seen: Uint8Array, p: { x: number; y: number }, m = 2) => {
  for (let dx = -m; dx <= m; dx++) for (let dy = -m; dy <= m; dy++) if (seen[cell({ x: p.x + dx * C, y: p.y + dy * C })]) return true;
  return false;
};
check(got(all, t.entry), 'in at the door and through security');
check(!got(noSec, t.entry), 'security\'s arches the only way airside');
check(got(all, room.counter), 'to the bar\'s counter');
check(got(all, room.clerk), 'and the barman to his side of it');
check(t.gates.every((g) => got(all, g)), 'to every gate');
const sat = seats.filter((s) => got(all, s, 4)).length;
check(sat >= seats.length * 0.95, `and to the seats (${sat} of ${seats.length})`);

// Airport prices: the bar's coffee and sandwich dearer than the town's.
const sold = ITEMS.filter((i) => i.sold?.includes('property:airport_bar'));
const price = (id: string) => ITEMS.find((i) => i.id === id)?.price ?? 0;
check(sold.length >= 4, `the bar sells ${sold.map((i) => `${i.name} $${i.price}`).join(', ')}`);
check(price('flat_white') >= 2 * price('coffee') && price('wrapped_sandwich') >= 2 * price('sandwich'), 'at twice the town\'s prices');

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
