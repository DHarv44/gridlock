// Dallas, 1930: downtown's brick and stone east of the Trinity; West Dallas across the river, the
// shacks and gravel lanes of the "Devil's Back Porch"; Cement City's works out west; the river
// bottoms between. The map is hand-made (map.ts), so a zone here is what lives in it (people,
// parked cars, colours) and not how to lay it out.
import type { DistrictSpec, ZoneSpec } from '../../shared/packs/types';
import { AMB } from './ambience';

const parked = (extra: { id: string; weight: number }[] = []) => [
  { id: 'sedan', weight: 10 }, { id: 'coupe', weight: 5 }, { id: 'roadster', weight: 2 }, { id: 'v8', weight: 1.2 }, ...extra,
];
const peds = [{ id: 'civilian', weight: 10 }, { id: 'worker', weight: 4 }, { id: 'elder', weight: 2 }];
const lot = { min: 14, max: 30, setback: [0, 3] as [number, number], height: [4, 10] as [number, number], coverage: 0.7 };

export const ZONES: ZoneSpec[] = [
  {
    id: 'downtown', name: 'Downtown', mapColor: '#5a4a44', ground: '#8e877c', sidewalk: '#a7a196',
    lot: { ...lot, height: [14, 40] }, layout: 'buildings', wall: ['#8a4a3a', '#a8836a', '#c9b89a'], roof: ['#3e3a36'],
    trees: 0.05, parkingChance: 0.1, plazaChance: 0, pedDensity: 6, peds: [...peds, { id: 'business', weight: 6 }, { id: 'cop', weight: 1 }],
    trafficDensity: 1, traffic: parked([{ id: 'police', weight: 1 }]), parked: parked(), parkedDensity: 0.7, roadDrop: 0, windows: 0.9, busy: true, ambience: AMB.downtown,
  },
  {
    id: 'westdallas', name: 'West Dallas', mapColor: '#5a5040', ground: '#a89a7a', sidewalk: '#9a8e74',
    lot: { ...lot, height: [3, 5] }, layout: 'houses', wall: ['#a8a090', '#8a7e6a', '#c4b8a0'], roof: ['#4a4038', '#5a5048'],
    trees: 0.3, parkingChance: 0, plazaChance: 0, pedDensity: 3, peds,
    trafficDensity: 0.5, traffic: parked([{ id: 'flatbed', weight: 3 }]), parked: parked([{ id: 'flatbed', weight: 4 }]), parkedDensity: 0.8, roadDrop: 0, windows: 0.2, busy: false, ambience: AMB.westdallas,
  },
  {
    id: 'industrial', name: 'Cement City', mapColor: '#5a5a54', ground: '#b4b0a4', sidewalk: '#a8a498',
    lot: { ...lot, height: [8, 18] }, layout: 'buildings', wall: ['#9a968c', '#7a766c'], roof: ['#5a5650'],
    trees: 0.02, parkingChance: 0, plazaChance: 0, pedDensity: 2, peds: [{ id: 'worker', weight: 10 }],
    trafficDensity: 0.4, traffic: [{ id: 'flatbed', weight: 5 }, { id: 'sedan', weight: 2 }], parked: [{ id: 'flatbed', weight: 5 }, { id: 'sedan', weight: 3 }],
    parkedDensity: 0.6, roadDrop: 0, windows: 0.1, busy: false, ambience: AMB.industrial,
  },
  {
    id: 'bottoms', name: 'Trinity Bottoms', mapColor: '#3e4a36', ground: '#8a8a62', sidewalk: '#8a8a62',
    lot: { ...lot, height: [3, 4] }, layout: 'houses', wall: ['#8a7e6a'], roof: ['#4a4038'],
    trees: 0.5, parkingChance: 0, plazaChance: 0, pedDensity: 0.5, peds,
    trafficDensity: 0.2, traffic: parked(), parked: parked(), parkedDensity: 0.3, roadDrop: 0, windows: 0, busy: false, ambience: AMB.bottoms,
  },
];

/** District names, where the map labels them (fractions of the map). */
export const DISTRICTS: DistrictSpec[] = [
  { name: 'Downtown Dallas', zone: 'downtown', x: 0.8, y: 0.42 },
  { name: 'West Dallas', zone: 'westdallas', x: 0.34, y: 0.42 },
  { name: 'Cement City', zone: 'industrial', x: 0.12, y: 0.62 },
  { name: 'Trinity Bottoms', zone: 'bottoms', x: 0.56, y: 0.6 },
];
