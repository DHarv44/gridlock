import type { InteriorPlan } from '../../shared/packs/types';

// The cellhouse of Coldwater State Prison (prison.ts): where long Jail Time sentences are served
// (shared/hardcore.ts). Meters, as interiorPlans.ts: `a` across from the left, `d` in from the front wall.
//   Intake: benches for the waiting, the long counter with the desk sergeant behind it, the warden's
//   desk and files to one side.
//   The sally port: a passage down the left into the day room, barred across, with a gap.
//   The day room: steel tables, officers watching, inmates sitting about.
//   Two rows of cells face each other across it, behind locked bars, a bunk in each: thirteen along
//   the front (backing onto intake) and fourteen along the back. Prisoners (players serving time, and
//   the inmates who are always there) stand in them.
// You leave by the street door: the prison's gate.
const CELL_W = 2.5, WALL = 0.2, PITCH = CELL_W + WALL;
/** The front row: its back wall onto intake, its bars onto the day room. */
const FRONT0 = 9.1, FRONT1 = 13.0, FRONT_A = 3.5, FRONT_N = 13;
/** The back row: its bars onto the day room, back to the building's back wall. */
const BACK0 = 26.2, BACK1 = 29.7, BACK_A = 0.3, BACK_N = 14;
const BARS = 0.12, BARS_H = 2.7;

type R4 = [number, number, number, number];
const front: R4[] = Array.from({ length: FRONT_N }, (_, k) => [FRONT_A + k * PITCH, FRONT_A + k * PITCH + CELL_W, FRONT0 + WALL, FRONT1]);
const back: R4[] = Array.from({ length: BACK_N }, (_, k) => [BACK_A + k * PITCH, BACK_A + k * PITCH + CELL_W, BACK0 + BARS, BACK1]);
const FRONT_END = front[FRONT_N - 1][1], BACK_END = back[BACK_N - 1][1];
const mid = (c: R4) => (c[0] + c[1]) / 2;

/** The cells the inmates who never leave are kept in (front row, then back), and the day room's
 *  tables (a0, d0: each 2 by 1.2 with a bench either side). */
const HELD_FRONT = [1, 4, 8, 11], HELD_BACK = [2, 5, 9, 12];
const TABLES: [number, number][] = [[10, 17.5], [17, 17.5], [24, 17.5], [10, 21.5], [17, 21.5], [24, 21.5]];

export const PRISON_PLAN: InteriorPlan = {
  w: 40, d: 30, floor: '#86847e', wall: '#b9b4a6',
  walls: [
    // Intake's back wall: the front row's backs, from the passage to the building's side.
    { r: [3.3, 40, FRONT0, FRONT0 + WALL] },
    // The passage's right side (the first front cell's left), between the front cells, and past the last.
    { r: [3.3, FRONT_A, FRONT0, FRONT1 + BARS] },
    ...front.slice(1).map((c): { r: R4 } => ({ r: [c[0] - WALL, c[0], FRONT0, FRONT1 + BARS] })),
    { r: [FRONT_END, 40, FRONT0, FRONT1 + BARS] },
    // The sally port's bars, and the first back cell, closed off to the building's left side (the
    // plan's centered on the door, so the room may run on past `a` 0).
    { r: [0, 0.3, FRONT0, FRONT0 + BARS] },
    { r: [0, BACK_A, BACK0, 30] },
    // Between the back cells, and past the last out to the building's side.
    ...back.slice(1).map((c): { r: R4 } => ({ r: [c[0] - WALL, c[0], BACK0, 30] })),
    { r: [BACK_END, 40, BACK0, 30] },
  ],
  props: [
    // Intake: the counter, the sergeant's desk, the warden's desk and files, the waiting benches.
    { r: [13.0, 27.0, 4.0, 4.7], h: 1.1, kind: 'counter' },
    { r: [18.8, 21.2, 5.6, 6.2], h: 0.8, kind: 'desk' },
    { r: [31.0, 33.4, 6.0, 6.7], h: 0.8, kind: 'desk' }, { r: [35.0, 37.4, 8.4, 8.9], h: 1.9, kind: 'shelf' },
    { r: [0.6, 1.1, 1.0, 6.0], h: 0.5, kind: 'bench' }, { r: [38.9, 39.4, 1.0, 5.0], h: 0.5, kind: 'bench' },
    // The sally port across the passage (the gap at 1.0-2.6 is the way through).
    { r: [0.3, 1.0, FRONT0, FRONT0 + BARS], h: BARS_H, kind: 'bars' }, { r: [2.6, 3.3, FRONT0, FRONT0 + BARS], h: BARS_H, kind: 'bars' },
    // The cell fronts: locked, bars all the way along each row; a bunk along each cell's left wall.
    { r: [FRONT_A, FRONT_END, FRONT1, FRONT1 + BARS], h: BARS_H, kind: 'bars' },
    { r: [BACK_A, BACK_END, BACK0, BACK0 + BARS], h: BARS_H, kind: 'bars' },
    ...front.map((c): InteriorPlan['props'][number] => ({ r: [c[0] + 0.05, c[0] + 0.85, c[2] + 0.05, c[2] + 2.0], h: 0.55, kind: 'bed', color: '#6b7078' })),
    ...back.map((c): InteriorPlan['props'][number] => ({ r: [c[0] + 0.05, c[0] + 0.85, c[3] - 2.0, c[3] - 0.05], h: 0.55, kind: 'bed', color: '#6b7078' })),
    // The day room's tables, a bench either side of each.
    ...TABLES.flatMap(([a, d]): InteriorPlan['props'] => [
      { r: [a, a + 2, d, d + 1.2], h: 0.75, kind: 'table', color: '#7d7f82' },
      { r: [a, a + 2, d - 0.75, d - 0.35], h: 0.45, kind: 'bench' }, { r: [a, a + 2, d + 1.55, d + 1.95], h: 0.45, kind: 'bench' },
    ]),
  ],
  counter: [20, 3.2],
  clerk: [20, 5.0],
  clerkArch: 'corrections',
  clerkJob: { profession: 'desk_sergeant' },
  // Everyone here is a census resident (server/game/serviceRoster.ts): named, on shifts, going home
  // after; overnight the desk, the sally port and one officer on the floor are kept.
  guards: [
    // Inside the sally port; on the day room's floor, one each end (the far one by day).
    { at: [1.8, 14.2], arch: 'corrections', look: [1.8, 9], job: { profession: 'corrections_officer' } },
    { at: [6.5, 19.5], arch: 'corrections', look: [20, 19.5], job: { profession: 'corrections_officer' } },
    { at: [33.5, 19.5], arch: 'corrections', look: [20, 19.5], job: { profession: 'corrections_officer', night: false } },
    // The warden, by the files, by day.
    { at: [32.2, 7.5], arch: 'warden', look: [20, 3], job: { profession: 'warden' } },
    // Inmates who are always inside: in their cells, and a few at the day room's tables.
    ...HELD_FRONT.map((k) => ({ at: [mid(front[k]), FRONT1 - 0.8] as [number, number], arch: 'inmate', look: [mid(front[k]), 20] as [number, number], job: { held: true as const } })),
    ...HELD_BACK.map((k) => ({ at: [mid(back[k]), BACK0 + 1.0] as [number, number], arch: 'inmate', look: [mid(back[k]), 20] as [number, number], job: { held: true as const } })),
    { at: [11, 16.95], arch: 'inmate', look: [11, 18], pose: 'sit', job: { held: true } },
    { at: [24.6, 23.25], arch: 'inmate', look: [24.6, 22], pose: 'sit', job: { held: true } },
  ],
  cells: [...front, ...back],
};
