// STREET HEAT, the arcade's maze chase (its look: client/arcade/chase.ts). You drive a getaway car
// round a grid of city streets picking up the cash lying in the road while patrol cars hunt you.
// Our own twists: every night is a different neighbourhood (some streets closed off at random), you
// carry oil to drop behind you (a patrol car that hits it spins out), the paint shop in the middle
// resprays the car so the cops lose you for a while, and a bag of cash turns up now and then. Pick
// up every dollar on the streets for a bonus and the next night. Three cars a coin.
import { type ArcadeGame, type PadIn, rand } from './types';

const W = 240, H = 320, COLS = 15, ROWS = 18;
/** A tile in position units (whole numbers, so a car always stops exactly on a tile's centre). */
export const U = 1000;
/** Speeds, tiles a second: the car; a patrol car on the first night, what each night adds, its top. */
const V_CAR = 4.2, V_COP = 3.3, V_COP_LEVEL = 0.2, V_COP_MAX = 4.4;
const CASH_PTS = 10, BAG_PTS = 500, SPIN_PTS = 200, OILS = 3;
/** In steps: an oil slick's life, a spin-out, a respray, the shop's shut time after one, a bag's. */
const OIL_LIFE = 8 * 60, SPIN = 3 * 60, RESPRAY = 6 * 60, SHOP_SHUT = 20 * 60, BAG_EVERY = 14 * 60, BAG_LIFE = 8 * 60;
/** When each patrol car comes in (steps after the start or a bust), and the corner it comes in at. */
const COP_IN = [60, 4 * 60, 9 * 60, 14 * 60];
const COP_AT: [number, number][] = [[1, 1], [13, 1], [1, 16], [13, 16]];
/** How often each patrol car turns towards you rather than any way at all. */
const SMART = [0.92, 0.75, 0.55, 0.35];
/** The street grid: the rows and columns the streets run along. */
const SR = [1, 4, 7, 10, 13, 16], SC = [1, 4, 7, 10, 13];
const SHOP: [number, number] = [7, 7], START: [number, number] = [7, 16];
const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export interface Car { x: number; y: number; dx: number; dy: number }
export interface Cop extends Car { in: number; spin: number }
export interface ChaseState {
  rng: number; t: number; level: number; lives: number; score: number;
  /** A tile each, row by row: 0 a building, 1 a street, 2 a street with cash on it. */
  grid: number[];
  cash: number;
  car: Car; want: [number, number];
  cops: Cop[];
  oils: { c: number; r: number; life: number }[]; oilLeft: number;
  bag: { c: number; r: number; life: number } | null; bagIn: number;
  respray: number; shopShut: number;
  /** Steps until play goes on after a bust or a cleared night, and which it was. */
  wait: number; banner: '' | 'bust' | 'clear';
  aWas: boolean;
  over: boolean;
}

const at = (c: number, r: number) => r * COLS + c;
export const open = (s: ChaseState, c: number, r: number) => c >= 0 && c < COLS && r >= 0 && r < ROWS && s.grid[at(c, r)] > 0;
const tileOf = (e: Car): [number, number] => [Math.round(e.x / U), Math.round(e.y / U)];

/** A neighbourhood: the full street grid with some of its inner blocks of street closed, keeping
 *  every junction on at least two streets and every street reachable. */
