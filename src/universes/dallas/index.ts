// Dallas, 1930: the proof of concept for the Bonnie & Clyde game (docs/PLAN.md). The first universe
// on a hand-made map (map.ts): West Dallas, the Trinity and downtown, roads and buildings at any
// angle. The period's cars and law; everything else (people, guns, shops, the cast) is Bayhaven's
// for now, to be replaced as the game is built. The streets are empty for now (no ambient people or
// traffic: the engine's traffic and pedestrians still assume a north-south grid); parked cars to
// take, and the law when you're wanted.
import type { Squad, Universe, WantedLevel } from '../../shared/packs/types';
import { BAYHAVEN } from '../bayhaven';
import { WEST_DALLAS } from './map';
import { BRIGHT, CIVIL, DULL, PALETTE, PALETTE_NAMES, VEHICLES } from './vehicles';
import { DISTRICTS, ZONES } from './zones';
import { AMBIENCE } from './ambience';

const patrol: Squad = { vehicle: 'police', crew: ['cop', 'cop'] };
const motor: Squad = { vehicle: 'police_bike', crew: ['cop'] };

/** City police only for now: county deputies, the Rangers and federal men come with the story. */
const WANTED: WantedLevel[] = [
  { heat: 10, lethal: false, respond: 14, every: 12, squads: [{ squad: patrol, max: 2 }, { squad: motor, max: 1 }] },
  { heat: 40, lethal: true, respond: 10, every: 8, squads: [{ squad: patrol, max: 3 }, { squad: motor, max: 2 }] },
  { heat: 100, lethal: true, respond: 7, every: 6, squads: [{ squad: patrol, max: 4 }, { squad: motor, max: 2 }] },
  { heat: 200, lethal: true, respond: 5, every: 5, squads: [{ squad: patrol, max: 5 }, { squad: motor, max: 2 }] },
  { heat: 350, lethal: true, respond: 4, every: 4, squads: [{ squad: patrol, max: 6 }, { squad: motor, max: 3 }] },
];

export const DALLAS: Universe = {
  ...BAYHAVEN,
  id: 'dallas',
  name: 'Dallas 1930',
  blurb: 'Proof of concept: West Dallas, the Trinity and downtown in 1930, on a hand-made map.',
  world: { size: 1600, margin: 40, edge: 'cliffs', river: null, ground: '#b2a27e', modern: true, map: WEST_DALLAS,
    // North Texas: hot and fair mostly, gray spells, rain and the odd violent spring storm.
    climate: { odds: { clear: 6, cloudy: 3, rain: 1.5, storm: 0.8, fog: 0.4 } } },
  vehicles: VEHICLES,
  zones: ZONES,
  districts: DISTRICTS,
  // No crews, payphone jobs or properties yet: the story missions come later.
  professions: [],
  carsByMeans: [],
  firms: [],
  missions: [],
  properties: [],
  tables: [],
  venues: [],
  friends: [],
  wanted: WANTED,
  serviceCalls: {
    medic: { squad: { vehicle: 'ambulance', crew: ['paramedic', 'paramedic'] }, maxActive: 2 },
    fire: { squad: { vehicle: 'firetruck', crew: ['firefighter', 'firefighter'] }, maxActive: 1 },
  },
  roleCrews: { police: { driver: 'cop', partner: 'cop', partnerChance: 0.5, crew: true } },
  rules: { ...BAYHAVEN.rules, cellPhone: false, insurer: null, pedCapPerPlayer: 0, carCapPerPlayer: 0, citySeed: 1930 },
  radio: [],
  ambience: AMBIENCE,
  palette: { colors: PALETTE, names: PALETTE_NAMES, civil: CIVIL, bright: BRIGHT, dull: DULL },
  streetProps: [],
};
