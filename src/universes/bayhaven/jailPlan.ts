import type { InteriorPlan } from '../../shared/packs/types';

// Bayhaven County Jail (places.ts `jail`): where Jail Time sentences are served (shared/hardcore.ts).
// Meters, as interiorPlans.ts: `a` across from the left, `d` in from the front wall.
//   The front: a waiting area with benches, and the guard post's counter with the desk officer.
//   The sally port: bars right across, a gap you walk through into the corridor.
//   The cell block: five cells along the back behind locked bars, a bunk in each; prisoners
//   (players serving time, and two who are always there) stand in them.
//   The yard: across the right of the back, fenced off the corridor by bars with a gate gap,
//   benches and a table, a corrections officer keeping an eye on it.
// You leave by the street door: the jail's gate.
const CELL_W = 2.5, WALL = 0.2, BARS_D = 8.3, BACK = 14.7, LAST = 0.3 + 5 * CELL_W + 4 * WALL;

/** The five cells, left to right (their rooms, behind the bars, between the walls). */
const CELLS: [number, number, number, number][] = [0, 1, 2, 3, 4].map((k) => {
  const a0 = 0.3 + k * (CELL_W + WALL);
  return [a0, a0 + CELL_W, BARS_D + 0.12, BACK];
});
const mid = (c: [number, number, number, number]) => (c[0] + c[1]) / 2;

export const JAIL_PLAN: InteriorPlan = {
  w: 20, d: 15, floor: '#8e8b84', wall: '#c4c0b4',
  walls: [
    // Each cell's walls: the one left of the first (out to the building's side, from the sally port
    // back, so nobody steps round its bars), between them, and between the last and the yard.
    { r: [0, 0.3, 5.4, 15] },
    ...CELLS.slice(1).map((c): { r: [number, number, number, number] } => ({ r: [c[0] - WALL, c[0], BARS_D + 0.12, 15] })),
    { r: [LAST, LAST + WALL, BARS_D, 15] },
    // The yard's far side, out to the building's.
    { r: [19.7, 20, 5.4, 15] },
  ],
  props: [
    // The guard post's counter and the desk behind it, the file shelf, the waiting benches.
    { r: [6.0, 14.0, 3.3, 4.0], h: 1.1, kind: 'counter' },
    { r: [12.2, 13.8, 4.4, 5.0], h: 0.8, kind: 'desk' },
    { r: [14.6, 16.6, 4.6, 5.0], h: 1.9, kind: 'shelf' },
    { r: [0.6, 1.1, 0.9, 3.4], h: 0.5, kind: 'bench' }, { r: [18.9, 19.4, 0.9, 3.4], h: 0.5, kind: 'bench' },
    // The sally port (the gap at 9.2-10.8 is the way through).
    { r: [0.3, 9.2, 5.4, 5.52], h: 2.7, kind: 'bars' }, { r: [10.8, 19.7, 5.4, 5.52], h: 2.7, kind: 'bars' },
    // The cell fronts: locked, bars all the way across; a bunk along each cell's left wall.
    { r: [0.3, LAST, BARS_D, BARS_D + 0.12], h: 2.7, kind: 'bars' },
    ...CELLS.map((c): InteriorPlan['props'][number] => ({ r: [c[0] + 0.05, c[0] + 0.85, BACK - 2.0, BACK - 0.05], h: 0.55, kind: 'bed', color: '#6b7078' })),
    // The yard's fence onto the corridor, its gate at 16.2-17.6; its benches and table.
    { r: [LAST + WALL, 16.2, BARS_D, BARS_D + 0.12], h: 2.7, kind: 'bars' }, { r: [17.6, 19.7, BARS_D, BARS_D + 0.12], h: 2.7, kind: 'bars' },
    { r: [15.0, 17.2, 13.9, 14.4], h: 0.45, kind: 'bench' }, { r: [18.9, 19.4, 10.2, 12.6], h: 0.45, kind: 'bench' },
    { r: [15.6, 17.4, 11.0, 12.2], h: 0.75, kind: 'table', color: '#7d7f82' },
  ],
  counter: [10, 2.5],
  clerk: [10, 4.7],
  clerkArch: 'corrections',
  clerkJob: { profession: 'desk_sergeant' },
  // Everyone here is a census resident (server/game/serviceRoster.ts): named, on shifts, going home
  // after; overnight only the desk and the corridor are kept.
  guards: [
    // On the corridor, watching the cells; in the yard (shut at night).
    { at: [4, 6.8], arch: 'corrections', look: [4, 9], job: { profession: 'corrections_officer' } },
    { at: [18.4, 9.4], arch: 'corrections', look: [16, 12], job: { profession: 'corrections_officer', night: false } },
    // The warden, by the files, by day.
    { at: [15.6, 4.1], arch: 'warden', look: [10, 2], job: { profession: 'warden' } },
    // Prisoners who are always inside (the second and fourth cells): server/fate.ts keeps players
    // to the others while there's room.
    { at: [mid(CELLS[1]), 9.6], arch: 'inmate', look: [mid(CELLS[1]), 6], job: { held: true } },
    { at: [mid(CELLS[3]), 10.4], arch: 'inmate', look: [mid(CELLS[3]) - 0.6, 6], job: { held: true } },
  ],
  cells: CELLS,
};
