// Dallas, 1926–34: the cars of the day. Upright cabs on separate fenders and running boards, long
// hoods, a spare on the back, black more often than not. Slower and looser than Bayhaven's: narrow
// tyres (less grip), and only the V8 can outrun the law. Names are the era's kinds, not makes.
// Box models (no Blender file yet): coordinates as packs/types Part, x along the length (+front),
// y across (+right), z up, all fractions.
import type { Paint, Part, VehicleSpec } from '../../shared/packs/types';
import { b, p, pair } from '../bayhaven/modelParts';

type Base = Omit<VehicleSpec, 'id' | 'name' | 'model' | 'colors' | 'roles' | 'price'>;

/** A 1930 car: 4.2 m, 65 mph flat out, light, skinny tyres. */
const car: Base = { movement: 'wheels', horn: 'horn_small', engine: 'engine_car', length: 4.2, width: 1.75, height: 1.75, mass: 1100,
  maxSpeed: 28, accel: 6.5, brake: 16, reverse: 6, grip: 6, turnRate: 2.2, turnIn: 0.18, hp: 300, seats: 4,
  shape: { nose: 0.06, tail: 0.1, tumble: 0.05 } };
const truck: Base = { ...car, horn: 'horn_deep', engine: 'engine_suv', length: 5.4, width: 1.9, height: 2.1, mass: 1900, maxSpeed: 22, accel: 4.2,
  brake: 12, grip: 6.5, turnRate: 1.8, hp: 380, seats: 2 };

/** Fenders, running boards, a long hood and an upright grille: the chassis every model shares. */
const chassis = (hood: Paint = 'body'): Part[] => [
  ...pair(0.2, 0.47, 0.34, 0.5, 0.12, 0.33, 'body'),      // front fenders
  ...pair(-0.47, -0.2, 0.34, 0.5, 0.12, 0.35, 'body'),    // rear fenders
  ...pair(-0.2, 0.2, 0.36, 0.5, 0.1, 0.14, 'dark'),       // running boards
  b(0.12, 0.46, -0.3, 0.3, 0.26, 0.56, hood),             // hood
  b(0.455, 0.49, -0.22, 0.22, 0.2, 0.58, 'chrome'),       // grille shell
  b(0.46, 0.495, -0.17, 0.17, 0.24, 0.54, 'dark'),        // grille
  ...pair(0.44, 0.5, 0.26, 0.38, 0.44, 0.56, 'headlight').map((q) => ({ ...q, tag: 'headlight' as const })),
  b(0.49, 0.53, -0.47, 0.47, 0.12, 0.17, 'chrome'),       // bumpers
  b(-0.53, -0.49, -0.47, 0.47, 0.12, 0.17, 'chrome'),
  ...pair(-0.5, -0.47, 0.36, 0.44, 0.34, 0.4, 'taillight').map((q) => ({ ...q, tag: 'taillight' as const })),
];

/** A closed body behind the hood: `x0` its back, `x1` the windshield, roof black fabric. */
const cabin = (x0: number, x1: number, roof: Paint = 'black'): Part[] => [
  b(x0, x1, -0.36, 0.36, 0.2, 0.6, 'body'),
  p([[x0 + 0.02, 0.6], [x1, 0.6], [x1 - 0.03, 0.97], [x0 + 0.05, 0.98], [x0, 0.92]], -0.345, 0.345, 'body'),
  b(x0 + 0.04, x1 - 0.04, -0.355, 0.355, 0.66, 0.88, 'glass'),
  b(x1 - 0.045, x1 - 0.005, -0.3, 0.3, 0.64, 0.92, 'glass'),
  b(x0 + 0.06, x1 - 0.05, -0.31, 0.31, 0.97, 1, roof),
];

const spare = (x = -0.5): Part[] => [b(x - 0.035, x + 0.01, -0.17, 0.17, 0.28, 0.66, 'tire')];

