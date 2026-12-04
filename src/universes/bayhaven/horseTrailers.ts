// Horse country's trucks (PLAN.md section O): the dually, the ranches' truck. They follow every
// other vehicle in the list (vehicles.ts), so no saved garage's index moves; add new ones at the end.
// Drawn from Blender (art/car.py + art/dually.py); the parts here stand in if the models don't load.
import type { VehicleSpec } from '../../shared/packs/types';
import * as M from './vehicleModels';

const boxy = { nose: 0.1, tail: 0.05, tumble: 0.12 };

export const HORSE_TRUCKS: VehicleSpec[] = [
  // A heavy-duty crew-cab pickup on dual rear wheels, with a receiver hitch under the back bumper
  // and a gooseneck ball in the bed over the rear axle.
  { movement: 'wheels', horn: 'horn_deep', engine: 'engine_diesel', id: 'dually', name: 'Haymaker 3500 Dually', length: 6.1, width: 2.35, height: 1.95, mass: 3400,
    maxSpeed: 31, accel: 7.5, brake: 20, reverse: 9, grip: 8.5, turnRate: 2.1, turnIn: 0.2, hp: 650, seats: 4, price: 46000, colors: 'dull', roles: ['traffic', 'parked'],
    shape: boxy, model: M.pickup() },
];
