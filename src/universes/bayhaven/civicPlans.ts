import type { InteriorPlan } from '../../shared/packs/types';

// The civic offices on the town squares (places.ts: the courthouse, city hall, the post office, the
// local paper, and the bail bondsman and lawyer across the street). Metres, as interiorPlans.ts: `a`
// across from the left, `d` in from the front wall; the street door is in the middle of the front.

const WOOD = '#5a3e2a', PEW = '#6b4a30', BRASS = '#b89a5a';

// The courthouse.
//   The lobby: security across it, a low screen with the X-ray belt and the walk-through arch in
//   line with the door, a court security officer beside it. Past it, the clerk of court's window on
//   the left, benches on the right to wait on.
//   The clerk's office: behind the window, desks and files.
//   The courtroom: its double doors off the lobby, the gallery's pews either side of the aisle, the
//   bar across with its gate, the defence's and the prosecution's tables, the judge's bench at the
//   back with the witness stand beside it, the jury box down the right wall, a bailiff on watch.
//   The holding cells: two, behind bars off a corridor from the courtroom's side door.
//   The judge's chambers: behind the bench, through the door the judge comes in by.
export const COURTHOUSE_PLAN: InteriorPlan = {
  w: 16, d: 14, floor: '#b9b2a2', wall: '#e2dccb',
  walls: [
    // The security screen either side of the belt and the arch.
    { r: [0, 5.8, 2.1, 2.3], h: 1.05 }, { r: [6.5, 7.3, 2.1, 2.3], h: 1.05 }, { r: [8.7, 16, 2.1, 2.3], h: 1.05 },
    // The courtroom's front wall (its doors at 9.6-11.6) and its side, onto the clerk's office and
    // the cell corridor (the side door at 9.6-10.6).
    { r: [5.0, 9.6, 5.0, 5.2] }, { r: [11.6, 16, 5.0, 5.2] },
    { r: [5.0, 5.2, 5.2, 9.6] }, { r: [5.0, 5.2, 10.6, 14] },
    // The clerk's office's back wall; the cells' outer side; between the cells.
    { r: [0, 5.0, 9.0, 9.2] }, { r: [0, 0.3, 9.2, 14] }, { r: [2.55, 2.75, 11.22, 14] },
    // The chambers' wall behind the bench, its door behind the judge at 10.1-11.1.
    { r: [5.2, 10.1, 11.4, 11.6] }, { r: [11.1, 16, 11.4, 11.6] },
  ],
  props: [
    // Security: the belt through the screen, the arch in line with the door.
    { r: [5.8, 6.5, 0.8, 3.4], h: 0.85, kind: 'belt' },
    { r: [7.3, 8.7, 2.1, 2.3], h: 2.1, kind: 'arch' },
    // The clerk's window (the staff's way round its left end), the desks and files behind.
    { r: [1.4, 5.0, 5.0, 5.5], h: 1.1, kind: 'counter', color: WOOD },
    { r: [0.6, 2.2, 7.4, 8.1], h: 0.78, kind: 'desk' }, { r: [2.8, 4.4, 7.4, 8.1], h: 0.78, kind: 'desk' },
    { r: [0.3, 4.8, 8.55, 9.0], h: 1.9, kind: 'shelf' },
    // Waiting benches in the lobby.
    { r: [11.8, 15.4, 4.35, 4.8], h: 0.5, kind: 'bench' },
    // The gallery: two rows of pews each side of the aisle.
    ...[5.6, 6.8].flatMap((d): InteriorPlan['props'] => [
      { r: [5.6, 9.4, d, d + 0.5], h: 0.95, kind: 'bench', color: PEW },
      { r: [11.8, 15.6, d, d + 0.5], h: 0.95, kind: 'bench', color: PEW },
    ]),
    // The bar, its gate at 9.8-11.4; the counsel tables.
    { r: [5.2, 9.8, 7.7, 7.85], h: 0.9, kind: 'counter', color: WOOD }, { r: [11.4, 15.7, 7.7, 7.85], h: 0.9, kind: 'counter', color: WOOD },
    { r: [6.0, 8.4, 8.4, 9.2], h: 0.76, kind: 'table', color: WOOD }, { r: [11.4, 13.8, 8.4, 9.2], h: 0.76, kind: 'table', color: WOOD },
    // The judge's bench, raised; the witness stand at its left.
    { r: [9.0, 12.2, 9.9, 10.6], h: 1.35, kind: 'counter', color: WOOD },
    { r: [7.4, 8.6, 10.0, 10.6], h: 1.15, kind: 'counter', color: WOOD },
    // The jury box: its rail (in at the back), twelve seats along the wall.
    { r: [14.3, 14.45, 7.85, 10.4], h: 0.9, kind: 'counter', color: WOOD },
    { r: [15.1, 15.7, 8.2, 11.1], h: 0.95, kind: 'bench', color: PEW },
    // The cells: bars across the front, a bunk in each.
    { r: [0.3, 5.0, 11.1, 11.22], h: 2.7, kind: 'bars' },
    { r: [0.4, 2.45, 13.2, 13.65], h: 0.45, kind: 'bed', color: '#6b7078' }, { r: [2.85, 4.9, 13.2, 13.65], h: 0.45, kind: 'bed', color: '#6b7078' },
    // The chambers: the judge's desk, a couch, law books.
    { r: [12.8, 14.8, 12.2, 13.0], h: 0.78, kind: 'desk', color: WOOD },
    { r: [8.8, 10.6, 13.1, 13.7], h: 0.85, kind: 'couch', color: '#5a2a24' },
    { r: [5.4, 8.6, 13.25, 13.7], h: 2.0, kind: 'shelf', color: WOOD },
  ],
  counter: [3.2, 4.3],
  clerk: [3.2, 6.1],
  clerkArch: 'court_clerk',
  // Census residents at work (professions.ts): security at the arch round the clock, the judge on
  // the bench and the bailiff by the jury box by day.
  guards: [
    { at: [9.6, 2.9], arch: 'court_officer', look: [8, 0.5], job: { profession: 'court_officer' } },
    { at: [10.6, 11.0], arch: 'judge', look: [10.6, 6], job: { profession: 'judge' } },
    { at: [12.9, 10.9], arch: 'bailiff', look: [10.6, 8], job: { profession: 'bailiff' } },
  ],
  cells: [[0.3, 2.55, 11.22, 13.7], [2.75, 5.0, 11.22, 13.7]],
};

