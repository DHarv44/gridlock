import type { InteriorPlan } from '../../shared/packs/types';

// Bayhaven's strip clubs, one floor plan a tier (places.ts puts each in its part of town). Meters, as
// in interiorPlans.ts: `a` across from the left, `d` in from the front; rects [a0, a1, d0, d1].
// Stages and seats are walked over; poles are solid. Dancers work the poles and the stage floor between
// them, taking turns when there are more of them than a stage holds (the rest wait in the `wings`),
// customers sit facing the stage, the door staff stand by the door, the bartender works the bar.

type R = [number, number, number, number];
const pole = (a: number, d: number, color: string) => ({ r: [a - 0.1, a + 0.1, d - 0.1, d + 0.1] as R, h: 3.0, kind: 'pole' as const, color });
const seat = (a: number, d: number, color: string) => ({ r: [a - 0.25, a + 0.25, d - 0.25, d + 0.25] as R, h: 0.45, kind: 'seat' as const, color });
const couch = (r: R, color: string) => ({ r, h: 0.85, kind: 'couch' as const, color });
/** A dancer on the stage floor at `at`, facing `look`. */
const dancer = (at: [number, number], look: [number, number]) => ({ at, look, arch: 'dancer', pose: 'dance' as const });
/** A pole with its dancer: she starts half a meter in front of it (lower `d`), facing the room. */
const poleDancer = (a: number, d: number) => ({ at: [a, d - 0.5] as [number, number], look: [a, d - 4] as [number, number], arch: 'dancer', pose: 'pole' as const });
/** A customer seated on a seat, facing `look`. */
const sat = (arch: string, at: [number, number], look: [number, number]) => ({ at, look, arch, pose: 'sit' as const });

/** Peaches: the dive by the docks. One plywood stage with two poles, a few torn stools round it, a
 *  sticky bar, two tired booths, a sagging couch and a doorman. */
const dive: InteriorPlan = {
  w: 14, d: 12, floor: '#3b322b', wall: '#5e4a3c',
  walls: [],
  props: [
    { r: [1.2, 8.8, 7.6, 11.5], h: 0.3, kind: 'stage', color: '#8a5a3a' },
    pole(3.5, 9.5, '#b4b4b4'), pole(6.5, 9.5, '#b4b4b4'),
    ...[2, 3.5, 5, 6.5, 8].map((a) => seat(a, 6.85, '#7a2a2a')),
    { r: [10.6, 11.4, 2.4, 9.6], h: 1.1, kind: 'bar', color: '#3a2416' },
    { r: [13.0, 13.6, 3.0, 9.0], h: 1.9, kind: 'shelf', color: '#5a3a22' },
    { r: [0.4, 1.7, 2.4, 4.0], h: 1.0, kind: 'booth', color: '#6a2a2a' },
    { r: [0.4, 1.7, 4.6, 6.2], h: 1.0, kind: 'booth', color: '#6a2a2a' },
    couch([1.0, 3.2, 0.4, 1.3], '#5a3a2a'),
  ],
  counter: [9.9, 6.0], clerk: [12.3, 6.0], clerkArch: 'bartender',
  guards: [
    poleDancer(3.5, 9.5), poleDancer(6.5, 9.5),
    sat('punter', [2, 6.85], [3, 9.5]), sat('punter', [3.5, 6.85], [3.5, 9.5]), sat('punter', [6.5, 6.85], [6.5, 9.5]),
    { at: [8.9, 1.6], arch: 'bouncer' },
  ],
  wings: [{ at: [9.8, 10.9], look: [5, 9.5] }, { at: [11.0, 11.0], look: [5, 9.5] }],
};

/** The Velvet Room: midtown. A pink-lit main stage with three poles and a runway out into the room
 *  with a fourth at its end, seats along both, booths down the wall, a long bar. */
const mid: InteriorPlan = {
  w: 18, d: 14, floor: '#24161f', wall: '#4a1e3a',
  walls: [],
  props: [
    { r: [4, 14, 10, 13.4], h: 0.35, kind: 'stage', color: '#b0306a' },
    { r: [8, 10, 5.5, 10], h: 0.35, kind: 'stage', color: '#b0306a' },
    pole(5.5, 11.7, '#e6e8ea'), pole(9, 11.7, '#e6e8ea'), pole(12.5, 11.7, '#e6e8ea'), pole(9, 6.5, '#e6e8ea'),
    ...[[7.15, 6.25], [7.15, 7.85], [10.85, 6.25], [10.85, 7.85], [5, 9.2], [6.5, 9.2], [11.5, 9.2], [13, 9.2]]
      .map(([a, d]) => seat(a, d, '#5a1e3a')),
    { r: [15.6, 16.4, 2.4, 9.0], h: 1.1, kind: 'bar', color: '#1e1014' },
    ...[2.4, 4.6, 6.8].map((d) => ({ r: [0.4, 1.7, d, d + 1.6] as R, h: 1.0, kind: 'booth' as const, color: '#5a1e3a' })),
    { r: [3.0, 3.8, 3.0, 3.8], h: 0.75, kind: 'table', color: '#2a1a22' },
    { r: [3.0, 3.8, 6.0, 6.8], h: 0.75, kind: 'table', color: '#2a1a22' },
    couch([0.4, 1.3, 9.4, 11.6], '#6a2448'),
  ],
  counter: [15.0, 5.7], clerk: [17.0, 5.7], clerkArch: 'bartender',
  guards: [
    poleDancer(5.5, 11.7), poleDancer(9, 11.7), poleDancer(12.5, 11.7), poleDancer(9, 6.5),
    dancer([7.25, 12.4], [7.25, 8]), dancer([10.75, 12.4], [10.75, 8]),
    sat('punter', [7.15, 6.25], [9, 6.25]), sat('punter', [10.85, 7.85], [9, 7.85]),
    sat('punter', [5, 9.2], [5.5, 11.5]), sat('punter', [11.5, 9.2], [11.5, 11.5]), sat('punter', [13, 9.2], [12.5, 11.5]),
    { at: [10.8, 1.6], arch: 'bouncer' },
  ],
  // Either end of the main stage: by the couch, and past the end of the bar.
  wings: [{ at: [2.6, 12.8], look: [9, 11.7] }, { at: [15.2, 12.0], look: [9, 11.7] }, { at: [16.4, 12.8], look: [9, 11.7] }],
};

