import type { WeaponSpec } from '../../shared/packs/types';
import { gunSlots } from './gunParts';
import { WEAPON_MODELS } from './weaponModels';

/** The space each takes in the inventory grid (docs/INVENTORY.md), and the sidearms that go in the
 *  holster (every other gun is a long one, bar blades and throwables). */
const CARRY: Record<string, Pick<WeaponSpec, 'cells' | 'carry'>> = {
  knife: { cells: [2, 1] }, bat: { cells: [4, 1] }, machete: { cells: [3, 1] },
  pipe: { cells: [3, 1] }, crowbar: { cells: [3, 1] }, club: { cells: [4, 1] }, nightstick: { cells: [3, 1] },
  pistol: { cells: [2, 1], carry: 'holster' }, revolver: { cells: [2, 1], carry: 'holster' },
  smg: { cells: [3, 2] }, tac_smg: { cells: [3, 2] }, shotgun: { cells: [5, 1] }, sawnoff: { cells: [3, 1] }, auto_shotgun: { cells: [5, 2] },
  carbine: { cells: [4, 2] }, rifle: { cells: [5, 2] }, sniper: { cells: [6, 2] }, lmg: { cells: [6, 2] }, minigun: { cells: [6, 3] },
  flamethrower: { cells: [5, 2] }, grenade: { cells: [1, 1] }, molotov: { cells: [2, 1] }, grenade_launcher: { cells: [4, 2] }, rpg: { cells: [6, 2] },
};

/** How each gun kicks and spreads (WeaponSpec.recoil, shared/sim/recoil.ts; radians): the climb and
 *  the drift aside per shot, how fast it settles (rad/s), the cone aimed and standing still, the most
 *  sustained fire adds to it, and how much wider on the run and from the hip. Pistols snap up and
 *  settle quickly; SMGs climb steadily; shotguns kick once, hard (their pellets spread by `spread`);
 *  rifles kick harder than an SMG but group tighter. Tapping lands; holding the trigger climbs. */
const R = (kick: number, drift: number, recover: number, cone: number, bloom: number, move: number, hip: number) =>
  ({ recoil: { kick, drift, recover, cone, bloom, move, hip } });
const RECOIL: Record<string, Pick<WeaponSpec, 'recoil'>> = {
  pistol: R(0.035, 0.004, 0.35, 0.004, 0.02, 2.2, 1.8),
  revolver: R(0.07, 0.006, 0.4, 0.003, 0.015, 2.5, 2),
  smg: R(0.011, 0.004, 0.09, 0.012, 0.035, 1.6, 1.5),
  tac_smg: R(0.009, -0.003, 0.1, 0.008, 0.025, 1.6, 1.6),
  shotgun: R(0.09, 0.01, 0.35, 0.006, 0.01, 1.6, 1.3),
  sawnoff: R(0.11, 0.015, 0.4, 0.01, 0.015, 1.5, 1.2),
  auto_shotgun: R(0.06, 0.012, 0.3, 0.008, 0.02, 1.6, 1.3),
  carbine: R(0.014, 0.003, 0.12, 0.004, 0.02, 2, 2),
  rifle: R(0.017, -0.005, 0.12, 0.005, 0.025, 2, 2.2),
  sniper: R(0.12, 0.01, 0.25, 0.001, 0.004, 4, 6),
  lmg: R(0.014, 0.006, 0.08, 0.01, 0.035, 2.5, 1.6),
  minigun: R(0.003, 0.0015, 0.06, 0.02, 0.04, 2, 1.2),
};

/** Pass-three reference profiles. Falloff ends at the fitted gun's range; values need live balance review. */
const COMBAT: Record<string, Pick<WeaponSpec, 'handling' | 'ballistics'>> = {
  pistol: { handling: { equip: 0.2, loadAt: 0.72 }, ballistics: { fullDamage: 25, minimum: 0.6, head: 2, limb: 0.65 } },
  rifle: { handling: { equip: 0.3, loadAt: 0.75 }, ballistics: { fullDamage: 35, minimum: 0.65, head: 1.8, limb: 0.7 } },
  shotgun: { handling: { equip: 0.34, loadAt: 0.8 }, ballistics: { fullDamage: 8, minimum: 0.25, head: 1.3, limb: 0.65 } },
};