// City hall: the public counter right across the hall (the staff's way round its left end), benches
// either side to wait on, the clerks' desks behind it, and the mayor's office at the back.
export const CITY_HALL_PLAN: InteriorPlan = {
  w: 12, d: 11, floor: '#c4bca8', wall: '#e8e2d2',
  walls: [{ r: [0, 7.4, 7.8, 8.0] }, { r: [8.6, 12, 7.8, 8.0] }],
  props: [
    { r: [1.2, 10.8, 4.6, 5.2], h: 1.1, kind: 'counter', color: WOOD },
    { r: [0.6, 1.1, 1.0, 3.6], h: 0.5, kind: 'bench' }, { r: [10.9, 11.4, 1.0, 3.6], h: 0.5, kind: 'bench' },
    { r: [1.2, 2.8, 6.4, 7.1], h: 0.78, kind: 'desk' }, { r: [4.2, 5.8, 6.4, 7.1], h: 0.78, kind: 'desk' },
    { r: [9.0, 11.6, 7.3, 7.75], h: 1.9, kind: 'shelf' },
    // The mayor's office: the desk, a couch, a meeting table, the shelves behind.
    { r: [4.8, 7.2, 8.9, 9.6], h: 0.78, kind: 'desk', color: WOOD },
    { r: [0.5, 1.1, 8.4, 10.4], h: 0.85, kind: 'couch', color: '#2f3e5a' },
    { r: [9.2, 10.8, 8.5, 9.4], h: 0.76, kind: 'table', color: WOOD },
    { r: [8.6, 11.6, 10.25, 10.7], h: 2.0, kind: 'shelf', color: WOOD },
  ],
  counter: [6, 3.8],
  clerk: [6, 5.9],
  clerkArch: 'business',
  guards: [
    { at: [6, 10.2], arch: 'executive', look: [6, 8.2], job: { profession: 'mayor' } },
    { at: [10.2, 1.4], arch: 'security', look: [6, 0.5], job: { profession: 'city_guard' } },
  ],
};

// The post office: the PO boxes down the left wall, a writing table, the counter across (the
// staff's way round its left end), parcels on the shelves behind it, the sorting room at the back.
export const POST_OFFICE_PLAN: InteriorPlan = {
  w: 10, d: 10, floor: '#bdb6a6', wall: '#e4e0d4',
  walls: [{ r: [0, 4.4, 7.6, 7.8] }, { r: [5.6, 10, 7.6, 7.8] }],
  props: [
    { r: [0.3, 0.75, 1.0, 4.6], h: 2.0, kind: 'shelf', color: BRASS },
    { r: [3.6, 5.4, 2.0, 2.8], h: 1.0, kind: 'table' },
    { r: [1.6, 9.7, 5.0, 5.6], h: 1.1, kind: 'counter' },
    { r: [6.4, 9.6, 7.1, 7.55], h: 1.9, kind: 'shelf', color: '#a8865a' },
    // Sorting: the frames along the back, the table in the middle.
    { r: [0.6, 4.0, 9.2, 9.7], h: 1.9, kind: 'rack' }, { r: [6.0, 9.6, 9.25, 9.7], h: 1.9, kind: 'rack' },
    { r: [5.6, 8.4, 8.2, 8.9], h: 0.9, kind: 'table', color: '#b8bec4' },
  ],
  counter: [6.2, 4.3],
  clerk: [6.2, 6.3],
  clerkArch: 'postal',
  guards: [{ at: [2.2, 8.6], arch: 'postal', look: [2.2, 9.6], job: { profession: 'postal_worker' } }],
};

