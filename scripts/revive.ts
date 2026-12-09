// Headless checks of getting a downed player up (server/game/systems/revive.ts): killed, a player is
// down, not WASTED, and nothing touches them; another player holding the action key over them gets
// them up with all they had (not from a car); the window running out, or giving up, is WASTED and
// costs what a death costs; drowned, there's no window; a medic at hand gets them up for the hospital
// fee; under One Life a revive keeps the life and only WASTED writes the memorial.
// `npx tsx scripts/revive.ts`
export {};
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as pathJoin } from 'node:path';
const dir = mkdtempSync(pathJoin(tmpdir(), 'gridlock-revive-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { sanitizeCharacter } = await import('../src/server/characters');
const { Room } = await import('../src/server/room');
const { damagePed, explode, killPed } = await import('../src/server/game/combat/damage');
const { BTN, Mode, PF, REVIVE_SLOT, TICK_HZ } = await import('../src/shared/protocol');
const { pedFlags, reviveWork } = await import('../src/server/game/systems/snapshot');
const { pedIndex, RULES, UNIVERSE, VEHICLES } = await import('../src/shared/packs');
const { removePed, removeVehicle, seatPed, spawnPed, spawnVehicle, unseatPed } = await import('../src/server/game/factory');
const { revive, setTask } = await import('../src/server/game/ai/tasks');
const { carried } = await import('../src/server/game/items/gear');
const { fateOf } = await import('../src/server/fate');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('REVV', RULES.citySeed);
room.stop();
const w = room.world;
type Sent = { t: string; [k: string]: unknown };
const make = (id: string, name: string, rules?: object) => sanitizeCharacter({ id, universe: UNIVERSE.id, name, look: {}, created: 1, lastPlayed: 1, cash: 1000, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {}, played: 3000, rules })!;
const join = (id: string, name: string, rules?: object) => {
  const sent: Sent[] = [];
  let closed = false;
  const pl = room.join('x', { send: (s: string) => sent.push(JSON.parse(s)), close: () => { closed = true; room.leave(pl as never); } }, make(id, name, rules));
  if (typeof pl === 'string') throw new Error(pl);
  return { pl, sent, closed: () => closed };
};
type P = ReturnType<typeof join>['pl'];
const body = (pl: P) => w.peds.get(pl.pid)!;
let seq = 1;
/** No ambulance crews about (one at a scene would get them up for the fee, as in 8). */
const medicsOff = () => { for (const s of [...w.squads.values()]) if (s.key === 'medic') for (const id of s.members) { const m = w.peds.get(id); if (m) removePed(w, m); } };
/** `secs` of ticks, `holding` the action key held (an input a tick, as a client sends them). */
const run = (secs: number, holding: P[] = []) => {
  for (let i = 0; i < secs * TICK_HZ; i++) {
    for (const h of holding) h.queue.push([seq++, 0, 0, 0, 0, 0, BTN.act, -1]);
    medicsOff();
    room.tick();
  }
};
/** Stood beside someone (on foot, dry ground: where `a` is). */
const beside = (helper: P, down: P) => { const b = body(down).body, h = body(helper).body; h.x = b.x + 1; h.y = b.y; h.vx = h.vy = 0; };

const a = join('rev-a', 'Alice'), b = join('rev-b', 'Bob');
const A = a.pl, B = b.pl;
// Somewhere dry to fall: wherever Alice came in.
body(B).body.x = body(A).body.x + 1; body(B).body.y = body(A).body.y;

// 1. Killed: down, not WASTED; nothing lost yet, and no frag to the killer yet.
A.cash = 1000;
const gear0 = carried(A.gear).length, deaths0 = A.deaths, frags0 = B.frags;
killPed(w, body(A), body(B));
check(A.mode === Mode.Dead && (A.down ?? 0) > RULES.revive.window - 0.1 && A.deaths === deaths0, `killed: down for ${A.down?.toFixed(1)} s, no death counted yet`);
check(A.cash === 1000 && carried(A.gear).length === gear0, 'down: the cash and the gear are still theirs');
check(B.frags === frags0, 'no frag for a downing: not till WASTED');
B.wanted = 0; B.pending = {}; // (or the police would be at Bob all through)
const you = () => [...a.sent].reverse().find((m) => m.t === 's')?.you as { down?: number } | undefined;
run(0.5);
check((you()?.down ?? 0) > 0, `their snapshot says how long they've got (${you()?.down} s)`);

// 2. Nothing hurts a downed player: shots, a blast, another kill. (Bob stands well back.)
body(B).body.x += 30;
damagePed(w, body(A), 500, body(B).id);
explode(w, body(A).body.x, body(A).body.y, 1.5, 400, 0);
killPed(w, body(A), null);
run(0.2);
check(A.mode === Mode.Dead && (A.down ?? 0) > 0 && A.deaths === deaths0 && A.cash === 1000, 'shot, blown up and killed again: still down, nothing lost');
check(B.mode === Mode.Foot, 'Bob was clear of the blast');
// What the blast set alight is put out (Bob would stand in it, and burning, help nobody up).
w.fires.clear(); body(B).burning = 0; body(B).hp = body(B).spec.hp;
beside(B, A);

// 3. From a car, holding the key does nothing.
const carType = VEHICLES.findIndex((v) => v.movement === 'wheels' && !v.trailer);
const car = spawnVehicle(w, carType, body(A).body.x + 2, body(A).body.y, 0);
seatPed(w, body(B), car, 0);
run(RULES.revive.hold + 1, [B]);
check(A.mode === Mode.Dead && !!A.down, 'not from a car');
unseatPed(w, body(B), false);
removeVehicle(w, car); // (gone, or Bob stands in it)

// 4. On foot beside them, the key held: up, with everything, the death never counted.
beside(B, A);
run(1, [B]);
check(!!B.reviving && B.reviving.t > 0.5, `holding the key over them: getting them up (${B.reviving?.t.toFixed(1)} s; Bob hit ${(w.time - body(B).lastHitT).toFixed(1)} s ago)`);
// Everyone sees it (client render/revivePose.ts): Bob kneeling (busy), his weapon put away, and how
// far through he is in his row's on-foot seat slot.
{
  const row = [...a.sent].reverse().map((m) => (m.e as number[][] | undefined)?.find((r) => r[0] === body(B).id)).find(Boolean);
  const k = row ? (row[REVIVE_SLOT] - 1) / 100 : -1, want = B.reviving!.t / RULES.revive.hold;
  check(!!row && !!(row[6] & PF.busy) && row[7] === -1 && Math.abs(k - want) < 0.1,
    `Alice's snapshot: Bob kneeling, hands free, ${(k * 100).toFixed(0)}% through (${(want * 100).toFixed(0)}%)`);
}
run(1); // let go: starts over
check(reviveWork(body(B)) === 0 && !(pedFlags(body(B)) & PF.busy), 'let go, he stands: not kneeling, nothing through');
check(!B.reviving && A.mode === Mode.Dead, 'letting go starts it over');
beside(B, A);
run(RULES.revive.hold + 0.5, [B]);
const pa = body(A);
check(A.mode === Mode.Foot && !pa.dead && !A.down, 'held long enough: they\'re up');
check(Math.abs(pa.hp - pa.spec.hp * RULES.revive.hp) < 1, `with ${pa.hp.toFixed(0)} of ${pa.spec.hp} health`);
check(A.cash === 1000 && carried(A.gear).length === gear0 && A.deaths === deaths0, 'with all their cash and gear, no death counted');
check(B.cash >= 0 && !b.sent.some((m) => m.t === 'cash'), 'the helper gets nothing for it');

// 5. Downed again by Bob, and nobody comes: the window runs out, WASTED, the death costs what it
// always did, and Bob's frag counts, once for both downings.
A.cash = 1000;
killPed(w, body(A), body(B));
B.wanted = 0; B.pending = {};
body(B).body.x += 30;
run(RULES.revive.window + 0.5);
check(A.deaths === deaths0 + 1 && !A.down, `the window ran out: WASTED, the death counted (${A.deaths})`);
check(A.cash === 1000 - Math.floor(1000 * RULES.deathCashLoss), `the cash fell ($${A.cash})`);
check(B.frags === frags0 + 1, `downed twice, got up once, WASTED once: one frag to the downer (${B.frags - frags0})`);
run(6);
check(A.mode === Mode.Foot && body(A) !== pa, 'and they respawn as ever');

// 6. Giving up: WASTED at once.
A.cash = 1000;
const d1 = A.deaths;
killPed(w, body(A), null);
room.onMessage(A, { t: 'giveUp' });
check(!A.down && A.deaths === d1 + 1 && A.mode === Mode.Dead, 'giving up: WASTED now');
run(6);

// 7. Drowned: no window.
const xs = w.city.xs, ys = w.city.ys;
let wet: { x: number; y: number } | null = null;
for (let x = xs[0].pos; x < xs[xs.length - 1].pos && !wet; x += 10) for (let y = ys[0].pos; y < ys[ys.length - 1].pos && !wet; y += 10) if (w.map.isWater(x, y)) wet = { x, y };
if (wet) {
  const d2 = A.deaths;
  Object.assign(body(A).body, wet);
  killPed(w, body(A), null);
  check(!A.down && A.deaths === d2 + 1, 'drowned: no window, WASTED at once');
  run(6);
} else check(false, 'some water to drown in');

// 8. An assigned medic at hand gets them up, for the hospital fee. Isolate the treatment/pose
// clock from ambient traffic and incidental collisions after the long full-city scenarios above.
// Dispatch/pathfinding belongs to scripts/medics.ts; this case calls the real treatment task.
const clear = w.city.segs.map(s => ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 }))
  .find(p => !w.map.isWater(p.x, p.y) && !w.statics.raycast(p.x, p.y, p.x + 1, p.y, 1.2));
