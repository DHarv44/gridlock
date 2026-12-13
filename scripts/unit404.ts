// Headless check of the awake robots (PedArchetype.rover.awake; server systems/unit404.ts,
// roverMinds.ts): the unit turns up near a player stuck on its side and begs; pressed E, it's
// helped up (over a moment: systems/righting.ts), thanks you, the character remembers, and it rolls
// off; none of the rest are awake on
// day 0, about `perDay` a day more after; they take each player by their kill count (the unit by
// what they did for it): friendly, wary, hostile (going for you on foot), fleeing; they stop to
// huff; and wrecked, the unit's back elsewhere after its `respawn`: on its wheels for whoever's
// already found it, stuck again only for someone who hasn't.
// `npx tsx scripts/unit404.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-unit404-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { PEDS, RULES, ZONES, pedIndex } = await import('../src/shared/packs');
const { faceTalk } = await import('../src/server/game/systems/faceTalk');
const { attitudeOf, isAwake, maybeWake, unitOf, wake } = await import('../src/server/game/systems/roverMinds');
const { damagePed } = await import('../src/server/game/combat/damage');
const { setTask } = await import('../src/server/game/ai/tasks');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('UNIT', RULES.citySeed);
room.stop();
const sent: string[] = [];
const joined = room.join('Finder', { send: (m) => { sent.push(m); }, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
// The first encounter now happens after the city finishes the disposal run.
w.salvage = { phase: 'awake', x: 0, y: 0, deliveries: 0 };
const me = w.peds.get(pl.pid)!;
const SWIFTY = pedIndex('swifty');
const awake = PEDS[SWIFTY].rover!.awake!;
const robots = () => [...w.peds.values()].filter((p) => (p.arch === SWIFTY || p.spec.id === 'swifty_404') && !p.dead);
const said = (name: string) => sent.some((m) => m.includes('storyLines') && m.includes(name));

const block = w.city.blocks.find((b) => b.zone === ZONES.findIndex((z) => z.id === 'commercial'))!;
me.body.x = (block.rect.x0 + block.rect.x1) / 2; me.body.y = block.rect.y0 + 1;
const tick = (s: number) => { for (let k = 0; k < s * 30; k++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); } };

tick(20);
const unit = robots().find((r) => r.id === unitOf(w).id);
check(!!unit && unit.npcName === awake.unit.name && unit.down > 1000 && isAwake(unit), `${awake.unit.name} is out, stuck on its side, awake`);
check(robots().filter((r) => isAwake(r)).length === 1, `on day ${w.gameDay} it's the only one awake (${robots().length} robots)`);

if (unit) {
  // Come near: it begs. Press E: helped up, thanked, remembered; then it's off.
  me.body.x = unit.body.x + 2; me.body.y = unit.body.y;
  sent.length = 0;
  tick(1);
  check(said(awake.unit.name), 'it begs you not to report it');
  sent.length = 0;
  faceTalk(w, room.missions, pl, unit.id);
  tick(1);
  check(unit.down > 0 && !pl.robots?.unit, 'pressed E, you set about helping it up (it takes a moment)');
  tick(1.5);
  check(unit.down === 0 && pl.robots?.unit === 'helped' && said(awake.unit.name), `then it's up and thanks you (${pl.robots?.unit})`);
  const at = { x: unit.body.x, y: unit.body.y };
  me.body.x += 40;
  tick(15);
  check(Math.hypot(unit.body.x - at.x, unit.body.y - at.y) > 3, 'then it rolls off');
  check(attitudeOf(w, unit, pl) === 'friendly', 'and it takes you as a friend');
}

// The awakening spreads by the game day.
const trial = (day: number) => {
  w.gameDay = day;
  let n = 0;
  for (let i = 0; i < 400; i++) { const fake = { spec: PEDS[SWIFTY] } as Parameters<typeof maybeWake>[1]; maybeWake(w, fake); if (isAwake(fake)) n++; }
  return n / 400;
};
const d0 = trial(0), d3 = trial(3), d30 = trial(30);
check(d0 === 0 && Math.abs(d3 - 3 * awake.perDay) < 0.08 && Math.abs(d30 - awake.most) < 0.08, `more wake each day (day 0 ${d0}, day 3 ${d3.toFixed(2)}, day 30 ${d30.toFixed(2)})`);
w.gameDay = 0;

// Attitudes by kill count.
const other = robots().find((r) => r !== unit)!;
wake(other);
const as = (n: number) => { pl.robots = { wrecked: n, robbed: 0, tipped: 0, unit: 'helped' }; return attitudeOf(w, other, pl); };
check(as(0) === 'friendly' && as(2) === 'wary' && as(6) === 'hostile' && as(30) === 'fleeing', `by kill count: ${[0, 2, 6, 30].map(as).join(', ')}`);
pl.robots = { wrecked: 6, robbed: 0, tipped: 0, unit: 'helped' };
check(!!unit && attitudeOf(w, unit, pl) === 'friendly', 'the unit stays a friend to whoever helped it');

// Hostile: it comes for you on foot. A great many wrecked: it runs.
me.body.x = other.body.x + 5; me.body.y = other.body.y;
setTask(other, 'wander');
tick(1);
check(other.ai?.task === 'attack', `hostile, it goes for you (${other.ai?.task})`);
pl.robots = { wrecked: 30, robbed: 0, tipped: 0 };
setTask(other, 'wander');
tick(1);
check(other.ai?.task === 'flee', `a great many wrecked, it flees (${other.ai?.task})`);
pl.robots = { wrecked: 0, robbed: 0, tipped: 0 };

// It stops to huff now and then.
me.body.x += 60;
let huffed = '';
for (let i = 0; i < 40 && !huffed; i++) {
  tick(5);
  const d = other.ai?.task === 'stand' ? other.ai.post?.doing ?? '' : '';
  if (awake.huff.doing.includes(d)) huffed = d;
}
check(!!huffed, `it stops to huff (${huffed || 'never'})`);

// Wrecked, the unit's gone a while, then back elsewhere. (The one out now: the first may have
// rolled off out of sight meanwhile and turned up again already.)
for (let i = 0; i < 10 && unitOf(w).id === undefined; i++) tick(10);
const now = unitOf(w).id !== undefined ? w.peds.get(unitOf(w).id!) : undefined;
if (now) {
  me.body.x = now.body.x + 2; me.body.y = now.body.y;
  damagePed(w, now, 999, me.id);
  tick(1);
  const u = unitOf(w);
  check(now.dead && u.id === undefined && u.back - w.time > awake.unit.respawn - 5, `wrecked, it's gone for ${Math.round(u.back - w.time)} s`);
  u.back = w.time;
  pl.robots = { wrecked: 1, robbed: 0, tipped: 0, unit: 'helped' }; // (you'd helped it up, before)
  tick(2);
  const again = robots().find((r) => r.id === unitOf(w).id);
  check(!!again && again !== now && again.npcName === awake.unit.name, `then it turns up again elsewhere (${again ? Math.round(Math.hypot(again.body.x - now.body.x, again.body.y - now.body.y)) + ' m off' : 'not yet'})`);
  // Near someone who's already found it (helped it up), it's on its wheels; near someone who
  // hasn't, stuck on its side again.
  check(!!again && again.down <= 0 && pl.robots?.unit === 'helped', `for you, who helped it, it's back on its wheels (down ${again?.down.toFixed(1)})`);
  if (again) {
    damagePed(w, again, 999, me.id);
    tick(1);
    pl.robots = { wrecked: 0, robbed: 0, tipped: 0 };
    unitOf(w).back = w.time;
    tick(2);
    const fresh = robots().find((r) => r.id === unitOf(w).id);
    check(!!fresh && fresh.down > 1000, `for someone who's yet to find it, it's stuck on its side (down ${fresh?.down.toFixed(0)})`);
  }
} else check(false, 'the unit out to wreck');

console.log(failures ? `${failures} check(s) failed` : 'all unit checks passed');
process.exit(failures ? 1 : 0);