// The local paper: the front desk, a bench to wait on; the newsroom behind, desks in rows, the
// archive shelves at the back, the editor by them.
export const NEWSROOM_PLAN: InteriorPlan = {
  w: 9, d: 9, floor: '#9a948a', wall: '#dcd8cc',
  walls: [{ r: [0, 3.6, 4.4, 4.6] }, { r: [4.8, 9, 4.4, 4.6] }],
  props: [
    { r: [2.5, 6.5, 2.6, 3.1], h: 1.1, kind: 'counter' },
    { r: [0.5, 1.0, 0.8, 2.4], h: 0.5, kind: 'bench' },
    ...[[0.6, 5.4], [3.2, 5.4], [6.0, 5.4], [0.6, 7.2], [6.0, 7.2]].map(([a, d]): InteriorPlan['props'][number] => ({ r: [a, a + 1.8, d, d + 0.7], h: 0.76, kind: 'desk' })),
    { r: [3.0, 5.8, 8.25, 8.7], h: 1.9, kind: 'shelf' },
  ],
  counter: [4.5, 2.0],
  clerk: [4.5, 3.8],
  clerkArch: 'business',
  guards: [
    { at: [4.1, 6.6], arch: 'business', look: [4.1, 5.8], job: { profession: 'reporter' } },
    { at: [6.9, 8.5], arch: 'executive', look: [6.9, 7.9], job: { profession: 'editor' } },
  ],
};

// A bail bondsman's: a counter across, a bench to wait on, the desk and files behind.
export const BAIL_BONDS_PLAN: InteriorPlan = {
  w: 7, d: 7.5, floor: '#8a857a', wall: '#cfc8b4',
  walls: [],
  props: [
    { r: [1.2, 6.7, 3.6, 4.1], h: 1.1, kind: 'counter' },
    { r: [0.5, 1.0, 0.8, 3.0], h: 0.5, kind: 'bench' },
    { r: [3.6, 5.4, 5.8, 6.5], h: 0.78, kind: 'desk' },
    { r: [0.4, 2.4, 6.75, 7.2], h: 1.9, kind: 'shelf' },
  ],
  counter: [4, 2.9],
  clerk: [4, 4.8],
  clerkArch: 'bondsman',
};

// A lawyer's office: reception and a couch to wait on out front, the lawyer's office behind.
export const LAW_OFFICE_PLAN: InteriorPlan = {
  w: 8, d: 9, floor: '#7a5e48', wall: '#e2dccb',
  walls: [{ r: [0, 2.6, 4.4, 4.6] }, { r: [3.8, 8, 4.4, 4.6] }],
  props: [
    { r: [4.6, 7.6, 2.4, 2.9], h: 1.05, kind: 'counter', color: WOOD },
    { r: [0.5, 1.1, 0.9, 3.0], h: 0.85, kind: 'couch', color: '#3a2a24' },
    { r: [3.0, 5.2, 6.6, 7.4], h: 0.78, kind: 'desk', color: WOOD },
    { r: [0.4, 3.0, 8.25, 8.7], h: 2.0, kind: 'shelf', color: WOOD }, { r: [5.4, 7.6, 8.25, 8.7], h: 2.0, kind: 'shelf', color: WOOD },
  ],
  counter: [6.1, 1.7],
  clerk: [6.1, 3.6],
  clerkArch: 'business',
  guards: [{ at: [4.1, 8.0], arch: 'executive', look: [4.1, 6.8], job: { profession: 'lawyer' } }],
};

export const CIVIC_PLANS: Record<string, InteriorPlan> = {
  courthouse: COURTHOUSE_PLAN, city_hall: CITY_HALL_PLAN, post_office: POST_OFFICE_PLAN, newsroom: NEWSROOM_PLAN,
  bail_bonds: BAIL_BONDS_PLAN, law_office: LAW_OFFICE_PLAN,
};
