// Headless check of the jump button on foot (shared/sim/parkour.ts, server systems/parkour.ts),
// against the city's own walls, fences, crates and cars: a waist-high wall is vaulted, a chest-high
// fence climbed over, a crate climbed up onto (and dropped off again), anything taller than about
// head height not at all (a jump, staying this side); a parked car's hood slid across; a plain
// jump goes up and comes down where it started, a running one farther. Everyone's told (FX.Move).
// Your own client predicts the same moves (game/predict.ts), and takes one over halfway (YouState.mv).
// `npx tsx scripts/parkour.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-parkour-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, VEHICLES } = await import('../src/shared/packs');
const { BTN, FX, Mode } = await import('../src/shared/protocol');
const { CLIMB, MOVE, VAULT, moveHeight, moveWire } = await import('../src/shared/sim/parkour');
const { spawnVehicle } = await import('../src/server/game/factory');
const { Predictor } = await import('../src/client/game/predict');
type InputMsg = import('../src/shared/protocol').InputMsg;
type YouState = import('../src/shared/protocol').YouState;
type Obb = import('../src/shared/sim/dynamic').Obb;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
/** A city with nothing of the sort to try (a universe without it, like Redrock's): skipped, not failed. */
const none = (what: string) => console.log(`skip ${what}: none in this city`);

