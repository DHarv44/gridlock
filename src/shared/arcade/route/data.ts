// The delivery-run cabinet's numbers, from the user's Paper Route (the paper-route repo, games/route:
// street.json, days.json, scoring.json, obstacles.json). Metres and seconds; x across the street
// (the near side's houses at -14.5, its kerb at -1.5, the far kerb at 8.4), s along it.

export const SCORE = {
  mailbox: 250, doorstep: 100, window: 75, bundle: 20, target: 150, ramp: 100,
  bonusFinish: 500, perfectDay: 1000, perSubscriber: 50,
};

export const STREET = {
  lots: 20, lotLength: 14, startRun: 26, intersectionAfter: 10, intersectionLength: 16,
  bonusGap: 18, bonusLength: 120, finishRun: 20,
  /** The near side, across: house fronts, the porch's edge, the mailboxes, the kerb, the lane line, the far kerb. */
  front: -11, porch: -9.6, mailbox: -4, curb: -1.5, laneLine: 3.5, farCurb: 8.4,
  rideMin: -10.3, rideMax: 7.9,
  zones: { lawn: [-9.6, -4.8], sidewalk: [-3.3, -1.9], kerb: [-2, -1.9], nearLane: [0.6, 1.6], farLane: [5.4, 6.4] } as Record<string, [number, number]>,
  /** A house's half-width along the street (cottage, townhouse, bungalow, ranch). */
  houses: [4.5, 3.8, 5.0, 5.8],
  subscriberLook: { walls: ['#f4e3b5', '#f6f1e4', '#bfd9e6', '#f2c9b0', '#cfe3c0', '#f7d98a', '#e8d0e0'], roofs: ['#5a3b36', '#3f4a55', '#6b4a2f', '#474747'], accents: ['#2f5d7c', '#8a2f2a', '#2f6b4a', '#3c3c6e', '#b5651d'] },
  plainLook: { walls: ['#7d7f84', '#6f7469', '#857b74', '#6a6f7a'], roofs: ['#38383b', '#33363a', '#3d3835'], accents: ['#4a4c50', '#45483f', '#504843'] },
  carColours: ['#c8342c', '#2f5fa8', '#e9e6dc', '#2b2d31', '#e0a92b', '#3f7d5a', '#8a8f96'],
  furColours: ['#9a6b3c', '#2b2622', '#d9c9a8', '#6e4a2c'],
  shirtColours: ['#e0563a', '#39a06a', '#e3b23c', '#7d4fb0', '#e9e6dc'],
};

export const BIKE = { cruise: 6.5, fast: 10.5, slow: 3, accel: 7, steer: 5.2, steerResponse: 9, radius: 0.45, crashTime: 1.7, graceTime: 2 };
/** A paper's speed across the street, how far it carries the bike's speed along it, the gap between throws. */
export const THROW = { side: 9, carry: 1, cooldown: 0.28 };
export const PAPERS = { start: 10, bundle: 10, max: 20 };
export const LIVES = 3;

export const START_SUBSCRIBERS = 10;
export const DAYS: { name: string; spawn: Record<string, number> }[] = [
  { name: 'MONDAY', spawn: { bin: 3, hydrant: 2, car_oncoming: 1, car_cross: 1 } },
  { name: 'TUESDAY', spawn: { bin: 4, hydrant: 2, cone: 2, jogger: 1, car_oncoming: 2, car_cross: 1 } },
  { name: 'WEDNESDAY', spawn: { bin: 4, hydrant: 2, cone: 2, jogger: 1, dog: 1, car_oncoming: 2, car_overtake: 1, car_cross: 1 } },
  { name: 'THURSDAY', spawn: { bin: 5, hydrant: 3, cone: 3, jogger: 2, dog: 1, mower: 1, car_oncoming: 3, car_overtake: 1, car_cross: 2 } },
  { name: 'FRIDAY', spawn: { bin: 5, hydrant: 3, cone: 3, jogger: 2, dog: 2, mower: 1, tire: 1, car_oncoming: 3, car_overtake: 2, car_cross: 2 } },
  { name: 'SATURDAY', spawn: { bin: 6, hydrant: 3, cone: 4, jogger: 3, dog: 2, mower: 2, tire: 2, car_oncoming: 4, car_overtake: 2, car_cross: 2 } },
  { name: 'SUNDAY', spawn: { bin: 6, hydrant: 3, cone: 5, jogger: 3, dog: 3, mower: 2, tire: 3, car_oncoming: 5, car_overtake: 3, car_cross: 3 } },
];
export const BUNDLES_AT_LOTS = [3, 8, 13, 17];
export const BONUS = { targets: 9, ramps: 4, cones: 10 };

export type Behaviour = 'still' | 'patrol' | 'chase' | 'walk' | 'roll' | 'drive' | 'cross';
export interface Obstacle {
  zone: string; behaviour: Behaviour; radius?: number; box?: [number, number]; speed?: number;
  /** Wakes when the bike's this near (m); a chaser gives up after `giveUp` s; a paper stuns it `stun` s. */
  wake?: number; notice?: number; giveUp?: number; stun?: number; points: number;
  direction?: number; startBehind?: number;
}
export const OBSTACLES: Record<string, Obstacle> = {
  bin: { zone: 'sidewalk', behaviour: 'still', radius: 0.4, points: 0 },
  hydrant: { zone: 'kerb', behaviour: 'still', radius: 0.25, points: 0 },
  cone: { zone: 'nearLane', behaviour: 'still', radius: 0.25, points: 0 },
  mower: { zone: 'lawn', behaviour: 'patrol', radius: 0.5, speed: 2.2, stun: 3, points: 60 },
  dog: { zone: 'lawn', behaviour: 'chase', radius: 0.45, speed: 7.6, notice: 13, giveUp: 4.5, stun: 2.5, points: 80 },
  jogger: { zone: 'sidewalk', behaviour: 'walk', radius: 0.4, speed: 3, wake: 60, stun: 2, points: 40 },
  tire: { zone: 'lawn', behaviour: 'roll', radius: 0.4, speed: 4.5, notice: 17, points: 60 },
  car_oncoming: { zone: 'nearLane', behaviour: 'drive', direction: -1, speed: 8.5, wake: 75, box: [1, 2.4], points: 30 },
  car_overtake: { zone: 'farLane', behaviour: 'drive', direction: 1, speed: 13, startBehind: 38, box: [1, 2.4], points: 30 },
  car_cross: { zone: 'intersection', behaviour: 'cross', speed: 9, wake: 42, box: [2.4, 1], points: 30 },
};

/** The far side of the street is the near side mirrored about the lane line. */
export const mirror = (x: number) => 2 * STREET.laneLine - x;
