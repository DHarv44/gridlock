// The harbour's working boats (PLAN.md section O): trawlers and lobster boats that lie at a fishing
// harbour's berths (role 'fishing', world/moorings.ts). Slow, heavy and steady; not for sale. Drawn
// from Blender (art/workboat.py); the parts here stand in if the models don't load. They follow every
// other vehicle in the list, so no saved index moves (vehicles.ts).
import type { VehicleSpec } from '../../shared/packs/types';
import { b, p } from './modelParts';

const work = { movement: 'boat', engine: 'engine_diesel', horn: 'horn_air', brake: 3, reverse: 2.5, grip: 1.5, seats: 4, roles: ['fishing'], price: 0, colors: 'dull',
  shape: { nose: 0.7, tail: 0.1, tumble: 0.1, round: 0.3 } } as const;

export const WORKBOATS: VehicleSpec[] = [
  // A stern trawler: high bow, wheelhouse forward, the gantry and net drum over the open stern.
  { ...work, roles: [...work.roles], id: 'trawler', name: 'Herring Quay Trawler', length: 14, width: 4.6, height: 5.2, mass: 60000, maxSpeed: 11, accel: 1.6, turnRate: 0.6, hp: 2200,
    model: [
      p([[-0.5, 0.0], [0.3, 0.0], [0.5, 0.5], [0.5, 0.56], [-0.5, 0.5]], -0.5, 0.5, 'body'),
      b(-0.5, 0.48, -0.48, 0.48, 0.5, 0.53, '#4a4c4e'),          // deck
      b(0.04, 0.3, -0.34, 0.34, 0.53, 0.86, 'white'),           // wheelhouse
      b(0.25, 0.31, -0.3, 0.3, 0.72, 0.82, 'glass'),
      b(-0.48, -0.42, -0.45, 0.45, 0.53, 0.98, '#c9a227'),      // gantry
    ] },
  // A lobster boat: long flat cabin forward, a low open working deck aft stacked with pots.
  { ...work, roles: [...work.roles], id: 'lobster_boat', name: 'Lobster Boat', length: 10, width: 3.4, height: 3.4, mass: 14000, maxSpeed: 14, accel: 2.4, turnRate: 0.85, hp: 1200,
    model: [
      p([[-0.5, 0.0], [0.28, 0.0], [0.5, 0.48], [0.5, 0.54], [-0.5, 0.46]], -0.5, 0.5, 'body'),
      b(-0.5, 0.46, -0.47, 0.47, 0.46, 0.5, '#5a5c58'),          // deck
      b(-0.02, 0.32, -0.38, 0.38, 0.5, 0.86, 'white'),          // cabin
      b(0.28, 0.33, -0.34, 0.34, 0.7, 0.82, 'glass'),
      b(-0.44, -0.2, -0.3, 0.3, 0.5, 0.62, '#7a5236'),          // pots
    ] },
];
