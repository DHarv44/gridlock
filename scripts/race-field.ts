// Fixed race fields: real race controls, vehicle physics, collisions and damage, without ambient
// town work changing the RNG stream. The full-room race check remains in races.ts.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { RaceView } from '../src/shared/race';
import type { Car } from '../src/server/game/systems/raceGrid';

const previous = process.env.GRIDLOCK_DATA;
const dir = mkdtempSync(join(tmpdir(), 'gridlock-race-field-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES, UNIVERSE } = await import('../src/shared/packs');
const { sanitizeCharacter } = await import('../src/server/characters');
const { Rng } = await import('../src/shared/rng');
const { lineUp, worldLine } = await import('../src/server/game/systems/raceGrid');
const { updateVehicles } = await import('../src/server/game/systems/movement');
const { resolveContacts } = await import('../src/server/game/systems/contacts');
const { removeVehicle, removePed } = await import('../src/server/game/factory');
const room = new Room('RFIX', RULES.citySeed);
room.stop();
const w = room.world, site = w.city.circuits![0], oval = site.courses[0], dt = 1 / 30;

const create = (id: string, name: string) => {
  const character = sanitizeCharacter({ id, universe: UNIVERSE.id, name, look: {}, created: 1,
    lastPlayed: 1, cash: 0, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {}, rules: {} })!;
  const pl = room.join(name, { send: () => {}, close: () => {} }, character);
  if (typeof pl === 'string') throw new Error(pl);
  room.stop();
  return { pl, ped: w.peds.get(pl.pid)! };
};
const a = create('fieldA', 'Ada Quill'), b = create('fieldB', 'Bo Fenn');
const pts = worldLine(site, oval);
// As in races.ts: one player drives the inside lane; the other stays on the grid. Six NPCs
// must pass both of them and each other, with collision damage and retirement still enabled.
const inside = pts.map(([x, y], k, all): [number, number] => {
  const [nx, ny] = all[(k + 1) % all.length], dx = nx - x, dy = ny - y, length = Math.hypot(dx, dy) || 1;
  const side = -dy * (site.cx - x) + dx * (site.cy - y) > 0 ? 1 : -1;
  return [x - dy / length * 6 * side, y + dx / length * 6 * side];
});
type Field = { view: RaceView; cars: Car[]; field: number; firstDone: number; pts: [number, number][] };
let failures = 0;
try {
  // Reset only between races, never repair a car or alter damage during a race. Consecutive seeds
  // vary the roster, pace and passing choices; earlier controllers stalled in several of these.
  for (let seed = 1; seed <= 20; seed++) {
    for (const v of [...w.vehicles.values()]) removeVehicle(w, v);
    for (const p of [...w.peds.values()]) if (!p.player) removePed(w, p);
    w.fx = []; w.fires.clear(); w.pickups.clear(); w.time = 0; w.rng = new Rng(seed);
    for (const x of [a, b]) {
      x.ped.hp = x.ped.spec.hp; x.ped.dead = false; x.ped.vehicle = 0; x.ped.seat = -1; x.pl.mode = 0;
    }
    const cars = lineUp(w, site, 0, [a, b].map(({ pl, ped }) => ({ pid: pl.id, ped, name: pl.name })), 8, 0);
    const view: RaceView = { id: seed, site: 0, course: 0, laps: 3, host: a.pl.name, phase: 'racing', t: 0, cars: [] };
    (room.races as unknown as { races: Field[] }).races = [{ view, cars, field: 8, firstDone: 0, pts }];
    let along = inside.length - 3;
    for (let k = 0; k < 600 * 30 && view.phase === 'racing'; k++) {
      const v = w.vehicles.get(a.ped.vehicle);
      assert.ok(v, `seed ${seed}: the player lost their race car`);
      along += 38 * dt / 4;
      const i = Math.floor(along) % inside.length, p = inside[i], q = inside[(i + 1) % inside.length], f = along - Math.floor(along);
      Object.assign(v.body, { x: p[0] + (q[0] - p[0]) * f, y: p[1] + (q[1] - p[1]) * f,
        angle: Math.atan2(q[1] - p[1], q[0] - p[0]) });
      v.body.vx = Math.cos(v.body.angle) * 38; v.body.vy = Math.sin(v.body.angle) * 38;
      w.time += dt;
      updateVehicles(w, dt); w.rebuildHashes(); resolveContacts(w); room.races.update(dt);
      w.fx = [];
    }
    const npcs = cars.filter((c) => !c.pid), ada = cars.find((c) => c.pid === a.pl.id)!;
    const bad = npcs.filter((c) => c.done < 0 || c.best <= 35000 || c.best >= 90000);
    const ok = view.phase === 'done' && ada.done > 0 && ada.t.lap === 3 && npcs.length === 6 && !bad.length;
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'} race field ${seed}: ${npcs.map((c) =>
      `${c.name} ${(c.best / 1000).toFixed(2)}s${c.done < 0 ? ' retired' : c.done === 0 ? ' running' : ''}`).join(', ')}`);
    if (!ok) console.error(JSON.stringify({ seed, phase: view.phase, bad: bad.map((c) => ({ name: c.name,
      lap: c.t.lap, best: c.best, done: c.done, lane: c.lane, off: c.t.off,
      hp: w.vehicles.get(c.veh)?.hp, body: w.vehicles.get(c.veh)?.body })) }));
  }
  assert.equal(failures, 0, `${failures} of 20 fixed race fields failed`);
  console.log('PASS 20 fixed race fields with real physics, contacts and damage');
} finally {
  room.stop();
  rmSync(dir, { recursive: true, force: true });
  if (previous === undefined) delete process.env.GRIDLOCK_DATA; else process.env.GRIDLOCK_DATA = previous;
}
