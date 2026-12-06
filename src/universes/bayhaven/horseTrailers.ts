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
    maxSpeed: 31, accel: 7.5, brake: 20, reverse: 9, grip: 8.5, turnRate: 2.1, turnIn: 0.2, traction: 1.35, hp: 650, seats: 4, price: 46000, colors: 'dull', roles: ['traffic', 'parked'],
    shape: boxy, model: M.pickup() },
  // The dually towing a horse trailer (engine systems/hitching.ts, like the semi): a two-horse
  // bumper-pull on the receiver ball 0.15 m behind the bumper, or a gooseneck on the ball over the
  // rear axle, its nose over the bed. The truck is the dually (its weight, pull and brakes); the
  // trailer carries its own weight with its horses (engine shared/sim/trailerBody.ts), so the rig
  // pulls away slower and stops longer. The bumper-pull sways at speed, the gooseneck hardly; either
  // can jack-knife backing up. The Hitch key, stopped, leaves the trailer standing (the `_trailer` ids below).
  { ...rig(), id: 'horse_rig', name: 'Dually & Two-Horse Trailer', price: 55000, roles: ['traffic'],
    hitch: { team: 'dually', wagon: 'horse_rig_trailer' }, trailer: { length: 5.4, width: 2.4, height: 2.3, model: M.boxTrailer(), hitch: 3.2, axle: 4.35, fold: 1.25, mass: 2300, sway: 2.5, stalls: 2 } },
  { ...rig(), id: 'goose_rig', name: 'Dually & Gooseneck Trailer', price: 62000, roles: [], maxSpeed: 27,
    hitch: { team: 'dually', wagon: 'goose_rig_trailer' }, trailer: { length: 7.2, width: 2.45, height: 2.75, model: M.boxTrailer(), hitch: 1.89, axle: 5.6, fold: 1.4, mass: 3700, sway: 1.2, stalls: 3 } },
  { ...standing(), id: 'horse_rig_trailer', name: 'Two-Horse Trailer', hitchAs: 'horse_rig', length: 5.4, width: 2.4, height: 2.3, mass: 1300, hp: 400 },
  { ...standing(), id: 'goose_rig_trailer', name: 'Gooseneck Horse Trailer', hitchAs: 'goose_rig', length: 7.2, width: 2.45, height: 2.75, mass: 2200, hp: 500 },
];

/** A rig: the dually's cab with a trailer behind (drawn from the dually's model, `bodyModelId`). */
function rig(): Omit<VehicleSpec, 'id' | 'name' | 'price' | 'roles'> {
  return { movement: 'wheels', horn: 'horn_deep', engine: 'engine_diesel', bodyModelId: 'dually', length: 6.1, width: 2.35, height: 1.95, mass: 3400,
    maxSpeed: 28, accel: 7.5, brake: 20, reverse: 6, grip: 8.5, turnRate: 1.9, turnIn: 0.2, traction: 1.35, rearAxle: 1.89, hp: 650, seats: 4, colors: 'dull', shape: boxy, model: M.pickup() };
}

/** A trailer standing on its own: nobody drives it; a dually backed up to its coupler hitches on. */
function standing(): Omit<VehicleSpec, 'id' | 'name' | 'length' | 'width' | 'height' | 'mass' | 'hp'> {
  return { movement: 'wheels', horn: 'horn', engine: 'engine_car', maxSpeed: 0, accel: 0, brake: 30, reverse: 0, grip: 9, turnRate: 0, turnIn: 0, seats: 0, price: 0,
    colors: 'dull', roles: [], model: M.standingTrailer() };
}