if (!clear) throw new Error('No clear treatment fixture.');
Object.assign(body(A).body, { ...clear, alt: 0, vx: 0, vy: 0 });
body(B).body.x = body(A).body.x + 3; body(B).body.y = body(A).body.y; // somewhere dry, by Bob
Object.assign(body(A).body, { x: body(B).body.x - 3, y: body(B).body.y });
A.cash = 1000;
const d3 = A.deaths;
killPed(w, body(A), null);
const medic = spawnPed(w, pedIndex('paramedic'), body(A).body.x + 0.8, body(A).body.y);
setTask(medic, 'revive', body(A).id);
const treat = (seconds: number) => { for (let i = 0; i < seconds * TICK_HZ; i++) revive(w, medic, 1 / TICK_HZ); };
treat(1.6);
// A medic shows the same: kneeling, facing them, as far through.
const mw = reviveWork(medic), faces = Math.abs(Math.atan2(body(A).body.y - medic.body.y, body(A).body.x - medic.body.x) - medic.body.angle) < 0.05;
check(A.mode === Mode.Foot || (!!(pedFlags(medic) & PF.busy) && mw > 1 && faces), `the medic kneels at them, facing them, ${mw - 1}% through`);
treat(1.6);
for (let i = 0; i < 4 * TICK_HZ && A.mode === Mode.Dead; i++) revive(w, medic, 1 / TICK_HZ);
check(A.mode === Mode.Foot && A.deaths === d3 && A.cash === 1000 - RULES.hospitalFee, `a medic got them up, for the fee ($${A.cash})`);