function city(s: ChaseState): number[] {
  const g = new Array<number>(COLS * ROWS).fill(0);
  for (const r of SR) for (let c = SC[0]; c <= SC[SC.length - 1]; c++) g[at(c, r)] = 2;
  for (const c of SC) for (let r = SR[0]; r <= SR[SR.length - 1]; r++) g[at(c, r)] = 2;
  const segs: { tiles: [number, number][]; ends: [number, number][] }[] = [];
  for (let j = 1; j < SR.length - 1; j++) for (let i = 0; i < SC.length - 1; i++)
    segs.push({ tiles: [[SC[i] + 1, SR[j]], [SC[i] + 2, SR[j]]], ends: [[SC[i], SR[j]], [SC[i + 1], SR[j]]] });
  for (let i = 1; i < SC.length - 1; i++) for (let j = 0; j < SR.length - 1; j++)
    segs.push({ tiles: [[SC[i], SR[j] + 1], [SC[i], SR[j] + 2]], ends: [[SC[i], SR[j]], [SC[i], SR[j + 1]]] });
  const degree = (c: number, r: number) => DIRS.filter(([dx, dy]) => g[at(c + dx, r + dy)] > 0).length;
  const roads = () => g.filter((v) => v > 0).length;
  const reach = () => {
    const seen = new Set([at(...START)]), q = [START];
    while (q.length) {
      const [c, r] = q.pop()!;
      for (const [dx, dy] of DIRS) {
        const k = at(c + dx, r + dy);
        if (g[k] > 0 && !seen.has(k)) { seen.add(k); q.push([c + dx, r + dy]); }
      }
    }
    return seen.size;
  };
  let closed = 0;
  const want = 8 + Math.min(4, s.level - 1);
  while (segs.length && closed < want) {
    const seg = segs.splice(Math.floor(rand(s) * segs.length), 1)[0];
    for (const [c, r] of seg.tiles) g[at(c, r)] = 0;
    if (seg.ends.every(([c, r]) => degree(c, r) >= 2) && reach() === roads()) closed++;
    else for (const [c, r] of seg.tiles) g[at(c, r)] = 2;
  }
  g[at(...SHOP)] = 1; g[at(...START)] = 1;
  return g;
}

/** Drives a car `dist` position units along its way, turning (by `choose`) on each tile's centre. */
function drive(e: Car, dist: number, choose: (e: Car) => void): void {
  for (let guard = 0; dist > 0 && guard < 8; guard++) {
    if (!e.dx && !e.dy) { choose(e); if (!e.dx && !e.dy) return; }
    const nx = e.dx > 0 ? (Math.floor(e.x / U) + 1) * U : e.dx < 0 ? (Math.ceil(e.x / U) - 1) * U : e.x;
    const ny = e.dy > 0 ? (Math.floor(e.y / U) + 1) * U : e.dy < 0 ? (Math.ceil(e.y / U) - 1) * U : e.y;
    const d = Math.abs(nx - e.x) + Math.abs(ny - e.y);
    if (dist < d) { e.x += e.dx * dist; e.y += e.dy * dist; return; }
    e.x = nx; e.y = ny; dist -= d;
    choose(e);
  }
}

const perStep = (tilesPerSec: number) => Math.round((tilesPerSec * U) / 60);
const copSpeed = (s: ChaseState) => Math.min(V_COP_MAX, V_COP + (s.level - 1) * V_COP_LEVEL);

function steerCar(s: ChaseState, e: Car): void {
  const [c, r] = [e.x / U, e.y / U], [wx, wy] = s.want;
  if ((wx || wy) && open(s, c + wx, r + wy)) { e.dx = wx; e.dy = wy; return; }
  if (!open(s, c + e.dx, r + e.dy)) { e.dx = 0; e.dy = 0; }
}

function steerCop(s: ChaseState, k: number, e: Car): void {
  const [c, r] = [e.x / U, e.y / U];
  const opts = DIRS.filter(([dx, dy]) => open(s, c + dx, r + dy) && !(dx === -e.dx && dy === -e.dy));
  if (!opts.length) { e.dx = -e.dx; e.dy = -e.dy; return; }
  let pick = opts[Math.floor(rand(s) * opts.length)];
  if (s.respray <= 0 && rand(s) < SMART[k]) {
    // The second car heads for where you're going rather than where you are.
    const lead = k === 1 ? 3 : 0;
    const tx = s.car.x / U + s.car.dx * lead, ty = s.car.y / U + s.car.dy * lead;
    let best = Infinity;
    for (const o of opts) {
      const d = (c + o[0] - tx) ** 2 + (r + o[1] - ty) ** 2;
      if (d < best) { best = d; pick = o; }
    }
  }
  [e.dx, e.dy] = pick;
}

