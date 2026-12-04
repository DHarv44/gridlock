// Bayhaven's horses: the ranches' stock (places.ts `ranch`), grazing their paddocks until someone
// rides one off. On the engine's mounts (sim/mount.ts gaits, systems/mounts.ts wind and the
// whistle): `legs`, `flesh`; they graze when nobody's on them (systems/graze.ts) and come to the
// whistle of whoever last rode them. Bought at a ranch they're yours for good, and an owned horse
// wears its saddle and bridle (the Blender model's `tack` part, shown on owned horses only); one
// taken out of a paddock is ridden bareback. Coats are palette colours (palette.ts, after the
// paints). Drawn from Blender models (art/ranch_horse.py → client/models/animals.glb); the box
// model here, in fractions of the horse's size, stands in until it loads.
import type { Paint, Part, VehicleSpec } from '../../shared/packs/types';
import { COATS } from './palette';

const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: Paint, tag?: Part['tag']): Part =>
  ({ x: [x0, x1], y: [y0, y1], z: [z0, z1], paint, ...(tag ? { tag } : {}) });
const leg = (x0: number, x1: number, y0: number, y1: number, front: boolean): Part =>
  b(x0, x1, y0, y1, 0, 0.48, 'body', `leg_${front ? 'f' : 'r'}${y0 < 0 ? 'l' : 'r'}` as Part['tag']);

/** A horse seen from above and the side: barrel, neck, head, tail, four legs. */
const horse = (): Part[] => [
  b(-0.3, 0.24, -0.5, 0.5, 0.46, 0.78, 'body'), b(0.18, 0.36, -0.3, 0.3, 0.62, 0.96, 'body'),
  b(0.33, 0.5, -0.24, 0.24, 0.76, 0.96, 'body'), b(0.44, 0.5, -0.16, 0.16, 0.76, 0.86, 'dark'),
  b(0.2, 0.3, -0.1, 0.1, 0.92, 1.0, 'black'), b(-0.44, -0.29, -0.12, 0.12, 0.38, 0.72, 'black'),
  ...[0.13, -0.25].flatMap((x) => [-1, 1].map((s) => leg(x, x + 0.08, s > 0 ? 0.22 : -0.44, s > 0 ? 0.44 : -0.22, x > 0))),
];

type Gaits = NonNullable<VehicleSpec['gaits']>;
/** Walk, trot, canter, gallop (m/s); pick-up and let-go (m/s²); turn rate standing and at a gallop
 *  (rad/s); backing up (m/s). Real gaits, the gallop a little quicker than life so a chase is one. */
const G = (walk: number, trot: number, canter: number, gallop: number, accel: number, slow: number, turnSlow: number, turnFast: number, back: number): { gaits: Gaits; maxSpeed: number } =>
  ({ gaits: { walk, trot, canter, gallop, accel, slow, turnSlow, turnFast, back }, maxSpeed: gallop });

/** A saddle horse: a canter on the throttle, a gallop on Sprint while its wind lasts. */
const mount = { movement: 'legs' as const, material: 'flesh' as const, openTop: true, mass: 500, grazes: true, comesWhenCalled: true,
  stamina: { gallop: 45, recover: 1.0 }, temper: { nerve: 0.55, buck: 0.3, lame: 0.4 }, ...G(1.7, 3.8, 6.5, 14, 4.5, 5, 3.0, 1.5, 1.2),
  accel: 4.5, brake: 14, reverse: 1.2, grip: 10, turnRate: 3.0, seats: 2, roles: [] as string[], model: horse() };
/** Size (m: nose to tail, across, to the ears), the saddle and the seat behind it placed to match. */
const size = (length: number, width: number, height: number) => ({
  length, width, height,
  saddles: [{ x: -0.02 * length, z: 0.753 * height, lean: 0.05 }, { x: -0.248 * length, z: 0.73 * height, lean: 0 }],
});
const { bay, chestnut, black, grey, white, palomino, buckskin, roan } = COATS;

// Quarter horse: the ranch's all-rounder, quick off the mark and round a corner. Paint: a stock
// horse in patches of white. Thoroughbred: the racehorse, fastest flat out, the shortest wind, hot.
// Arabian: light and quick, the longest wind. Clydesdale: the big draft, slow and unflappable.
// Mustang: a gather horse off the range, hardy and cheap, with some buck left in it.
export const HORSES: VehicleSpec[] = [
  { ...mount, id: 'quarter_horse', name: 'Quarter Horse', ...size(2.45, 0.8, 1.64), mass: 530, temper: { nerve: 0.65, buck: 0.25, lame: 0.4 },
    ...G(1.7, 3.8, 6.5, 15, 6.5, 6, 3.4, 1.8, 1.4), hp: 220, price: 8500, stamina: { gallop: 32, recover: 1.2 }, colors: [bay, chestnut, black, palomino, buckskin, roan] },
  { ...mount, id: 'paint_horse', name: 'Paint Horse', ...size(2.45, 0.8, 1.62), mass: 520, temper: { nerve: 0.62, buck: 0.28, lame: 0.4 },
    ...G(1.7, 3.8, 6.5, 14.5, 6, 6, 3.3, 1.7, 1.4), hp: 210, price: 9500, stamina: { gallop: 36, recover: 1.1 }, colors: [bay, chestnut, black] },
  { ...mount, id: 'thoroughbred', name: 'Thoroughbred', ...size(2.65, 0.72, 1.76), mass: 520, temper: { nerve: 0.3, buck: 0.55, lame: 0.45 },
    ...G(1.8, 4.2, 7.2, 17, 5, 5, 2.7, 1.2, 1.1), hp: 160, price: 22000, stamina: { gallop: 38, recover: 1.0 }, colors: [bay, chestnut, black, grey] },
  { ...mount, id: 'arabian', name: 'Arabian', ...size(2.35, 0.68, 1.58), mass: 420, temper: { nerve: 0.35, buck: 0.45, lame: 0.45 },
    ...G(1.9, 4.2, 7, 16, 5.5, 5, 3.1, 1.5, 1.2), hp: 150, price: 16000, stamina: { gallop: 70, recover: 1.2 }, colors: [grey, white, chestnut, bay] },
  { ...mount, id: 'clydesdale', name: 'Clydesdale', ...size(2.85, 0.92, 1.9), mass: 850, temper: { nerve: 0.88, buck: 0.08, lame: 0.3 },
    ...G(1.5, 3.2, 5, 10, 2.8, 4, 2.3, 1.0, 1.0), hp: 400, price: 12000, stamina: { gallop: 25, recover: 0.8 }, colors: [bay, black, roan] },
  { ...mount, id: 'mustang', name: 'Mustang', ...size(2.4, 0.74, 1.62), temper: { nerve: 0.55, buck: 0.4, lame: 0.4 },
    ...G(1.8, 4, 6.8, 14.5, 4.8, 5, 3.2, 1.6, 1.2), hp: 180, price: 3500, stamina: { gallop: 60, recover: 1.1 }, colors: [bay, buckskin, grey, roan, chestnut] },
];