// 9. One Life: got up, still playing; left down, WASTED writes the memorial.
const h = join('rev-h', 'Hardy', { oneLife: true });
const H = h.pl;
Object.assign(body(H).body, { x: body(B).body.x + 1, y: body(B).body.y });
killPed(w, body(H), null);
beside(B, H);
run(RULES.revive.hold + 0.5, [B]);
check(H.mode === Mode.Foot && w.players.has(H.id) && !h.closed() && !h.sent.some((m) => m.t === 'fate' && (m.fate as { dead?: unknown })?.dead), 'One Life, got up in time: the life goes on');
killPed(w, body(H), null);
run(RULES.revive.window + 6);
check(h.closed() && h.sent.some((m) => m.t === 'fate' && (m.fate as { dead?: unknown })?.dead), 'One Life, nobody came: WASTED, the memorial, out of the game');

// 10. One Life, leaving while down: WASTED, the memorial.
const q = join('rev-q', 'Quitter', { oneLife: true });
Object.assign(body(q.pl).body, { x: body(B).body.x + 1, y: body(B).body.y });
killPed(w, body(q.pl), null);
room.leave(q.pl);
const back = room.join('x', { send: () => {}, close: () => {} }, make('rev-q', 'Quitter', { oneLife: true }));
check(typeof back === 'string' && back.includes('dead'), `One Life, leaving while down: WASTED all the same, not let back ("${back}")`);

// 11. The room closing (a redeploy) inside someone's window: WASTED, as if they'd left.
const s = join('rev-s', 'Shutdown', { oneLife: true });
Object.assign(body(s.pl).body, { x: body(B).body.x + 1, y: body(B).body.y });
const sd = s.pl.deaths;
killPed(w, body(s.pl), null);
run(0.5);
check(!!s.pl.down && s.pl.deaths === sd && !fateOf('rev-s').dead, 'down, the room still open: still down');
room.persist();
check(!s.pl.down && s.pl.deaths === sd + 1 && !!fateOf('rev-s').dead, 'the room closing while they\'re down: WASTED, and under One Life the memorial');

console.log(failures ? `${failures} check(s) failed` : 'all revive checks passed');
process.exit(failures ? 1 : 0);
