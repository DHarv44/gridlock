import type { Ped } from '../entities';
import { removePed, spawnPed } from '../factory';
import type { World } from '../world';
import { npcObserved } from './streamIn';

// Each table position can have a regular waiting between games. Store only an ID so that normal
// population cleanup can release the actor once all players leave.
const seats = new WeakMap<World, Map<string, number>>();

export function tablePerson(w: World, arch: number, at: { x: number; y: number; angle: number }): Ped {
  let room = seats.get(w);
  if (!room) seats.set(w, room = new Map());
  const key = `${at.x},${at.y}`, old = w.peds.get(room.get(key) ?? 0);
  if (old && !old.dead && !old.down && !old.vehicle && old.ai?.task === 'stand' &&
      Math.hypot(old.body.x - at.x, old.body.y - at.y) < 1.5) return old;
  const p = spawnPed(w, arch, at.x, at.y, at.angle);
  room.set(key, p.id);
  return p;
}

export function releaseTablePerson(w: World, p: Ped): void {
  p.persistent = false;
  if (!npcObserved(w, p.body.x, p.body.y)) { removePed(w, p); return; }
  if (p.ai?.post) {
    p.ai.post = { ...p.ai.post, pose: undefined, doing: 'Watching the table' };
  }
}