const room = new Room('PARKOUR', RULES.citySeed);
room.stop();
const sent: string[] = [];
const joined = room.join('Runner', { send: (m) => { sent.push(m); }, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined, w = room.world, me = w.peds.get(pl.pid)!;
const KIND = Object.fromEntries(Object.entries(MOVE).map(([k, v]) => [v, k]));

/** Ticks with (mx, my) held, Sprint if `run`, Jump pressed on tick `at` (held a tick); what move set
 *  out, its highest point and where it all ended. */
function go(mx: number, my: number, s: number, at: number, run = false) {
  let kind = 0, top = 0, from = me.body.x, flew = 0;
  sent.length = 0;
  for (let k = 0; k < s * 30; k++) {
    const btn = (run ? BTN.sprint : 0) | (k === at ? BTN.jump : 0);
    pl.queue.push([k, mx, my, 0, 0, Math.atan2(my, mx), btn, -1]);
    if (k === at) from = me.body.x;
    room.tick();
    if (me.move) { kind ||= me.move.k; top = Math.max(top, moveHeight(me.move)); flew = me.body.x - from; }
  }
  const fx = sent.some((m) => m.includes(`[${FX.Move},${me.id},${kind},`));
  return { kind, top, fx, flew, x: me.body.x, y: me.body.y, alt: me.body.alt };
}

/** Stands you `gap` m off the west face of `r`, halfway along it, if that's open ground. */
function before(r: { x0: number; y0: number; x1: number; y1: number }, gap: number): boolean {
  const x = r.x0 - 0.35 - gap, y = (r.y0 + r.y1) / 2;
  if (w.map.isWater(x, y) || w.map.isWater(r.x1 + 1, y)) return false;
  const p = { x, y };
  if (w.statics.resolveCircle(p, 0.36, 0, true)) return false;
  me.body.x = x; me.body.y = y; me.body.vx = me.body.vy = 0; me.body.alt = 0; me.move = null;
  return true;
}

/** An obstacle of `kind` (city.obstacles) at a height and depth, with open ground both sides (west
 *  to east across it). */
function find(kind: string, test: (h: number, deep: number) => boolean) {
  for (const o of w.city.obstacles) {
    const r = o.rect;
    if (o.kind !== kind || o.obb || !test(o.h, r.x1 - r.x0) || r.y1 - r.y0 < 1.5) continue;
    if (!before(r, 0.2)) continue;
    const far = { x: r.x1 + 0.9, y: (r.y0 + r.y1) / 2 };
    if (w.statics.resolveCircle(far, 0.36, 0, true)) continue;
    return o;
  }
  return null;
}

// Vault: a waist-high wall at a run.
const wall = find('wall', (h, d) => h <= VAULT && d < 1.6) ?? find('ranch', (h, d) => h <= VAULT && d < 1.6);
if (wall) {
  before(wall.rect, 3);
  const r = go(1, 0, 1.6, 12, true);
  check(KIND[r.kind] === 'vault' && r.x > wall.rect.x1 && r.top > wall.h, `a ${wall.h} m ${wall.kind}: ${KIND[r.kind]} over it (cleared ${r.top.toFixed(2)} m, landed ${(r.x - wall.rect.x1).toFixed(2)} m past)`);
} else none('a waist-high wall to vault');

// Climb over: a chest-high fence, too high to vault, thin.
const fence = w.city.obstacles.find((o) => !o.obb && o.h > VAULT && o.h <= CLIMB && o.rect.x1 - o.rect.x0 < 0.8 && o.rect.y1 - o.rect.y0 > 1.5 && before(o.rect, 0.2) && !w.statics.resolveCircle({ x: o.rect.x1 + 0.9, y: (o.rect.y0 + o.rect.y1) / 2 }, 0.36, 0, true));
if (fence) {
  before(fence.rect, 0.2);
  const r = go(1, 0, 3, 2);
  check(KIND[r.kind] === 'climb' && r.x > fence.rect.x1 && r.alt === 0, `a ${fence.h} m ${fence.kind}: ${KIND[r.kind]} over it, down the far side (top ${r.top.toFixed(2)})`);
} else none('a chest-high fence to climb');

// Climb onto: a crate (a perch), then drop off it.
const crate = w.city.obstacles.find((o) => !o.obb && o.h > VAULT && o.h <= CLIMB && o.rect.x1 - o.rect.x0 >= 1 && o.rect.y1 - o.rect.y0 >= 1 && before(o.rect, 0.2));
if (crate) {
  before(crate.rect, 0.2);
  const r = go(1, 0, 3, 2);
  check(KIND[r.kind] === 'climb' && Math.abs(r.alt - crate.h) < 0.01 && r.x > crate.rect.x0 && r.x < crate.rect.x1, `a ${crate.h} m ${crate.kind}: climbed up onto it, standing at ${r.alt.toFixed(2)} m`);
  const walk = go(1, 0, 1, 99);
  check(walk.alt === crate.h && walk.x < crate.rect.x1, 'up there, walking to its edge doesn\'t step off it');
  const drop = go(1, 0, 2, 2);
  check(KIND[drop.kind] === 'drop' && drop.alt === 0 && drop.x > crate.rect.x1, `jump at its edge: ${KIND[drop.kind]} down off it`);
} else none('a crate to climb onto');

// Too high: a tall fence or a container, a jump and you're still this side.
const tall = w.city.obstacles.find((o) => !o.obb && o.h > CLIMB && o.h < 4 && o.rect.y1 - o.rect.y0 > 1.5 && before(o.rect, 0.2));
if (tall) {
  before(tall.rect, 0.2);
  const r = go(1, 0, 1.5, 2);
  check(KIND[r.kind] === 'jump' && r.x < tall.rect.x0 && r.alt === 0, `a ${tall.h} m ${tall.kind}: too high, only a jump (${KIND[r.kind]}), still this side`);
} else none('something too high to climb');

/** A road with 20 m clear to the east (no walls, water or cars): stands you at its west end. */
function openRun(): boolean {
  for (const ry of w.city.ys) {
    for (const rx of w.city.xs) {
      const x = rx.pos + 8, y = ry.pos;
      let ok = ![...w.vehicles.values()].some((v) => Math.abs(v.body.y - y) < 8 && v.body.x > x - 8 && v.body.x < x + 30);
      for (let d = 0; d <= 20 && ok; d += 0.5) ok = !w.map.isWater(x + d, y) && !w.statics.resolveCircle({ x: x + d, y }, 0.6, 0, true);
      if (!ok) continue;
      me.body.x = x; me.body.y = y; me.body.vx = me.body.vy = 0; me.body.alt = 0; me.move = null;
      return true;
    }
  }
  return false;
}

// A plain jump: up and down again; a running one goes farther.
const open = openRun();
if (open) {
  const x0 = me.body.x, stand = go(0, 0, 1, 2);
  check(KIND[stand.kind] === 'jump' && stand.top > 0.4 && Math.abs(stand.x - x0) < 0.05 && stand.fx, `a standing jump: ${stand.top.toFixed(2)} m up, back down where it started (everyone told)`);
  openRun();
  const walk = go(1, 0, 1.2, 10);
  openRun();
  const run = go(1, 0, 1.2, 10, true);
  check(KIND[walk.kind] === 'jump' && KIND[run.kind] === 'jump' && run.top > stand.top && run.flew > walk.flew * 1.3, `a running jump goes higher (${run.top.toFixed(2)} m) and farther (${run.flew.toFixed(2)} m, against ${walk.flew.toFixed(2)} m at a run)`);
} else check(false, 'open ground to jump on');

// A hood slide: a car parked across your way.
const car = VEHICLES.findIndex((v) => v.roles.includes('traffic') && v.height <= 1.7);
if (open && car >= 0 && openRun()) {
  const spec = VEHICLES[car], cx = me.body.x + 0.35 + 0.4 + spec.width / 2;
  const v = spawnVehicle(w, car, cx, me.body.y, Math.PI / 2);
  const r = go(1, 0, 1.5, 2, true);
  check(KIND[r.kind] === 'slide' && r.x > cx + spec.width / 2 && r.top > spec.height - 0.1, `a ${spec.name}'s hood: slid across it (over ${r.top.toFixed(2)} m), out the far side`);
  // Your own client predicts the same slide (the car as it's drawn there).
  openRun();
  Object.assign(v.body, { x: me.body.x + 0.35 + 0.4 + spec.width / 2, y: me.body.y, vx: 0, vy: 0 });
  const drawn = { x: v.body.x, y: v.body.y, angle: v.body.angle, hl: spec.length / 2, hw: spec.width / 2, vx: 0, vy: 0, h: spec.height };
  const p = lockstep(1, 0, 45, 2, [drawn]);
  check(p.kinds.includes(MOVE.slide) && p.worst < 0.05, `your client predicts the slide where the server has it (${p.worst.toFixed(3)} m apart at worst)`);
  w.vehicles.delete(v.id);
}

// Your own client predicts a climb onto a crate and the drop off it as the server runs them, and
// takes over a move halfway through from the server's word of it (YouState.mv).
if (crate) {
  before(crate.rect, 0.2);
  const up = lockstep(1, 0, 90, 2), down = lockstep(1, 0, 60, 2);
  check(up.kinds.includes(MOVE.climb) && down.kinds.includes(MOVE.drop) && Math.max(up.worst, down.worst) < 0.05,
    `your client predicts the climb and the drop where the server has them (${Math.max(up.worst, down.worst).toFixed(3)} m apart at worst)`);
}

/** The server and a client Predictor fed the same input each tick ((mx, my) held, Sprint if `run`,
 *  Jump on tick `at`), the client told the server's state every 7th tick: the moves made, and how
 *  far apart (m, height counted) they were at the end of each move and at the end. */
function lockstep(mx: number, my: number, ticks: number, at: number, cars: Obb[] = [], run = false) {
  const pred = new Predictor(w.statics, w.map);
  const b = me.body, you = () => ({ mode: Mode.Foot, vt: -1, vid: 0, vhp: 0, st: -1, ml: 0, body: [b.x, b.y, b.angle, b.vx, b.vy, b.av, b.alt],
    ...(me.move ? { mv: moveWire(me.move, true) } : {}) }) as unknown as YouState;
  pred.reconcile(you(), -1);
  const kinds: number[] = [];
  let worst = 0, was = false;
  const apart = () => Math.max(Math.hypot(pred.body.x - b.x, pred.body.y - b.y), Math.abs(pred.body.alt - b.alt));
  for (let k = 0; k < ticks; k++) {
    const inp: InputMsg = [1000 + k, mx, my, 0, 0, Math.atan2(my, mx), (run ? BTN.sprint : 0) | (k === at ? BTN.jump : 0), -1];
    pred.obstacles = cars;
    pred.apply(inp);
    pl.queue.push(inp);
    room.tick();
    if (me.move && !was) kinds.push(me.move.k);
    if (was && !me.move) worst = Math.max(worst, apart());
    was = !!me.move;
    if (k % 7 === 3) pred.reconcile(you(), 1000 + k);
  }
  return { kinds, worst: Math.max(worst, apart()) };
}

console.log(failures ? `${failures} check(s) failed` : 'all parkour checks passed');
process.exit(failures ? 1 : 0);