/** The Crown Club: downtown. A gold main stage with five poles, two side stages with one each, burgundy leather
 *  seats, a walled-off VIP room with its own pole and a private dancer (and its own doorman), a long back bar with the
 *  bottles behind it, two men on the door. */
const vip: InteriorPlan = {
  w: 24, d: 18, floor: '#121014', wall: '#2e2418',
  walls: [
    { r: [0.3, 4.2, 11.6, 11.9], h: 2.8 }, { r: [5.6, 6.3, 11.6, 11.9], h: 2.8 }, { r: [6.0, 6.3, 11.9, 17.7], h: 2.8 },
  ],
  props: [
    { r: [7, 17, 12.6, 16.4], h: 0.4, kind: 'stage', color: '#c9a227' },
    ...[8.25, 10.1, 12, 13.9, 15.75].map((a) => pole(a, 14.5, '#f2f2ee')),
    { r: [1.6, 4.6, 7, 10], h: 0.4, kind: 'stage', color: '#c9a227' }, pole(3.1, 8.5, '#f2f2ee'),
    { r: [19.4, 22.4, 7, 10], h: 0.4, kind: 'stage', color: '#c9a227' }, pole(20.9, 8.5, '#f2f2ee'),
    ...[8, 9.6, 11.2, 12.8, 14.4, 16].map((a) => seat(a, 11.65, '#5a1a24')),
    ...[2.4, 3.8, 20.2, 21.6].map((a) => seat(a, 5.85, '#5a1a24')),
    // The VIP room: its own little stage and pole, two booths and a seat for the one being danced for.
    { r: [3.2, 5.4, 14.6, 17.2], h: 0.4, kind: 'stage', color: '#c9a227' }, pole(4.3, 16.1, '#f2f2ee'),
    { r: [0.5, 1.8, 12.4, 14.2], h: 1.0, kind: 'booth', color: '#5a1a24' },
    { r: [0.5, 1.8, 15.6, 17.4], h: 1.0, kind: 'booth', color: '#5a1a24' },
    seat(2.25, 13.3, '#5a1a24'),
    { r: [18.6, 23.4, 12.2, 13.0], h: 1.1, kind: 'bar', color: '#2a1810' },
    { r: [18.6, 23.4, 17.0, 17.6], h: 1.9, kind: 'shelf', color: '#3a2a1a' },
    { r: [1.0, 3.6, 0.6, 1.8], h: 1.0, kind: 'booth', color: '#5a1a24' },
    { r: [20.4, 23.0, 0.6, 1.8], h: 1.0, kind: 'booth', color: '#5a1a24' },
    couch([0.3, 1.1, 2.6, 5.0], '#4a1620'), couch([22.9, 23.7, 2.6, 5.0], '#4a1620'),
  ],
  counter: [21.0, 11.4], clerk: [21.0, 14.4], clerkArch: 'bartender',
  guards: [
    ...[8.25, 10.1, 12, 13.9, 15.75].map((a) => poleDancer(a, 14.5)),
    dancer([9.2, 15.6], [9.2, 11]), dancer([14.8, 15.6], [14.8, 11]),
    poleDancer(3.1, 8.5), poleDancer(20.9, 8.5), poleDancer(4.3, 16.1),
    dancer([3.5, 13.3], [2.25, 13.3]),
    sat('high_roller', [8, 11.65], [9, 14]), sat('high_roller', [11.2, 11.65], [11.5, 14]), sat('high_roller', [12.8, 11.65], [12.5, 14]),
    sat('high_roller', [16, 11.65], [15, 14]), sat('high_roller', [2.4, 5.85], [3.1, 8.5]), sat('high_roller', [21.6, 5.85], [20.9, 8.5]),
    sat('high_roller', [2.25, 13.3], [3.5, 13.3]),
    { at: [10.4, 1.6], arch: 'bouncer' }, { at: [13.6, 1.6], arch: 'bouncer' }, { at: [4.9, 10.9], arch: 'bouncer' },
  ],
  // Between the main stage and the back bar.
  wings: [13.6, 14.6, 15.6, 16.6].map((d) => ({ at: [17.8, d] as [number, number], look: [12, 14.5] as [number, number] })),
};

/** By plan name (places.ts names them for each club). */
export const STRIP_CLUBS: Record<string, InteriorPlan> = { stripclub_dive: dive, stripclub: mid, stripclub_vip: vip };
