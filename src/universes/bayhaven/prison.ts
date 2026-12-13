import type { ServiceSpec } from '../../shared/packs/types';

// Coldwater State Prison, out in the east country on the plot kept for it (country.ts RESERVES
// `prison`; world/walledSite.ts lays it out). Long Jail Time sentences are served here, in its
// cellhouse (prisonPlan.ts), in state blues; shorter ones at the county jail (places.ts `jail`).
// Its staff are the county jail's trades (professions.ts, at 'verb:jail'). The fence, gate leaves and
// yard are Artist 3's models (art/prison_perimeter.py, art/prison_yard.py); the gate booth, the
// towers, the cell blocks and the mess hall are generated like the city's buildings (client
// render/rural/prison.ts), the blocks and the mess walk-ins (world/siteInteriors.ts).
export const PRISONS: ServiceSpec[] = [
  { id: 'prison', name: 'Coldwater State Prison', verb: 'jail', zones: ['farmland'], count: 1, sign: '#4f5a66', signText: 'STATE PRISON',
    late: true, interior: 'prison', jobs: 18,
    // Its own pin and legend row, apart from the county jail's.
    icon: { color: '#d0683a', glyph: '▦', label: 'State prison', group: 'services' },
    jail: { minDays: 5, breakout: true, uniform: { top: 'Long sleeve', topColor: '#5c7fa3', bottom: 'Track pants', bottomColor: '#2c3e57', shoes: 'Sneakers', shoesColor: '#f2f2ee', hat: 'No hat', eyewear: 'None', chain: 'None', watch: 'None' } },
    walled: {
      reserve: 'prison',
      building: { id: 'prison_cellhouse', size: [44, 34, 9], setback: 24, wall: '#b8b1a1', roof: '#6f7275' },
      parking: 46,
      fence: { panel: 'prison_fence', post: 'prison_fence_post', length: 4, h: 4.5, inset: 8, gap: 4, meet: 8, span: [160, 110] },
      gate: { leaf: 'prison_gate_leaf', width: 8, booth: 'prison_gate', boothSize: [4, 5, 3.4], boothGen: 'booth' },
      tower: { model: 'prison_tower', size: 4, h: 10.5, gen: 'tower' },
      // The yard behind the cellhouse: a basketball court (a hoop at each end, bleachers along one
      // side) and the weights. `at`: across from the cellhouse's middle, back from its back wall.
      yard: [
        { model: 'prison_hoop', size: [1.4, 1.8], h: 3.9, at: [-34, 16], face: 2 },
        { model: 'prison_hoop', size: [1.4, 1.8], h: 3.9, at: [-34, 44], face: 0 },
        { model: 'prison_bleachers', size: [2, 6], h: 1.4, at: [-48, 30], face: 3 },
        { model: 'prison_weights', size: [2.2, 1.4], h: 1.3, at: [-12, 20], face: 1 },
        { model: 'prison_weights', size: [2.2, 1.4], h: 1.3, at: [-12, 25], face: 1 },
      ],
      // Two more cell blocks (two tiers of cells either side of the day room) and the mess hall, which
      // you can walk into (`size` across the site, then deep; the door in the end facing the front).
      blocks: [
        { id: 'prison_cellblock', size: [16, 40], h: 8, at: [36, 34], color: '#b3ab9b', gen: 'cellblock', use: 'cells' },
        { id: 'prison_cellblock', size: [16, 40], h: 8, at: [60, 34], color: '#b3ab9b', gen: 'cellblock', use: 'cells' },
        { id: 'prison_mess', size: [20, 14], h: 6, at: [10, 78], color: '#a9a294', gen: 'mess', use: 'mess' },
      ],
    } },
];