/** Each weapon picks up its model (packs/weaponModels.ts), its space, its recoil and its part slots (gunParts.ts) by id. */
const W = (w: WeaponSpec): WeaponSpec => { const parts = gunSlots(w.id); return { ...w, model: WEAPON_MODELS[w.id], ...CARRY[w.id], ...RECOIL[w.id], ...COMBAT[w.id], ...(parts ? { parts } : {}) }; };

export const WEAPONS: WeaponSpec[] = [
  // Melee: `range` is the swing's reach and `spread` its half-arc (shared/meleeSwing.ts times and
  // sweeps it); a press is one swing, held through the wind-up a heavy one.
  W({ id: 'fists', name: 'Fists', kind: 'melee', slot: 0, damage: 18, rate: 3, range: 1.0, spread: 0.4, auto: false, clip: 0, reload: 0, vehicleMul: 0.1, price: 0, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'punch', knockback: 4.5, stagger: 0.35, stomp: 22, hold: 'fist', size: 0 }),
  W({ id: 'knife', name: 'Knife', kind: 'melee', slot: 0, damage: 34, rate: 2.6, range: 1.05, spread: 0.2, auto: false, clip: 0, reload: 0, vehicleMul: 0.1, price: 120, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'slash', knockback: 2, stagger: 0.3, hold: 'one', size: 0.25 }),
  W({ id: 'bat', name: 'Baseball Bat', kind: 'melee', slot: 0, damage: 36, rate: 1.25, range: 1.65, spread: 1.25, auto: false, clip: 0, reload: 0, vehicleMul: 0.4, price: 90, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'swing', hitSound: 'punch', knockback: 8, stagger: 0.6, hold: 'two', size: 0.85 }),
  W({ id: 'machete', name: 'Machete', kind: 'melee', slot: 0, damage: 48, rate: 1.6, range: 1.35, spread: 1.0, auto: false, clip: 0, reload: 0, vehicleMul: 0.3, price: 260, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'slash', knockback: 4, stagger: 0.5, hold: 'one', size: 0.6 }),

  W({ id: 'pistol', name: 'Pistol', kind: 'hitscan', slot: 1, damage: 22, rate: 4, range: 55, spread: 0.04, auto: false, clip: 15, reload: 1.2, vehicleMul: 0.6, price: 400, ammoPrice: 40, ammoBundle: 45, tracer: '#ffe6a0', sound: 'pistol', hold: 'one', size: 0.22, driveBy: true }),
  W({ id: 'revolver', name: 'Revolver', kind: 'hitscan', slot: 1, damage: 55, rate: 1.6, range: 65, spread: 0.025, auto: false, clip: 6, reload: 2, vehicleMul: 0.8, price: 900, ammoPrice: 60, ammoBundle: 24, tracer: '#ffd27a', sound: 'revolver', hold: 'one', size: 0.28, driveBy: true }),
  W({ id: 'smg', name: 'Compact SMG', kind: 'hitscan', slot: 2, damage: 13, rate: 13, range: 45, spread: 0.11, auto: true, clip: 32, reload: 1.5, vehicleMul: 0.5, price: 1400, ammoPrice: 80, ammoBundle: 96, tracer: '#ffe6a0', sound: 'smg', hold: 'one', size: 0.3, driveBy: true }),
  W({ id: 'tac_smg', name: 'Tactical SMG', kind: 'hitscan', slot: 2, damage: 17, rate: 11, range: 55, spread: 0.07, auto: true, clip: 30, reload: 1.6, vehicleMul: 0.55, price: 2400, ammoPrice: 100, ammoBundle: 90, tracer: '#ffe6a0', sound: 'smg', hold: 'two', size: 0.5, driveBy: true }),
  W({ id: 'shotgun', name: 'Pump Shotgun', kind: 'hitscan', slot: 3, damage: 14, pellets: 8, rate: 1.2, range: 28, spread: 0.08, auto: false, clip: 8, reload: 2.4, vehicleMul: 0.7, price: 1800, ammoPrice: 70, ammoBundle: 24, tracer: '#ffc070', sound: 'shotgun', hold: 'two', size: 0.8 }),
  W({ id: 'sawnoff', name: 'Sawn-off', kind: 'hitscan', slot: 3, damage: 15, pellets: 9, rate: 2.2, range: 18, spread: 0.34, auto: false, clip: 2, reload: 1.6, vehicleMul: 0.7, price: 1100, ammoPrice: 50, ammoBundle: 20, tracer: '#ffc070', sound: 'shotgun', hold: 'one', size: 0.45, driveBy: true }),
  W({ id: 'auto_shotgun', name: 'Combat Shotgun', kind: 'hitscan', slot: 3, damage: 13, pellets: 7, rate: 4, range: 26, spread: 0.2, auto: true, clip: 12, reload: 2.6, vehicleMul: 0.8, price: 4200, ammoPrice: 120, ammoBundle: 36, tracer: '#ffc070', sound: 'shotgun', hold: 'two', size: 0.85 }),
  W({ id: 'carbine', name: 'Service Carbine', kind: 'hitscan', slot: 4, damage: 24, rate: 8, range: 75, spread: 0.045, auto: true, clip: 30, reload: 2, vehicleMul: 0.6, price: 3200, ammoPrice: 110, ammoBundle: 90, tracer: '#fff0b0', sound: 'rifle', hold: 'two', size: 0.8, driveBy: true }),
  W({ id: 'rifle', name: 'Assault Rifle', kind: 'hitscan', slot: 4, damage: 28, rate: 9, range: 80, spread: 0.055, auto: true, clip: 30, reload: 2.1, vehicleMul: 0.65, price: 4500, ammoPrice: 130, ammoBundle: 90, tracer: '#fff0b0', sound: 'rifle', hold: 'two', size: 0.85, driveBy: true }),
  W({ id: 'sniper', name: 'Sniper Rifle', kind: 'hitscan', slot: 5, damage: 140, rate: 0.8, range: 160, spread: 0.004, auto: false, clip: 5, reload: 3, vehicleMul: 1, price: 6500, ammoPrice: 150, ammoBundle: 15, tracer: '#ffffff', sound: 'sniper', hold: 'two', size: 1.1 }),
  W({ id: 'lmg', name: 'Light Machine Gun', kind: 'hitscan', slot: 6, damage: 27, rate: 12, range: 80, spread: 0.08, auto: true, clip: 100, reload: 4, vehicleMul: 0.8, price: 9000, ammoPrice: 300, ammoBundle: 200, tracer: '#fff0b0', sound: 'rifle', hold: 'heavy', size: 1.0 }),
  W({ id: 'minigun', name: 'Minigun', kind: 'hitscan', slot: 6, damage: 22, rate: 30, range: 70, spread: 0.1, auto: true, clip: 500, reload: 5, vehicleMul: 0.9, price: 25000, ammoPrice: 600, ammoBundle: 500, tracer: '#ffdf80', sound: 'minigun', hold: 'heavy', size: 1.0 }),
  W({ id: 'flamethrower', name: 'Flamethrower', kind: 'flame', slot: 7, damage: 8, rate: 20, range: 11, spread: 0.18, auto: true, clip: 200, reload: 3, vehicleMul: 1.5, price: 12000, ammoPrice: 400, ammoBundle: 200, tracer: '#ff9020', sound: 'flame', hold: 'heavy', size: 0.9 }),
  W({ id: 'grenade', name: 'Grenades', kind: 'thrown', slot: 8, damage: 0, rate: 1, range: 36, spread: 0.02, auto: false, clip: 1, reload: 0.6, vehicleMul: 3, price: 1500, ammoPrice: 600, ammoBundle: 5, tracer: '#fff', sound: 'throw', hold: 'throw', size: 0.12, projectile: { speed: 20, fuse: 4, radius: 7, blast: 160, arc: true } }),
  W({ id: 'molotov', name: 'Molotov', kind: 'thrown', slot: 8, damage: 0, rate: 1, range: 33, spread: 0.02, auto: false, clip: 1, reload: 0.6, vehicleMul: 2, price: 900, ammoPrice: 350, ammoBundle: 5, tracer: '#fff', sound: 'throw', hold: 'throw', size: 0.2, projectile: { speed: 18, radius: 5, blast: 25, fire: true, arc: true } }),
  W({ id: 'grenade_launcher', name: 'Grenade Launcher', kind: 'projectile', slot: 9, damage: 0, rate: 1.4, range: 50, spread: 0.02, auto: false, clip: 6, reload: 3, vehicleMul: 3, price: 15000, ammoPrice: 900, ammoBundle: 6, tracer: '#fff', sound: 'launcher', hold: 'heavy', size: 0.8, projectile: { speed: 32, fuse: 3, radius: 7, blast: 150, arc: true } }),
  W({ id: 'rpg', name: 'Rocket Launcher', kind: 'projectile', slot: 9, damage: 0, rate: 0.7, range: 120, spread: 0.01, auto: false, clip: 1, reload: 2.5, vehicleMul: 3, price: 20000, ammoPrice: 1200, ammoBundle: 4, tracer: '#fff', sound: 'rocket', hold: 'heavy', shoulder: true, support: 0.15, size: 1.2, projectile: { speed: 55, radius: 8, blast: 260 } }),

  // Vehicle-mounted weapons (fired by drivers of armed vehicles).
  W({ id: 'tank_cannon', name: 'Tank Cannon', kind: 'projectile', slot: 9, damage: 0, rate: 0.6, range: 140, spread: 0.005, auto: false, clip: 0, reload: 0, vehicleMul: 3, price: 0, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'cannon', hold: 'heavy', size: 0, vehicleOnly: true, projectile: { speed: 75, radius: 9, blast: 300 } }),
  W({ id: 'heli_gun', name: 'Chain Gun', kind: 'hitscan', slot: 6, damage: 30, rate: 14, range: 90, spread: 0.06, auto: true, clip: 0, reload: 0, vehicleMul: 1, price: 0, ammoPrice: 0, ammoBundle: 0, tracer: '#ffdf80', sound: 'minigun', hold: 'heavy', size: 0, vehicleOnly: true }),
  W({ id: 'heli_rockets', name: 'Rocket Pods', kind: 'projectile', slot: 9, damage: 0, rate: 2.2, range: 130, spread: 0.03, auto: true, clip: 0, reload: 0, vehicleMul: 3, price: 0, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'rocket', hold: 'heavy', size: 0, vehicleOnly: true, projectile: { speed: 60, radius: 7, blast: 200 } }),
  // Appended so existing weapon indices keep their meaning.
  W({ id: 'mounted_mg', name: '.50 Cal', kind: 'hitscan', slot: 6, damage: 36, rate: 8, range: 95, spread: 0.05, auto: true, clip: 0, reload: 0, vehicleMul: 1.3, price: 0, ammoPrice: 0, ammoBundle: 0, tracer: '#ffdf80', sound: 'rifle', hold: 'heavy', size: 0, vehicleOnly: true }),
  // Blunt ones: a length of pipe and a crowbar (one hand, steel: heavier than they look), a club (two
  // hands), and the police nightstick (quick, not sold).
  W({ id: 'pipe', name: 'Lead Pipe', kind: 'melee', slot: 0, damage: 34, rate: 1.6, range: 1.3, spread: 1.1, auto: false, clip: 0, reload: 0, vehicleMul: 0.35, price: 60, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'swing', hitSound: 'punch', knockback: 6.5, stagger: 0.55, hold: 'one', size: 0.55,
    swing: { windUp: 0.2, active: 0.12, recovery: 0.3, arc: [1.1, -0.9], reach: 1.3, heft: 0.55, cleave: true } }),
  W({ id: 'crowbar', name: 'Crowbar', kind: 'melee', slot: 0, damage: 40, rate: 1.4, range: 1.5, spread: 1.2, auto: false, clip: 0, reload: 0, vehicleMul: 0.5, price: 80, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'swing', hitSound: 'punch', knockback: 7, stagger: 0.6, hold: 'one', size: 0.75,
    swing: { windUp: 0.24, active: 0.13, recovery: 0.34, arc: [1.2, -0.9], reach: 1.5, heft: 0.6, cleave: true } }),
  W({ id: 'club', name: 'Club', kind: 'melee', slot: 0, damage: 38, rate: 1.25, range: 1.6, spread: 1.25, auto: false, clip: 0, reload: 0, vehicleMul: 0.4, price: 110, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'swing', hitSound: 'punch', knockback: 8, stagger: 0.6, hold: 'two', size: 0.8 }),
  W({ id: 'nightstick', name: 'Nightstick', kind: 'melee', slot: 0, damage: 22, rate: 2.2, range: 1.3, spread: 1.0, auto: false, clip: 0, reload: 0, vehicleMul: 0.1, price: 0, ammoPrice: 0, ammoBundle: 0, tracer: '#fff', sound: 'swing', hitSound: 'punch', knockback: 5, stagger: 0.45, hold: 'one', size: 0.6,
    swing: { windUp: 0.14, active: 0.09, recovery: 0.22, arc: [1.0, -0.8], reach: 1.3, heft: 0.4 } }),
];