export const sedan = (): Part[] => [...chassis(), ...cabin(-0.44, 0.13), ...spare()];
export const v8 = (): Part[] => [...chassis(), ...cabin(-0.42, 0.1), ...spare(), b(0.2, 0.44, -0.31, 0.31, 0.555, 0.565, 'chrome')];
export const coupe = (): Part[] => [...chassis(), ...cabin(-0.18, 0.12), b(-0.47, -0.18, -0.36, 0.36, 0.2, 0.58, 'body'), ...spare()];
export const roadster = (): Part[] => [
  ...chassis(), b(-0.46, 0.12, -0.36, 0.36, 0.2, 0.56, 'body'),
  b(-0.3, 0.06, -0.3, 0.3, 0.3, 0.5, 'dark'),               // open seats
  b(0.08, 0.12, -0.3, 0.3, 0.56, 0.78, 'glass'),            // windscreen
  b(-0.46, -0.32, -0.34, 0.34, 0.56, 0.66, 'black'),        // folded top
  ...spare(),
];
/** A flatbed: cab up front, a slatted bed behind. */
export const flatbed = (): Part[] => [
  ...chassis(), ...cabin(-0.06, 0.12),
  b(-0.5, -0.08, -0.48, 0.48, 0.26, 0.32, 'trim'),
  ...pair(-0.5, -0.08, 0.45, 0.48, 0.32, 0.62, 'trim'),
  b(-0.5, -0.47, -0.48, 0.48, 0.32, 0.62, 'trim'),
];
export const police = (): Part[] => [...sedan(), b(-0.02, 0.06, -0.06, 0.06, 1, 1.07, 'red')];
export const ambulance = (): Part[] => [...chassis(), b(-0.5, 0.12, -0.4, 0.4, 0.2, 1, 'white'), b(0.08, 0.12, -0.3, 0.3, 0.64, 0.9, 'glass'),
  b(-0.2, 0.0, -0.405, 0.405, 0.62, 0.78, 'red')];
export const firetruck = (): Part[] => [...chassis(), ...cabin(0.0, 0.14),
  b(-0.5, -0.02, -0.46, 0.46, 0.24, 0.5, 'body'), b(-0.5, 0.1, -0.12, 0.12, 0.62, 0.68, 'chrome'), ...pair(-0.48, -0.06, 0.4, 0.46, 0.5, 0.62, 'chrome')];
const motorcycle = (): Part[] => [b(-0.45, 0.45, -0.12, 0.12, 0.25, 0.45, 'body'), b(-0.1, 0.25, -0.18, 0.18, 0.4, 0.55, 'dark'),
  b(0.35, 0.45, -0.3, 0.3, 0.7, 0.75, 'chrome'), b(0.44, 0.5, -0.07, 0.07, 0.5, 0.62, 'headlight', 'headlight')];

export const VEHICLES: VehicleSpec[] = [
  { ...car, id: 'sedan', name: "'29 Tudor Sedan", price: 600, colors: 'civil', roles: ['traffic', 'parked'], model: sedan() },
  { ...car, engine: 'engine_muscle', horn: 'horn', id: 'v8', name: "'32 V8 Sedan", maxSpeed: 36, accel: 9.5, mass: 1150, price: 650, colors: 'civil', roles: ['traffic', 'parked'], model: v8() },
  { ...car, id: 'coupe', name: "'31 Coupe", length: 4.0, seats: 2, price: 550, colors: 'civil', roles: ['traffic', 'parked'], model: coupe() },
  { ...car, id: 'roadster', name: "'30 Roadster", length: 3.9, height: 1.5, seats: 2, maxSpeed: 30, accel: 7, price: 500, colors: 'bright', roles: ['traffic', 'parked'], model: roadster() },
  { ...truck, id: 'flatbed', name: 'Flatbed Truck', price: 700, colors: 'dull', roles: ['traffic', 'parked'], model: flatbed() },
  { ...car, horn: 'horn', id: 'police', name: 'Police Sedan', siren: true, maxSpeed: 30, accel: 7.5, price: 0, colors: [2], roles: ['police'], model: police() },
  { ...car, movement: 'bike', engine: 'engine_bike', horn: 'horn_small', id: 'police_bike', name: 'Police Motorcycle', length: 2.2, width: 0.8, height: 1.2, mass: 300,
    maxSpeed: 31, accel: 9, grip: 5.5, turnRate: 2.8, hp: 150, seats: 1, siren: true, price: 0, colors: [2], roles: ['police'], model: motorcycle(), shape: undefined },
  { ...truck, id: 'ambulance', name: 'Ambulance', horn: 'horn', siren: true, maxSpeed: 26, accel: 5.5, seats: 4, price: 0, colors: [4], roles: ['ambulance'], model: ambulance() },
  { ...truck, id: 'firetruck', name: 'Fire Engine', horn: 'horn_deep', siren: true, length: 6.4, price: 0, colors: [5], roles: ['fire'], model: firetruck() },
];

/** Paint by colour id: the era's dark lacquers first, then the few bright ones, then work colours. */
export const PALETTE = ['#1a1a1a', '#2a3d2c', '#141414', '#3a2422', '#e4e0d4', '#8e1c18', '#24324a', '#5a4a36', '#6a6a62', '#7a2e2a',
  '#c9b27a', '#2f5a6a', '#4e5a3a', '#8a7a5a'];
export const PALETTE_NAMES = ['Black', 'Brewster green', 'Police black', 'Maroon', 'White', 'Fire red', 'Niagara blue', 'Brown', 'Grey',
  'Coach red', 'Straw', 'Teal', 'Olive drab', 'Khaki'];
export const CIVIL = [0, 0, 0, 1, 3, 6, 7, 8];
export const BRIGHT = [9, 10, 11, 6, 1];
export const DULL = [7, 8, 12, 13, 0];
