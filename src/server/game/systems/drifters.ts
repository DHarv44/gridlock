// People of no fixed address (packs ZoneSpec `drifters`: a bum) where no camp's within reach (or
// the town has none; near a camp they're its people: game/campLife.ts): nobody's resident, so the
// census never puts them in the street; instead each zone keeps its count of them hanging about
// near every player, topped up out of sight one at a time. Most loiter at a spot, some drift round
// the block. The usual despawn takes them away once nobody can see them.
import { pedIndex, RULES, ZONES } from '../../../shared/packs';
import type { Ped } from '../entities';
import { spawnPed } from '../factory';
import { setTask } from '../ai/tasks';
import type { World } from '../world';
import { pedSpawn } from './spawnPoints';

/** How far round a player they're counted (m), and the share that loiter rather than drift. */
const RANGE = 170;
const LOITER = 0.7;

/** Called with each player's street position as the population ticks. */
export function keepDrifters(w: World, x: number, y: number): Ped | null {
  const zi = w.map.zoneAt(x, y);
  const want = zi >= 0 ? ZONES[zi].drifters : undefined;
  if (!want?.length || w.peds.size >= RULES.pedCap) return null;
  for (const d of want) {
    const arch = pedIndex(d.id);
    let have = 0;
    w.pedsNear(x, y, RANGE, (p) => { if (p.arch === arch && !p.dead && !p.player) have++; });
    if (have >= d.count) continue;
    const s = pedSpawn(w, x, y, RULES.spawnRadius[0], RULES.spawnRadius[1]);
    if (!s) return null;
    const p = spawnPed(w, arch, s.spot.x, s.spot.y, s.spot.angle);
    p.ai!.block = s.block.id;
    if (w.rng.chance(LOITER)) {
      p.ai!.post = { x: p.body.x, y: p.body.y, angle: s.spot.angle };
      setTask(p, 'stand');
    } else {
      setTask(p, 'wander');
      p.ai!.corner = Math.floor(w.rng.next() * 4);
    }
    return p; // one a tick is plenty
  }
  return null;
}
