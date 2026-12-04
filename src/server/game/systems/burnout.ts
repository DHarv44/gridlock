// Burnouts cook the tires. Hold one long enough and the rear tires blow with a bang and burn for a
// while, which eats into the car (a car already badly hurt goes up). The tire smoke thickening the
// longer it lasts is the client's (render/skids.ts), counted from the same VF.burnout flag. With the
// tires gone the car runs on its rims (VF.rims: sim/wear.ts, sparks in render/worldView.ts) until a
// mechanic puts new ones on.
import { FX } from '../../../shared/protocol';
import { burningOut, TYRES_BLOW_S } from '../../../shared/sim/physics';
import { onRims } from '../../../shared/sim/parts';
import { materialOf } from '../../../shared/materials';
import type { World } from '../world';

/** How long the blown tires burn, and the share of the car's health they take each second. */
const TYRE_FIRE_S = 8, FIRE_HP = 0.03;

export function updateBurnouts(w: World, dt: number): void {
  for (const v of w.vehicles.values()) {
    if (v.wrecked) { v.burnT = 0; v.tyreFire = 0; continue; }
    if (v.tyreFire) {
      v.tyreFire = Math.max(0, v.tyreFire - dt);
      v.hp -= v.spec.hp * FIRE_HP * dt;
      if (v.hp <= 0 && v.burning < 0) { v.hp = 0; v.burning = 0; }
    }
    const b = v.body;
    const fwd = Math.abs(b.vx * Math.cos(b.angle) + b.vy * Math.sin(b.angle));
    const cooking = !!v.seats[0] && !onRims(v.parts) && burningOut(v.spec, v.ctl, fwd);
    v.burnT = cooking ? (v.burnT ?? 0) + dt : Math.max(0, (v.burnT ?? 0) - dt * 2);
    if (v.burnT < TYRES_BLOW_S || !materialOf(v.spec).explodes) continue;
    // Bang: both rear tires go, and catch; it's on its rims from here.
    v.burnT = 0;
    v.tyreFire = TYRE_FIRE_S;
    v.parts.tyres[2] = 0; v.parts.tyres[3] = 0;
    const r = v.spec.length * 0.33;
    w.emit(FX.Boom, Math.round((b.x - Math.cos(b.angle) * r) * 10) / 10, Math.round((b.y - Math.sin(b.angle) * r) * 10) / 10, 1);
  }
}
