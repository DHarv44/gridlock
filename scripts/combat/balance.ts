// Reproducible estimates, not a substitute for playtests. No server, character or saved world is created.
import type { Ped } from '../../src/server/game/entities';
import type { World } from '../../src/server/game/world';
import { bullets } from '../../src/server/game/combat/gunAim';
import { Rng } from '../../src/shared/rng';
import { TICK_HZ } from '../../src/shared/protocol';
import { REGION, hitPedRegions, type HitRegion } from '../../src/shared/sim/hitRegions';
import { shotRay } from '../../src/shared/sim/aimRay';
import { impactDamage } from '../../src/shared/sim/weaponDamage';
import type { GunStats } from '../../src/shared/weaponParts';

/** Earliest re-fire tick under the existing cooldown subtraction, including floating-point boundaries. */
function cadence(seconds: number): number {
  let remaining = seconds, ticks = 0;
  while (remaining > 0 && ticks < 36000) { remaining = Math.max(0, remaining - 1 / TICK_HZ); ticks++; }
  return ticks / TICK_HZ;
}
export function perfect(s: GunStats, distance: number, region: HitRegion, armor: number) {
  const damage = impactDamage(s, region, distance) * (s.pellets ?? 1), shots = Math.ceil((100 + armor) / damage - 1e-9);
  const interval = cadence(1 / s.rate), reload = Math.ceil((s.reload - 1e-9) * TICK_HZ) / TICK_HZ;
  const reloads = s.clip > 0 ? Math.floor((shots - 1) / s.clip) : 0;
  const time = (shots - 1) * interval + reloads * Math.max(0, reload - interval);
  return { damage, shots, time, reloads };
}
/** Cold first shots, stationary aimed player against a standing proxy facing the shooter.
 * Calls the actual bullet generator and region/impact rules. Samples are independent; each starts with cold recoil. */
export function sample(s: GunStats, distance: number, trials = 1000, seed = 20261208) {
  const world = { rng: new Rng(seed) } as World;
  const ped = { player: {}, body: { vx: 0, vy: 0 }, spec: { accuracy: 1, runSpeed: 6.5 }, aimHeld: true } as Ped;
  let hit = 0, damage = 0, pellets = 0, lethal = 0;
  for (let i = 0; i < trials; i++) {
    ped.recoil = undefined; let total = 0, contacts = 0;
    for (const b of bullets(world, ped, s, 0, 0, false, true)) {
      const ray = shotRay(b.yaw, b.pitch ?? 0, s.range);
      const h = hitPedRegions(0, 0, 1.2, ray.dx, ray.dy, ray.dz, { x: distance, y: 0, foot: 0, angle: Math.PI });
      if (h) { contacts++; total += impactDamage(s, h.region, s.range * h.t); }
    }
    if (contacts) hit++; if (total >= 100) lethal++;
    pellets += contacts; damage += total;
  }
  return { distance, trials, hitPercent: hit * 100 / trials, meanDamage: damage / trials,
    meanContacts: pellets / trials, oneShotPercent: lethal * 100 / trials };
}
export const regionNames = [['Body', REGION.body], ['Head', REGION.head], ['Limbs', REGION.extremity]] as const;