/** Back to the start: the car on its spot, the patrol cars waiting to come in again. */
function lineUp(s: ChaseState): void {
  s.car = { x: START[0] * U, y: START[1] * U, dx: 0, dy: 0 };
  s.want = [0, 0];
  s.cops = COP_IN.map((t, k) => ({ x: COP_AT[k][0] * U, y: COP_AT[k][1] * U, dx: 0, dy: 0, in: Math.max(30, t - (s.level - 1) * 20), spin: 0 }));
  s.oils = [];
  s.respray = 0;
  s.bag = null; s.bagIn = BAG_EVERY;
}

function newNight(s: ChaseState): void {
  s.grid = city(s);
  s.cash = s.grid.filter((v) => v === 2).length;
  s.oilLeft = OILS;
  s.shopShut = 0;
  lineUp(s);
}

export const CHASE: ArcadeGame<ChaseState> = {
  id: 'chase', name: 'STREET HEAT', genre: 'Maze chase',
  colors: { main: '#ffcc1a', accent: '#2f7bff' },
  howTo: ['PICK UP ALL THE CASH', 'BUTTON DROPS OIL', 'PAINT SHOP LOSES THE COPS'],
  w: W, h: H,
  maxPerSec: 250,
  seed: [['VIC', 24000], ['NOR', 20000], ['ART', 16500], ['SAL', 13500], ['GUS', 11000], ['IDA', 8500], ['BEN', 6500], ['FAY', 4500], ['ROY', 3000], ['PEG', 1500]],

  start(seed) {
    const s = { rng: seed | 0, t: 0, level: 1, lives: 3, score: 0, wait: 0, banner: '', aWas: false, over: false } as ChaseState;
    newNight(s);
    return s;
  },

  step(s, input) {
    if (s.over) return;
    s.t++;
    const aDown = input.a && !s.aWas;
    s.aWas = input.a;
    if (s.wait > 0) {
      if (--s.wait) return;
      if (s.banner === 'bust' && s.lives <= 0) { s.over = true; return; }
      s.banner = '';
    }
    // The stick sets the way the car will turn at the next corner; it can turn back at once.
    if (Math.abs(input.x) > 0.3 || Math.abs(input.y) > 0.3) {
      s.want = Math.abs(input.x) >= Math.abs(input.y) ? [Math.sign(input.x), 0] : [0, Math.sign(input.y)];
    }
    const car = s.car;
    if (s.want[0] === -car.dx && s.want[1] === -car.dy && (car.dx || car.dy)) { car.dx = s.want[0]; car.dy = s.want[1]; }
    drive(car, perStep(V_CAR), (e) => steerCar(s, e));
    const [cc, cr] = tileOf(car);
    if (s.grid[at(cc, cr)] === 2) { s.grid[at(cc, cr)] = 1; s.cash--; s.score += CASH_PTS; }
    if (aDown && s.oilLeft > 0 && !s.oils.some((o) => o.c === cc && o.r === cr)) { s.oils.push({ c: cc, r: cr, life: OIL_LIFE }); s.oilLeft--; }
    if (cc === SHOP[0] && cr === SHOP[1] && s.shopShut <= 0) { s.respray = RESPRAY; s.shopShut = SHOP_SHUT; }
    if (s.respray > 0) s.respray--;
    if (s.shopShut > 0) s.shopShut--;
    // A bag of cash, now and then, somewhere well away from the car.
    if (s.bag) {
      if (s.bag.c === cc && s.bag.r === cr) { s.score += BAG_PTS; s.bag = null; s.bagIn = BAG_EVERY; }
      else if (--s.bag.life <= 0) { s.bag = null; s.bagIn = BAG_EVERY; }
    } else if (--s.bagIn <= 0) {
      for (let tries = 0; tries < 40; tries++) {
        const c = Math.floor(rand(s) * COLS), r = Math.floor(rand(s) * ROWS);
        if (open(s, c, r) && Math.abs(c - cc) + Math.abs(r - cr) >= 6 && (c !== SHOP[0] || r !== SHOP[1])) { s.bag = { c, r, life: BAG_LIFE }; break; }
      }
      s.bagIn = BAG_EVERY;
    }
    // The patrol cars.
    const v = perStep(copSpeed(s));
    for (let k = 0; k < s.cops.length; k++) {
      const cop = s.cops[k];
      if (cop.in > 0) { cop.in--; continue; }
      if (cop.spin > 0) { cop.spin--; continue; }
      drive(cop, v, (e) => steerCop(s, k, e));
      const [pc, pr] = tileOf(cop);
      const oil = s.oils.findIndex((o) => o.c === pc && o.r === pr);
      if (oil >= 0) { s.oils.splice(oil, 1); cop.spin = SPIN; s.score += SPIN_PTS; continue; }
      if (s.respray <= 0 && Math.hypot(cop.x - car.x, cop.y - car.y) < 0.6 * U) {
        s.lives--; s.banner = 'bust'; s.wait = 100;
        if (s.lives > 0) lineUp(s);
        return;
      }
    }
    for (const o of s.oils) o.life--;
    s.oils = s.oils.filter((o) => o.life > 0);
    // Every dollar off the streets: the night's bonus, and the next neighbourhood.
    if (s.cash <= 0 && !s.wait) {
      s.score += 1000 * s.level;
      s.level++;
      newNight(s);
      s.banner = 'clear'; s.wait = 100;
    }
  },

  over: (s) => s.over,
  score: (s) => s.score,

  demo(s) {
    const car = s.car;
    // Plan from the corner the car's coming up to: the shortest way to the bag or the nearest cash,
    // keeping clear of the patrol cars (unless there's no other way).
    const from: [number, number] = car.dx || car.dy
      ? [car.dx > 0 ? Math.ceil(car.x / U) : car.dx < 0 ? Math.floor(car.x / U) : car.x / U, car.dy > 0 ? Math.ceil(car.y / U) : car.dy < 0 ? Math.floor(car.y / U) : car.y / U]
      : tileOf(car);
    const cops = s.cops.filter((c) => c.in <= 0 && c.spin <= 0).map(tileOf);
    const near = (c: number, r: number) => s.respray <= 0 && cops.some(([x, y]) => Math.abs(x - c) + Math.abs(y - r) <= 2);
    const route = (avoid: boolean): [number, number] | null => {
      const first = new Map<number, [number, number]>([[at(...from), [0, 0]]]);
      const q: [number, number][] = [from];
      for (let i = 0; i < q.length; i++) {
        const [c, r] = q[i], k = at(c, r);
        const goal = s.bag ? s.bag.c === c && s.bag.r === r : s.grid[k] === 2;
        if (goal && i > 0) return first.get(k)!;
        for (const [dx, dy] of DIRS) {
          const n: [number, number] = [c + dx, r + dy];
          if (!open(s, ...n) || first.has(at(...n)) || (avoid && near(...n))) continue;
          first.set(at(...n), i === 0 ? [dx, dy] : first.get(k)!);
          q.push(n);
        }
      }
      return null;
    };
    const way = route(true) ?? route(false) ?? [car.dx, car.dy];
    const chased = cops.some(([x, y]) => Math.hypot(x - car.x / U, y - car.y / U) < 2.5);
    return { x: way[0], y: way[1], a: chased && s.oilLeft > 0 && !s.aWas && s.t % 2 === 0, b: false } satisfies PadIn;
  },
};

export const CHASE_GEOM = { W, H, COLS, ROWS, SHOP, OIL_LIFE, RESPRAY } as const;
