// How often NPCs hit with a pistol at 15 m (server/game/combat/fire.ts, PedArchetype.accuracy):
// soldiers best, then the police, then gangs, civilians worst. `npx tsx scripts/accuracy.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/accuracy';
const { Room } = await import('../src/server/room');
const { RULES, pedIndex, weaponIndex } = await import('../src/shared/packs');
const { giveWeapon, spawnPed } = await import('../src/server/game/factory');
const { tickWeapon, tryFire } = await import('../src/server/game/combat/fire');

const room = new Room('ACCY', RULES.citySeed);
room.stop();
const w = room.world;
// A long straight east-west street near the middle of town, cleared.
const mid = (s: (typeof w.city.segs)[number]) => ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 });
const cx = w.city.segs.reduce((a, s) => a + mid(s).x, 0) / w.city.segs.length;
const cy = w.city.segs.reduce((a, s) => a + mid(s).y, 0) / w.city.segs.length;
const seg = w.city.segs
  .filter((s) => s.axis === 'h' && Math.abs(s.uy ?? 0) < 0.01 && !s.bridge && Math.abs(s.x1 - s.x0) > 60)
  .sort((a, b) => Math.hypot(mid(a).x - cx, mid(a).y - cy) - Math.hypot(mid(b).x - cx, mid(b).y - cy))[0];
const { x, y } = mid(seg);
const RANGE = 15, SHOTS = 1000;
let failures = 0;
const rate = (arch: string): number => {
  for (const p of [...w.peds.values()]) w.peds.delete(p.id);
  w.vehicles.clear();
  const shooter = spawnPed(w, pedIndex(arch), x - RANGE / 2, y, 0, false);
  const target = spawnPed(w, pedIndex('civilian'), x + RANGE / 2, y, 0, false);
  shooter.weapons = []; shooter.wi = giveWeapon(shooter, weaponIndex('pistol'), 0);
  w.rebuildHashes();
  let hits = 0;
  for (let k = 0; k < SHOTS; k++) {
    const h = shooter.weapons[shooter.wi]; h.clip = 15; h.ammo = 0;
    shooter.fireCd = 0; shooter.aim = 0; shooter.trigger = true; shooter.triggerPrev = false;
    target.hp = 1e6; target.armor = 0; target.dead = false;
    tryFire(w, shooter);
    if (target.hp < 1e6) hits++;
    // As NPCs pace their shots: the gun settles back from its recoil between pulls (shared/sim/recoil.ts).
    tickWeapon(shooter, 0.6);
  }
  return hits / SHOTS;
};
const tiers: [string, string[]][] = [['military', ['soldier']], ['police', ['cop', 'swat', 'agent']], ['gangs', ['v22_soldier', 'd9_soldier', 'oro7_soldier', 'dealer']], ['civilians', ['civilian', 'clerk', 'guard']]];
const best: number[] = [], worst: number[] = [];
for (const [tier, ids] of tiers) {
  const rs = ids.map((id) => [id, rate(id)] as const);
  console.log(`${tier.padEnd(10)} ${rs.map(([id, r]) => `${id} ${(r * 100).toFixed(0)}%`).join(', ')}`);
  best.push(Math.max(...rs.map(([, r]) => r))); worst.push(Math.min(...rs.map(([, r]) => r)));
}
for (let i = 1; i < tiers.length; i++) {
  const ok = best[i] < worst[i - 1];
  console.log(`${ok ? 'ok  ' : 'FAIL'} every ${tiers[i - 1][0]} shot beats every ${tiers[i][0]} shot`);
  if (!ok) failures++;
}
console.log(failures ? `${failures} check(s) failed` : 'all accuracy checks passed');
process.exit(failures ? 1 : 0);
