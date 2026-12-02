// Burnouts cook the tyres. Hold one long enough and the rear tyres blow with a bang and burn for a
// while, which eats into the car (a car already badly hurt goes up). The tyre smoke thickening the
// longer it lasts is the client's (render/skids.ts), counted from the same VF.burnout flag. With the
// tyres gone the car runs on its rims (VF.rims: sim/physics.ts rimmed(), sparks in render/worldView.ts).
import { FX } from '../../../shared/protocol';
import { burningOut, TYRES_BLOW_S } from '../../../shared/sim/physics';
import { materialOf } from '../../../shared/materials';
import type { Vehicle } from '../entities';
import type { World } from '../world';

/** How long the blown tyres burn, and the share of the car's health they take each second. */
const TYRE_FIRE_S = 8, FIRE_HP = 0.03;

/** The share of its health that counts for the car's steering (sim/physics.ts Wear.bent): what the
 *  tyre fire took doesn't bend anything, so it doesn't make the car pull to one side. */
export const steeringHealth = (v: Vehicle): number => Math.min(1, (v.hp + (v.burnHp ?? 0)) / v.spec.hp);

/** Fixed up (a respray, the fix cheat): new rear tyres, the fire out. */
export function newTyres(v: Vehicle): void {
  v.burnT = 0; v.tyreFire = 0; v.burnHp = 0; v.rims = false;
}

export function updateBurnouts(w: World, dt: number): void {
  for (const v of w.vehicles.values()) {
    if (v.wrecked) { v.burnT = 0; v.tyreFire = 0; v.burnHp = 0; v.rims = false; continue; }
    if (v.burnHp && v.hp >= v.spec.hp) v.burnHp = 0;
    if (v.tyreFire) {
      v.tyreFire = Math.max(0, v.tyreFire - dt);
      v.hp -= v.spec.hp * FIRE_HP * dt;
      v.burnHp = (v.burnHp ?? 0) + v.spec.hp * FIRE_HP * dt;
      if (v.hp <= 0 && v.burning < 0) { v.hp = 0; v.burning = 0; }
    }
    const b = v.body;
    const fwd = Math.abs(b.vx * Math.cos(b.angle) + b.vy * Math.sin(b.angle));
    const cooking = !!v.seats[0] && !v.rims && burningOut(v.spec, v.ctl, fwd);
    v.burnT = cooking ? (v.burnT ?? 0) + dt : Math.max(0, (v.burnT ?? 0) - dt * 2);
    if (v.burnT < TYRES_BLOW_S || !materialOf(v.spec).explodes) continue;
    // Bang: both rear tyres go, and catch; it's on its rims from here.
    v.burnT = 0;
    v.tyreFire = TYRE_FIRE_S;
    v.rims = true;
    const r = v.spec.length * 0.33;
    w.emit(FX.Boom, Math.round((b.x - Math.cos(b.angle) * r) * 10) / 10, Math.round((b.y - Math.sin(b.angle) * r) * 10) / 10, 1);
  }
}
