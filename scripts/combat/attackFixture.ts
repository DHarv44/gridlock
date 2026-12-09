// One real Room and a verified clear lane; tests add physical placed geometry without saving worlds.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Box2 } from '../../src/shared/world/shapes';
export async function attackFixture(label: string) {
  const dir = mkdtempSync(join(tmpdir(), `gridlock-${label}-`)); process.env.GRIDLOCK_DATA = dir;
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  const { Room } = await import('../../src/server/room');
  const { RULES, PEDS } = await import('../../src/shared/packs');
  const { spawnPed } = await import('../../src/server/game/factory');
  const room = new Room('ATTACK', RULES.citySeed); room.stop();
  const joined = room.join('Attack tester', { send: () => {}, close: () => {} }); room.stop();
  if (typeof joined === 'string') throw new Error(joined);
  const pl = joined, w = room.world, me = w.peds.get(pl.pid)!; pl.god = true;
  for (const p of [...w.peds.values()]) if (p !== me) w.peds.delete(p.id);
  w.vehicles.clear();
  const street = w.city.segs.find(s => s.axis === 'h' && s.lanes >= 2 && s.x1 - s.x0 > 150 && s.x0 > 500
    && !w.statics.raycast(s.x0 + 20, (s.y0 + s.y1) / 2, s.x0 + 85, (s.y0 + s.y1) / 2));
  assert.ok(street, 'verified open physical lane');
  const x = street.x0 + 30, y = (street.y0 + street.y1) / 2;
  const mark = spawnPed(w, PEDS.findIndex(p => p.behaviour === 'civilian' && !p.child && !p.rover), x + 15, y, 0, false); mark.ai = null;
  const cover = (boxes: Box2[] = []) => w.statics.placed.set(boxes, label);
  function reset() {
    cover(); w.vehicles.clear(); w.projectiles.clear(); w.fires.clear(); w.fx.length = 0;
    for (const p of [me, mark]) {
      Object.assign(p.body, { x: p === me ? x : x + 15, y, alt: 0, angle: 0, vx: 0, vy: 0 });
      Object.assign(p, { hp: 1000, armor: 0, dead: false, down: 0, stagger: 0, burning: 0, vehicle: 0,
        aim: 0, aimPitch: undefined, steady: false, aimHeld: false, crouched: false, crouchAmount: 0,
        coverSide: 0, coverHug: 0, fireCd: 0, reloadT: 0, weaponAction: undefined, trigger: false, triggerPrev: false,
        cook: undefined, swing: undefined, combo: undefined, recoil: undefined, outcomeFinalized: false });
    }
    w.rebuildHashes();
  }
  reset();
  return { w, pl, me, mark, x, y, reset, cover };
}
