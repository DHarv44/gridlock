// Bayhaven's airport: a zone of its own (layout 'airport'; the engine's world/airportSite.ts and
// airportLots.ts lay it out), in the south-west corner on Gannet Point. One runway down the west
// coast, its south end at the sea wall, so airliners come in over the water.
import type { ZoneSpec } from '../../shared/packs/types';

export const AIRPORT_ZONE: ZoneSpec = {
  id: 'airport', name: 'Airport', mapColor: '#55606a', ground: '#6f8a58', sidewalk: '#a8a69e',
  lot: { min: 30, max: 60, setback: [2, 4], height: [8, 14], coverage: 0.5 }, layout: 'airport',
  airport: {
    name: 'Bayhaven International',
    axis: 'ns',
    // (South of the river there's about 650 m of coast.)
    runway: { length: 580, width: 40 },
    taxiway: { width: 20, offset: 70 },
    apron: { depth: 78, stands: 5, stand: 46 },
    terminal: { depth: 42, h: [13, 15], wall: ['#9aa6ae', '#8d9aa3'], roof: ['#5a6066', '#4f555b'] },
    tower: { size: 10, h: 38 },
    hangars: { count: 2, w: 48, d: 38, h: 14 },
    cargo: { count: 2, w: 44, d: 34, h: 11 },
    landside: { forecourt: 16, parking: 50 },
    fence: { color: '#8a8f86', h: 3 },
  },
  wall: ['#9aa6ae', '#a8aeb2', '#7e868c'], roof: ['#5a6066', '#4f555b'],
  trees: 0, parkingChance: 0, plazaChance: 0, pedDensity: 3,
  peds: [{ id: 'civilian', weight: 6 }, { id: 'business', weight: 5 }, { id: 'tourist', weight: 4 }, { id: 'cop', weight: 0.6 }],
  trafficDensity: 0.8,
  traffic: [{ id: 'taxi', weight: 8 }, { id: 'sedan', weight: 6 }, { id: 'suv', weight: 4 }, { id: 'minivan', weight: 3 }, { id: 'bus', weight: 2 }, { id: 'limo', weight: 1 }, { id: 'police', weight: 1 }],
  parked: [{ id: 'sedan', weight: 8 }, { id: 'compact', weight: 5 }, { id: 'suv', weight: 5 }, { id: 'hatchback', weight: 4 }, { id: 'minivan', weight: 3 }, { id: 'wagon', weight: 2 }],
  parkedDensity: 0.5, roadDrop: 0, windows: 0.6,
};
