// Projectile flight, impacts, grenade fuses, molotov fires and burning.
import { WEAPONS } from '../../../shared/packs';
import { BOOM, FX } from '../../../shared/protocol';
import { damagePed, damageVehicle, explode, spawnFire } from '../combat/damage';
import { flightSolid, flightWorld } from '../../../shared/sim/flightTrace';
import { type ShotLine } from '../../../shared/sim/combatTrace';
import { shotTargets } from '../combat/shotTargets';
import { stepStraight } from '../../../shared/sim/projectileFlight';
import { solidHit } from '../combat/shotObstacles';
import type { Projectile } from '../entities';
import type { World } from '../world';
import { stepLob } from '../../../shared/sim/lob';
import { untouchable } from '../../../shared/kids';

export function updateProjectiles(w: World, dt: number): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  for (const pr of w.projectiles.values()) {
    const p = WEAPONS[pr.weapon]?.projectile;
    if (!p) { w.projectiles.delete(pr.id); continue; }
    const owner = w.peds.get(pr.owner), skip = pr.launchVehicle ?? owner?.vehicle ?? 0;
    const targets = (r: ShotLine) => shotTargets(w, owner, r.x, r.y, r.dx, r.dy, skip);
    const world = flightWorld(w.statics, targets);
    // Substeps keep gravity/ricochet behavior identical to the 30 Hz preview. Straight impacts
    // sweep the entire segment, never only its endpoint, even at high projectile speeds.
    for (let left = dt; left > 1e-9 && w.projectiles.has(pr.id);) {
      if (pr.life <= 0 || p.fuse && pr.fuse <= 0) { detonate(w, pr); break; }
      const step = Math.min(left, 1 / 30, pr.life, p.fuse ? pr.fuse : Infinity);
      if (p.arc) {
        const struck = stepLob(pr, step, world);
        if (pr.z <= 0.003 && w.map.isWater(pr.x, pr.y)) { w.emit(FX.Splash, Math.round(pr.x), Math.round(pr.y)); w.projectiles.delete(pr.id); break; }
        if (struck && p.fire) { detonate(w, pr); break; }
      } else {
        const r = { x: pr.x, y: pr.y, z: pr.z + w.statics.groundAt(pr.x, pr.y), dx: pr.vx * step, dy: pr.vy * step, dz: pr.vz * step };
        const hit = stepStraight(pr, step, w.statics, targets(r));
        if (hit.kind !== 'none' || pr.z <= 0) { detonate(w, pr); break; }
      }
      pr.life -= step; if (p.fuse) pr.fuse -= step; left -= step;
      if (pr.life <= 1e-9 || p.fuse && pr.fuse <= 1e-9) detonate(w, pr);
    }
  }
}

function detonate(w: World, pr: Projectile, x = pr.x, y = pr.y): void {
  const p = WEAPONS[pr.weapon].projectile!;
  w.projectiles.delete(pr.id);
  if (pr.z <= 0.05 && w.map.isWater(x, y)) { w.emit(FX.Splash, Math.round(x), Math.round(y)); return; }
  if (p.fire) {
    w.emit(FX.Boom, Math.round(x * 10) / 10, Math.round(y * 10) / 10, 2, BOOM.fire, pr.z);
    for (let k = 0; k < 6; k++) {
      const a = w.rng.next() * Math.PI * 2, d = w.rng.range(0, p.radius * 0.7);
      const tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d;
      const z = pr.z + w.statics.groundAt(x, y) + 0.01;
      const surface = flightSolid(w.statics, { x: tx, y: ty, z, dx: 0, dy: 0, dz: -Math.max(0.02, z + 1) });
      if (!surface || surface.nz < 0.5) continue;
      const h = z - Math.max(0.02, z + 1) * surface.t + 0.01;
      const block = solidHit(w, x, y, z, tx - x, ty - y, h - z);
      if (block !== null && block < 0.99) continue;
      spawnFire(w, tx, ty, w.rng.range(1.4, 2.4), w.rng.range(6, 10), pr.owner, h - w.statics.groundAt(tx, ty));
    }
    return;
  }
  // A charge on a fuse (a grenade, thrown or launched) goes with a crack; a rocket or a shell booms.
  explode(w, x, y, p.radius, p.blast, pr.owner, 0, p.fuse ? BOOM.sharp : BOOM.blast, { z: pr.z, weapon: pr.weapon });
}

/** Each pulse (4 a second) a person standing in fire takes one hit, however many patches overlap
 *  them (a molotov lays six), then burns on for a while after stepping out. */
const FIRE_HIT = 4, BURN_DPS = 13;
const scorched = new Set<number>();

export function updateFires(w: World, dt: number): void {
  const pulse = Math.floor(w.time * 4) !== Math.floor((w.time - dt) * 4);
  scorched.clear();
  for (const f of w.fires.values()) {
    f.life -= dt;
    if (f.life <= 0) { w.fires.delete(f.id); continue; }
    if (!pulse) continue;
    w.pedsNear(f.x, f.y, f.r + 0.4, (p) => {
      if (p.dead || scorched.has(p.id) || untouchable(p.spec)) return;
      const z = w.statics.groundAt(f.x, f.y) + (f.z ?? 0) + 0.1, h = w.statics.groundAt(p.body.x, p.body.y) + p.body.alt + 0.4;
      if (Math.abs(h - z) > 1.4 || solidHit(w, f.x, f.y, z, p.body.x - f.x, p.body.y - f.y, h - z) !== null) return;
      const before = p.hp + p.armor;
      damagePed(w, p, FIRE_HIT, f.owner, { fire: true, from: { x: f.x, y: f.y } });
      if (p.hp + p.armor < before) {
        scorched.add(p.id);
        if (!p.dead) { p.burning = Math.max(p.burning, 3); p.burnOwner = f.owner; }
      }
    });
    w.vehiclesNear(f.x, f.y, f.r + 3, (v) => {
      const z = w.statics.groundAt(f.x, f.y) + (f.z ?? 0) + 0.1, h = w.statics.groundAt(v.body.x, v.body.y) + v.body.alt + 0.4;
      if (Math.abs(h - z) > 1.4 || solidHit(w, f.x, f.y, z, v.body.x - f.x, v.body.y - f.y, h - z, v.id) !== null) return;
      if (Math.hypot(v.body.x - f.x, v.body.y - f.y) < f.r + v.spec.width) damageVehicle(w, v, 9, f.owner);
    });
  }
  // Burning peds.
  for (const p of w.peds.values()) {
    if (p.burning <= 0 || p.dead) continue;
    if (untouchable(p.spec)) { p.burning = 0; continue; }
    p.burning -= dt;
    if (p.vehicle) { p.burning = 0; continue; }
    if (w.map.isWater(p.body.x, p.body.y)) { p.burning = 0; continue; }
    damagePed(w, p, BURN_DPS * dt, p.burnOwner ?? 0, { fire: true });
  }
}
