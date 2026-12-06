// Snowmobiles: a two-up trail sled on skis and a track (model art/sled.py). They follow every other
// vehicle in the list, so no saved garage index moves (vehicles.ts). Its handling, spawns and price
// are feature/snowmobiles' to tune; the sizes and the saddles match the model.
import type { VehicleSpec } from '../../shared/packs/types';
import * as M from './vehicleModels';

export const SNOWMOBILES: VehicleSpec[] = [
  { id: 'snowmobile', name: 'Northfang Trail 600', movement: 'wheels', horn: 'horn_small', engine: 'engine_bike', dash: 'moto',
    length: 3.1, width: 1.2, height: 1.35, mass: 260, maxSpeed: 30, accel: 11, brake: 12, reverse: 4, grip: 6, turnRate: 2.6, turnIn: 0.15,
    traction: 3, hp: 160, seats: 2, openTop: true, price: 12000, colors: 'bright', roles: [], model: M.bike(),
    // The rider on the long saddle, the passenger a step higher behind; feet on the running boards.
    saddles: [{ x: -0.25, z: 0.86, lean: 0.35 }, { x: -0.8, z: 0.96, lean: 0.1 }],
    eye: { x: -0.05, y: 0, z: 1.55 } },
];
