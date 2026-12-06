// Headless check of helping a knocked-over robot back up (server systems/righting.ts, roverChat.ts):
// pressed E at one on its side, everyone's told (FX.Lift: you, it, how long) and you stand there
// heaving it up, held still whatever you press (stepping up to it first from a step off); it's not up before the time's up, then it is,
// thanks you in its mood (not a complaint on your record), and carries on its way. A second press
// meanwhile starts nothing new; a hit on you calls it off (FX.Lift 0) and it's left lying.
// `npx tsx scripts/help-swifty.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-help-swifty-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, ZONES, pedIndex } = await import('../src/shared/packs');
const { FX } = await import('../src/shared/protocol');
const { faceTalk } = await import('../src/server/game/systems/faceTalk');
const { HELP_S } = await import('../src/server/game/systems/righting');
const { unitOf } = await import('../src/server/game/systems/roverMinds');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('HELPUP', RULES.citySeed);
room.stop();
const sent: string[] = [];
const joined = room.join('Helper', { send: (m) => { sent.push(m); }, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const SWIFTY = pedIndex('swifty');
const lifts: number[][] = [];
const emit = w.emit.bind(w);
w.emit = (...e: number[]) => { if (e[0] === FX.Lift) lifts.push(e); emit(...e); };

const block = w.city.blocks.find((b) => b.zone === ZONES.findIndex((z) => z.id === 'commercial'))!;
me.body.x = (block.rect.x0 + block.rect.x1) / 2; me.body.y = block.rect.y0 + 1;
/** Ticks `s` seconds, pressing to walk east (`walk`) or not. */
const tick = (s: number, walk = false) => {
  for (let k = 0; k < s * 30; k++) { pl.queue.push([0, walk ? 1 : 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); }
};
tick(20);
const robots = () => [...w.peds.values()].filter((p) => p.arch === SWIFTY && !p.dead && p.id !== unitOf(w).id && !p.vehicle);
/** A robot on its rounds, knocked over `off` m from you. */
const knock = (not?: number, off = 1) => {
  const r = robots().find((p) => p.id !== not && p.down <= 0);
  if (!r) return undefined;
  me.body.x = r.body.x + off; me.body.y = r.body.y; me.body.vx = me.body.vy = 0;
  r.down = 30;
  w.time += 3; pl.talkT = 0; // (a while since anything hit anyone, or anyone talked)
  return r;
};

const r = knock();
if (r) {
  sent.length = 0; lifts.length = 0;
  faceTalk(w, room.missions, pl, r.id);
  const lift = lifts[0];
  check(!!lift && lift[1] === me.id && lift[2] === r.id && lift[3] === Math.round(HELP_S * 1000), `pressed E, everyone's told you're heaving it up (${lift?.join(',')})`);
  pl.talkT = 0;
  faceTalk(w, room.missions, pl, r.id);
  check(lifts.length === 1, 'pressed again meanwhile, nothing new starts');
  // (Its body lying there can leave you a step off: you're stepped up to it first, then held.)
  tick(0.4, true);
  const at = { x: me.body.x, y: me.body.y };
  tick(HELP_S - 0.8, true);
  check(Math.hypot(me.body.x - at.x, me.body.y - at.y) < 0.05, 'you stand there while you do it, whatever you press');
  check(r.down > 0, `it isn't up before the time's up (down ${r.down.toFixed(2)})`);
  tick(0.6);
  check(r.down === 0, 'then it\'s on its wheels');
  check(sent.some((m) => m.includes('storyLines') && m.includes(r.npcName ?? '?')), 'and thanks you');
  check(!pl.robots?.tipped, `no complaint on your record (tipped ${pl.robots?.tipped ?? 0})`);
  const from = { x: r.body.x, y: r.body.y };
  me.body.x += 30;
  tick(15);
  check(Math.hypot(r.body.x - from.x, r.body.y - from.y) > 3, 'and it carries on its way');
} else check(false, 'a robot to knock over');

const q = knock(r?.id, 2.4);
if (q) {
  lifts.length = 0;
  faceTalk(w, room.missions, pl, q.id);
  tick(0.5);
  const d = Math.hypot(me.body.x - q.body.x, me.body.y - q.body.y);
  check(d < 1.3, `pressed from a step off, you step up to it (${d.toFixed(2)} m)`);
  me.lastHitT = w.time;
  tick(0.2);
  check(lifts.length === 2 && lifts[1][3] === 0, `hit meanwhile, it's called off (${lifts.map((e) => e[3]).join(', ')})`);
  tick(HELP_S);
  check(q.down > 0, 'and it\'s left lying');
} else check(false, 'another robot to knock over');

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
