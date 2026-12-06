// Headless check of the parks' skating rinks (packs RINK, world/rinks.ts, sim/skate.ts, server
// systems/rinks.ts and rinkSkaters.ts): rinks laid out the same on every run, inside their parks,
// boards solid but for the gate; skates gliding, carving, stopping hard (a spill when it's reckless),
// gliding further on ice than on a roller court; the hut renting, selling (yours for good) and taking
// skates back; you skating on ice in December and on the court in July; the rink's own skaters out
// while you're near, kids among them by day, who never go down.
//   npx tsx scripts/rinks.ts
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-rinks-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { sanitizeCharacter } = await import('../src/server/characters');
const { ownsSkates } = await import('../src/server/game/systems/rinks');
const { everything, isGun } = await import('../src/server/game/items/gear');
const { itemIndex, PEDS, RINK, RULES, UNIVERSE } = await import('../src/shared/packs');
const { generateCity } = await import('../src/shared/world/city');
const { onRink, rinkAt, rinks, toRink, toWorld } = await import('../src/shared/world/rinks');
const { stepSkate } = await import('../src/shared/sim/skate');
const { stepFoot } = await import('../src/shared/sim/physics');
const { TICK_HZ } = await import('../src/shared/protocol');
type Body = import('../src/shared/sim/physics').Body;
type Controls = import('../src/shared/sim/physics').Controls;
type Rink = import('../src/shared/world/rinks').Rink;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const DT = 1 / TICK_HZ;
const body = (at: { x: number; y: number }): Body => ({ x: at.x, y: at.y, angle: 0, vx: 0, vy: 0, av: 0, alt: 0 });
const ctl = (mx: number, my: number): Controls => ({ mx, my, throttle: 0, steer: 0, handbrake: false, sprint: false, up: false, down: false });
const speed = (b: Body) => Math.hypot(b.vx, b.vy);

