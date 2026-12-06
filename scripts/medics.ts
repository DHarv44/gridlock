// Headless checks of the paramedics (server/game/systems/dispatch.ts, ai/tasks.ts revive, ai/gurney.ts):
// a player downed anywhere in town gets an ambulance and is got up by a paramedic inside the down
// window (RULES.revive.window), paying the hospital's fee; holding the action button RULES.revive.giveUp
// seconds gives up (WASTED now), a tap or letting go early does nothing. A resident run down goes on the
// gurney, into the ambulance and into the hospital, and is let out of it some hours later.
// `npx tsx scripts/medics.ts [spots]`
export {};
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as pathJoin } from 'node:path';
const dir = mkdtempSync(pathJoin(tmpdir(), 'gridlock-medics-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { killPed } = await import('../src/server/game/combat/damage');
const { removePed } = await import('../src/server/game/factory');
const { BTN, Mode, TICK_HZ } = await import('../src/shared/protocol');
const { RULES } = await import('../src/shared/packs');
const { devTeleport } = await import('../src/server/game/systems/ways');
const { sidewalkPoint } = await import('../src/server/game/systems/spawnPoints');
const { deterministic } = await import('../src/server/game/determinism');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// The same run every time, however busy the machine (game/determinism.ts).
deterministic();
const room = new Room('MEDS', RULES.citySeed);
room.stop();
const w = room.world;
const pl = room.join('Patient', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
const me = () => w.peds.get(pl.pid)!;
let seq = 1;
/** While set, no ambulance crew is about (you come in by the hospital: one would get you up). */
let noMedics = false;
/** `secs` of ticks (an input a tick, the action button held or not); stops early once `done`. */
const run = (secs: number, act = false, done: () => boolean = () => false): number => {
  for (let i = 0; i < secs * TICK_HZ; i++) {
    pl.queue.push([seq++, 0, 0, 0, 0, 0, act ? BTN.act : 0, -1]);
    if (noMedics) for (const s of medicSquads()) for (const id of s.members) { const m = w.peds.get(id); if (m) removePed(w, m); }
    room.tick();
    if (done()) return (i + 1) / TICK_HZ;
  }
  return secs;
};
const up = () => !pl.down && pl.mode === Mode.Foot;
/** Back on your feet, wherever (after a WASTED: the respawn). */
const standUp = () => { if (!up()) run(60, false, up); };
const medicSquads = () => [...w.squads.values()].filter((s) => s.key === 'medic');
const blocks = w.city.blocks;

// 1. Down: the window is the rules' (3 minutes), and giving up takes the action button held.
standUp();
noMedics = true;
killPed(w, me(), null);
check(pl.down === RULES.revive.window && RULES.revive.window >= 180, `down for ${pl.down} s`);
run(0.5, true); run(0.5, false); run(0.5, true); run(0.5, false);
check(!!pl.down, 'taps of the action button while down give nothing up');
run(RULES.revive.giveUp - 0.5, true); run(0.5, false);
check(!!pl.down, `letting go after ${RULES.revive.giveUp - 0.5} s gives nothing up`);
const deaths = pl.deaths;
run(RULES.revive.giveUp + 0.2, true, () => !pl.down);
check(!pl.down && pl.deaths === deaths + 1, `held ${RULES.revive.giveUp} s: WASTED (deaths ${deaths} → ${pl.deaths})`);
standUp();
noMedics = false;

// 2. A resident run down by you: the paramedic fetches the gurney, wheels them to the ambulance,
// and they're kept in at the hospital (not dead), out of town till they're let out (section 4).
standUp();
const s3 = sidewalkPoint(w, blocks[11 % blocks.length]);
devTeleport(w, pl, s3.x, s3.y);
run(3);
const victim = [...w.peds.values()].find((p) => p.resident && !p.dead && !p.player && !p.vehicle && !p.duty && !p.persistent)!;
check(!!victim, 'a resident about to be run down');
// Laid 4 m along the sidewalk, on a side with nothing in the way (not through a wall into a building).
const [ox, oy] = [[4, 0], [-4, 0], [0, 4], [0, -4]].find(([dx, dy]) => !w.statics.raycast(s3.x, s3.y, s3.x + dx, s3.y + dy)) ?? [4, 0];
victim.body.x = s3.x + ox; victim.body.y = s3.y + oy; victim.body.vx = victim.body.vy = 0;
const r = victim.resident!;
killPed(w, victim, me(), true);
let wheeled = false, carried = false;
run(RULES.revive.window, false, () => {
  for (const p of w.peds.values()) if (p.wheeling) wheeled = true;
  if (victim.onGurney) carried = true;
  return !w.peds.has(victim.id);
});
const hospital = w.city.services.find((h) => h.lot === r.occupiedLot);
check(wheeled && carried, `a paramedic wheeled the gurney out (${wheeled}) and them on it (${carried})`);
check(!w.peds.has(victim.id) && !r.deceased && hospital?.verb === 'hospital' && (r.ward ?? 0) > w.gameDay * 1440 + w.gameMinutes,
  `loaded in: kept in at the hospital till minute ${r.ward} (not dead: ${!r.deceased})`);
if (hospital) {
  devTeleport(w, pl, hospital.x, hospital.y);
  run(20);
  check(!w.services!.pool.live(r) && r.ward !== undefined, 'by the hospital: still kept in before they\'re let out');
}

// 3. Downed on the sidewalks all over town: an ambulance comes and a paramedic gets you up in time.
const want = Number(process.argv[2] ?? 8);
const step = Math.max(1, Math.floor(blocks.length / want));
let revived = 0, worst = 0;
for (let k = 0; k < want; k++) {
  standUp();
  const s = sidewalkPoint(w, blocks[(k * step + 7) % blocks.length]);
  devTeleport(w, pl, s.x, s.y);
  run(3);
  const cash = pl.cash;
  pl.cash = Math.max(pl.cash, RULES.hospitalFee);
  const before = pl.cash;
  killPed(w, me(), null);
  let called = -1, from = 0, there = -1;
  const t = run(RULES.revive.window + 1, false, () => {
    const now = RULES.revive.window - (pl.down ?? 0);
    const q = medicSquads().find((q) => q.incident && Math.hypot(q.incident.x - s.x, q.incident.y - s.y) < 30);
    if (q && called < 0) { called = now; const v = w.vehicles.get(q.vehicle); from = v ? Math.hypot(v.body.x - s.x, v.body.y - s.y) : 0; }
    if (q && there < 0 && q.members.some((id) => { const m = w.peds.get(id); return m && !m.vehicle && Math.hypot(m.body.x - s.x, m.body.y - s.y) < 12; })) there = now;
    return !pl.down;
  });
  const ok = up();
  if (ok) revived++;
  worst = Math.max(worst, ok ? t : Infinity);
  console.log(`  spot ${k} (${Math.round(s.x)}, ${Math.round(s.y)}): ${ok ? `up after ${t.toFixed(0)} s` : 'WASTED'}, ambulance called ${called < 0 ? 'never' : `at ${called.toFixed(0)} s from ${from.toFixed(0)} m`}, a medic by you at ${there.toFixed(0)} s, fee ${before - pl.cash}`);
  pl.cash = cash;
}
check(revived === want, `a paramedic got you up at ${revived} of ${want} spots (slowest ${worst.toFixed(0)} s of ${RULES.revive.window})`);

// 4. By the hospital (last: the clock jumps on, if section 3 hasn't run it past already): the
// resident from section 2, let out, is anyone in a building again.
if (hospital) {
  standUp();
  const pool = w.services!.pool;
  devTeleport(w, pl, hospital.x, hospital.y);
  if (r.ward !== undefined && w.gameDay * 1440 + w.gameMinutes <= r.ward) {
    const out = r.ward + 1;
    w.gameDay = Math.floor(out / 1440); w.gameMinutes = out % 1440;
  }
  run(30, false, () => r.ward === undefined);
  // Out of its door when their day takes them out and the street has room for them (residentPool.ts).
  const p = pool.live(r);
  check(r.ward === undefined && !r.deceased,
    `let out: ${p ? `walking out, ${Math.round(Math.hypot(p.body.x - hospital.x, p.body.y - hospital.y))} m from the hospital` : r.occupiedLot === hospital.lot ? 'in the hospital till their day takes them out' : r.occupiedLot === undefined ? 'out and about' : `on to lot ${r.occupiedLot}`}`);
}

console.log(failures ? `${failures} check(s) failed` : 'all medic checks passed');
process.exit(failures ? 1 : 0);