try {
  check(UNIVERSE.id === 'bayhaven' && RINK.on, 'Bayhaven has skating rinks (RINK)');
  const city = generateCity(RULES.citySeed), all = rinks(city);
  check(all.length >= 2, `rinks in the parks (${all.length})`);
  const again = rinks(generateCity(RULES.citySeed));
  check(JSON.stringify(again) === JSON.stringify(all), 'laid out the same on every run (server and clients agree)');
  const inside = (r: Rink) => {
    const lot = city.lots[r.lot], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => toWorld(r, a * RINK.length / 2, b * RINK.width / 2));
    const inLot = (p: { x: number; y: number }) => p.x > lot.rect.x0 && p.x < lot.rect.x1 && p.y > lot.rect.y0 && p.y < lot.rect.y1;
    return c.every(inLot) && inLot(r.hut) && inLot(r.window);
  };
  check(all.every(inside), 'each rink and its hut inside its park');
  const r = all[0];
  check(onRink(r, r.x, r.y) && !onRink(r, ...xy(toWorld(r, RINK.length / 2 - 0.2, RINK.width / 2 - 0.2))) && !onRink(r, ...xy(toWorld(r, 0, RINK.width / 2 + 1))),
    'the surface is a rounded rectangle (its middle on it; a corner\'s tip and past the side not)');
  check(rinkAt(city, r.x, r.y) === r && rinkAt(city, r.hut.x, r.hut.y) === null, 'rinkAt finds a rink by its surface, not its hut');
  check(city.obstacles.filter((o) => o.kind === 'rink').length >= all.length * 10, 'boards, corners and huts are solid');

  const room = new Room('RINKDEC', RULES.citySeed, undefined, 12);
  room.stop();
  const w = room.world;
  // Walking out from inside: through the gate (local y -1 on the gate end), and into the boards elsewhere.
  const walkOut = (ly: number) => {
    const b = body(toWorld(r, -RINK.length / 2 + 2, ly)), c = ctl(-r.ux, -r.uy);
    for (let i = 0; i < TICK_HZ * 2; i++) stepFoot(b, c, 4, DT, w.statics, false);
    return toRink(r, b.x, b.y).x;
  };
  check(walkOut(-1) < -RINK.length / 2 - 1, 'out through the gate');
  check(walkOut(4) > -RINK.length / 2 - 0.3, 'the boards elsewhere hold you in');

  // Skates (sim/skate.ts), on the rink's long way from the gate end.
  const s = RINK.skate, run = (ice: boolean, push: number, coast: number) => {
    const b = body(toWorld(r, -RINK.length / 2 + 3, 0));
    for (let i = 0; i < TICK_HZ * push; i++) stepSkate(b, ctl(r.ux, r.uy), s, ice, DT, w.statics);
    const top = speed(b);
    for (let i = 0; i < TICK_HZ * coast; i++) stepSkate(b, ctl(0, 0), s, ice, DT, w.statics);
    return { top, after: speed(b), b };
  };
  const ice = run(true, 3, 1.5), roller = run(false, 3, 1.5);
  check(ice.top > s.top * 0.7 && ice.top <= s.top * 1.01, `pushing off builds to near top speed (${ice.top.toFixed(1)} of ${s.top} m/s)`);
  check(ice.after > ice.top * 0.6, `let go, you glide on (${ice.after.toFixed(1)} m/s after 1.5 s)`);
  check(roller.after < ice.after, `a roller court slows you sooner than ice (${roller.after.toFixed(1)} against ${ice.after.toFixed(1)})`);
  // A carve: steering across bends the line a little at a time, keeping most of the speed.
  {
    const b = body(toWorld(r, -RINK.length / 2 + 3, 0));
    for (let i = 0; i < TICK_HZ * 1.2; i++) stepSkate(b, ctl(r.ux, r.uy), s, true, DT, w.statics);
    const v0 = speed(b), a0 = Math.atan2(b.vy, b.vx);
    stepSkate(b, ctl(-r.uy, r.ux), s, true, DT, w.statics);
    const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(b.vy, b.vx) - a0), Math.cos(Math.atan2(b.vy, b.vx) - a0)));
    check(turn > 0 && turn <= s.carve * DT + 1e-6 && speed(b) > v0 * 0.9, `a carve turns at most ${s.carve} rad/s and keeps the speed`);
  }
  // A hard stop: easy is safe, reckless is a jolt over the fall line.
  const stop = (pushFor: number) => {
    const b = body(toWorld(r, -RINK.length / 2 + 3, 0));
    for (let i = 0; i < TICK_HZ * pushFor; i++) stepSkate(b, ctl(r.ux, r.uy), s, true, DT, w.statics);
    return stepSkate(b, ctl(-r.ux, -r.uy), s, true, DT, w.statics);
  };
  check(stop(0.4) <= s.fall, 'stopping hard from a slow glide is safe');
  check(stop(3) > s.fall, 'stopping hard at full tilt is a spill');

  // The hut: rent, skate, hand back, buy to keep.
  const c = sanitizeCharacter({ id: 'rink01', universe: 'bayhaven', name: 'Blades', look: {}, created: 1, lastPlayed: 1, cash: 500, bank: 0, garage: [], felonies: {}, deaths: 0, respect: {} })!;
  const pl = room.join('ignored', { send: () => {}, close: () => {} }, c);
  if (typeof pl === 'string') throw new Error(pl);
  room.stop();
  const me = w.peds.get(pl.pid)!;
  const put = (at: { x: number; y: number }) => { me.body.x = at.x; me.body.y = at.y; me.body.vx = me.body.vy = 0; };
  const tick = (n = 1) => { for (let i = 0; i < n; i++) room.tick(); };
  put(toWorld(r, 0, RINK.width + 20));
  room.onMessage(pl, { t: 'rink', op: 'rent', rink: r.id });
  check(pl.rinkRental === undefined && pl.cash === 500, 'away from the hut\'s window: nothing rented');
  put(r.window);
  room.onMessage(pl, { t: 'rink', op: 'rent', rink: r.id });
  check(pl.rinkRental === r.id && pl.cash === 500 - RINK.rent, `rented at the window ($${RINK.rent})`);
  tick();
  check(!me.skating, 'off the rink, in skates, you walk');
  put(r); tick(); put(r); tick();
  check(me.skating === 1, 'on the rink in December you skate on ice');
  room.onMessage(pl, { t: 'rink', op: 'return', rink: r.id });
  check(pl.rinkRental === r.id, 'hand them back only at the window');
  put(r.window);
  room.onMessage(pl, { t: 'rink', op: 'return', rink: r.id });
  put(r); tick();
  check(pl.rinkRental === undefined && !me.skating, 'handed back at the window: on the rink you walk again');
  put(r.window);
  room.onMessage(pl, { t: 'rink', op: 'rent', rink: r.id });
  put(toWorld(r, 0, 90)); tick();
  check(pl.rinkRental === undefined, 'a rented pair goes back once you leave the rink behind');
  put(r.window);
  const cash = pl.cash;
  room.onMessage(pl, { t: 'rink', op: 'buy', rink: r.id });
  const pair = [...everything(pl.gear)].find(({ t }) => !isGun(t) && t.i === itemIndex(RINK.skates));
  check(ownsSkates(pl) && pl.cash === cash - RINK.buy && !!pair && !isGun(pair.t) && !!pair.t.bought, `bought a pair to keep ($${RINK.buy}), marked bought (kept for good)`);
  room.onMessage(pl, { t: 'rink', op: 'rent', rink: r.id });
  check(pl.rinkRental === undefined && pl.cash === cash - RINK.buy, 'no renting with your own pair');
  put(r); tick(); put(r); tick();
  check(me.skating === 1, 'your own pair skates too');

  // The rink's own skaters: out while you're near (coming from off in the park), none late at night.
  w.gameMinutes = 12 * 60;
  put(toWorld(r, -(RINK.length / 2 + 95), 0));
  tick(TICK_HZ * 3);
  const theirs = () => [...w.peds.values()].filter((p) => p.skating && p.id !== me.id);
  const out = theirs();
  check(out.length >= 3, `skaters out at midday (${out.length})`);
  check(out.every((p) => !!rinkAt(city, p.body.x, p.body.y)), 'all of them on a rink');
  const kids = out.filter((p) => PEDS[p.arch]?.child), grown = out.filter((p) => !PEDS[p.arch]?.child);
  check(kids.length > 0, `kids among them by day, with a parent (${kids.length})`);
  tick(TICK_HZ * 2);
  check(theirs().filter((p) => speed(p.body) > 1).length >= out.length * 0.6, 'going round the rink');
  // Into the boards at speed: a grown-up goes down, a kid never does.
  const slam = (p: typeof out[number]) => {
    const rk = rinkAt(city, p.body.x, p.body.y)!, at = toWorld(rk, 0, RINK.width / 2 - 2);
    p.body.x = at.x; p.body.y = at.y; p.body.vx = -rk.uy * 14; p.body.vy = rk.ux * 14; p.down = 0;
    tick(Math.ceil(TICK_HZ * 0.4));
    return p.down > 0;
  };
  check(grown.length > 0 && slam(grown[0]), 'a grown-up slamming into the boards goes down');
  check(kids.length > 0 && kids.every((k) => !slam(k)), 'kids never go down');
  w.gameMinutes = 23 * 60 + 30;
  put(toWorld(r, 0, 400)); tick(TICK_HZ);
  check(theirs().length === 0, 'nobody near: they go');
  put(toWorld(r, -(RINK.length / 2 + 95), 0)); tick(TICK_HZ * 2);
  check(theirs().length === 0, 'late at night nobody comes');

  // July: the rinks are roller courts.
  const july = new Room('RINKJUL', RULES.citySeed, undefined, 7);
  july.stop();
  const pl2 = july.join('ignored', { send: () => {}, close: () => {} }, { ...c, id: 'rink02' });
  if (typeof pl2 === 'string') throw new Error(pl2);
  july.stop();
  const me2 = july.world.peds.get(pl2.pid)!;
  me2.body.x = r.window.x; me2.body.y = r.window.y;
  july.onMessage(pl2, { t: 'rink', op: 'rent', rink: r.id });
  me2.body.x = r.x; me2.body.y = r.y; july.tick(); me2.body.x = r.x; me2.body.y = r.y; july.tick();
  check(me2.skating === 2, 'in July you skate on a roller court');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
function xy(p: { x: number; y: number }): [number, number] { return [p.x, p.y]; }
if (failures) { console.log(`\n${failures} failed`); process.exit(1); }
console.log('\nall rink checks passed');
process.exit(0);
