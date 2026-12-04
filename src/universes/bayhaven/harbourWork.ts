// Herring Quay's working people (PLAN.md section O): who they are, what they wear and who they work
// for. Out in the open, posts the premises keep (zones.ts PremisesSpec.staff: the market's traders
// and buyers, the boats' crews on the piers, the boatyard's hands at the hulls, the shacks' cooks at
// the hatch); inside, the census's jobs at each premises by its trades (`at` 'premises:<id>'); at
// the shops' counters, their clerks (`counter`). The fishermen and the market start before dawn and
// are gone by mid afternoon; the cannery and the cold store work two shifts; nobody's about at night
// but the bar. Each premises is a firm (server firms.ts) that pays them all.
import type { FirmSpec, PedArchetype, ProfessionSpec } from '../../shared/packs/types';
import { SKIN } from './peds';

const base = { hp: 100, armor: 0, walkSpeed: 1.5, runSpeed: 5.2, courage: 0.2, accuracy: 0.1, loadout: [], cash: [10, 80] as [number, number], behaviour: 'civilian' as const, faction: 'civ' };

export const HARBOUR_PEDS: PedArchetype[] = [
  // Deckhands in oilskin bibs and smocks, a knitted watch cap; the skipper in a navy guernsey and a peaked cap.
  { ...base, id: 'fisherman', name: 'Fisherman', courage: 0.5, hp: 120, atPost: 'Working on the boat',
    look: { skin: SKIN, top: ['#e8a020', '#d9661b', '#e3c020'], bottom: ['#e8a020', '#d9661b', '#2a2e35'], hat: ['#16171a', '#2c3e57', '#8a2a22'], hatChance: 0.85, build: 1.06 } },
  { ...base, id: 'skipper', name: 'Skipper', courage: 0.6, hp: 120, cash: [40, 220], atPost: 'Seeing to the boat',
    look: { skin: SKIN, top: ['#1f2f4f', '#2c3e57'], bottom: ['#2a2e35', '#3a3630'], hat: ['#16171a', '#1f2f4f'], hatChance: 0.9, build: 1.05 } },
  // The market: traders in white coats and caps; buyers in waxed jackets.
  { ...base, id: 'fishmonger', name: 'Fish trader', cash: [60, 300], atPost: 'Selling fish',
    look: { skin: SKIN, top: ['#f2f2ee', '#e8eef0', '#9ab8d0'], bottom: ['#f2f2ee', '#2c3e57'], hat: ['#f2f2ee', '#2c3e57'], hatChance: 0.6 } },
  { ...base, id: 'fish_buyer', name: 'Fish buyer', cash: [150, 600], atPost: 'Buying fish',
    look: { skin: SKIN, top: ['#3e4a3a', '#4a3e30', '#2e3a44'], bottom: ['#2a2e35', '#4a4236'], hat: ['#3a3630', '#2a2e35'], hatChance: 0.5 } },
  // The cannery's and the cold store's hands: white coats, hairnets, blue trousers.
  { ...base, id: 'cannery_hand', name: 'Cannery worker',
    look: { skin: SKIN, top: ['#eef2f2', '#e2e8ea'], bottom: ['#3d5a80', '#2c3e57'], hat: ['#eef2f2'], hatChance: 1 } },
  // The boatyard's hands in coveralls.
  { ...base, id: 'boatwright', name: 'Boatwright', courage: 0.4, hp: 115, atPost: 'Working on the hull',
    look: { skin: SKIN, top: ['#3a4a5a', '#4f5a3c', '#5c4a3a'], bottom: ['#3a4a5a', '#4f5a3c', '#5c4a3a'], hat: ['#2a2e35', '#6b2a22'], hatChance: 0.4, build: 1.04 } },
  // The harbour office: white shirt, navy trousers, a peaked cap.
  { ...base, id: 'harbour_officer', name: 'Harbour officer', courage: 0.5, cash: [40, 180],
    look: { skin: SKIN, top: ['#f2f2ee', '#1f2f4f'], bottom: ['#16171a', '#1f2f4f'], hat: ['#16171a'], hatChance: 0.9 } },
  // Behind the chandlery's and the bait shop's counters: a guernsey or a check shirt.
  { ...base, id: 'chandler', name: 'Chandler', cash: [40, 160], atPost: 'Minding the counter',
    look: { skin: SKIN, top: ['#2c3e57', '#5e3a2a', '#4a5a3a'], bottom: ['#3a3630', '#2a2e35'], hat: ['#2a2e35'], hatChance: 0.2 } },
];

const DAWN = [4], DAY = [7];

export const HARBOUR_PROFESSIONS: ProfessionSpec[] = [
  // Out in the open (PremisesSpec.staff), hired post by post.
  { id: 'skipper', title: 'Skipper', arch: 'skipper', means: 2, shifts: DAWN, hours: 10, cars: [{ id: 'pickup', weight: 1 }] },
  { id: 'fisherman', title: 'Fisherman', arch: 'fisherman', means: 1, shifts: DAWN, hours: 10 },
  { id: 'fish_trader', title: 'Fish market trader', arch: 'fishmonger', means: 1, shifts: DAWN, hours: 9 },
  { id: 'fish_buyer', title: 'Fish buyer', arch: 'fish_buyer', means: 2, shifts: DAWN, hours: 4, cars: [{ id: 'van', weight: 2 }, { id: 'pickup', weight: 1 }] },
  // Inside, and out (the boatyard's hands at the hulls, the shacks' cooks at the hatch).
  { id: 'boatwright', title: 'Boatwright', arch: 'boatwright', means: 1, at: ['premises:boat_shed'], shifts: DAY, hours: 9 },
  { id: 'shack_cook', title: 'Cook', arch: 'cook', means: 0, at: ['premises:crab_shack', 'premises:chowder_hut'], shifts: [10], hours: 9 },
  { id: 'market_porter', title: 'Market porter', arch: 'worker', means: 1, at: ['premises:fish_market'], shifts: [3, 4], hours: 8 },
  { id: 'cannery_hand', title: 'Cannery worker', arch: 'cannery_hand', means: 1, at: ['premises:cannery'], weight: 5, shifts: [6, 14] },
  { id: 'cannery_foreman', title: 'Cannery foreman', arch: 'worker', means: 2, at: ['premises:cannery'], weight: 0.6, shifts: [6], hours: 10 },
  { id: 'cold_store_hand', title: 'Cold store hand', arch: 'cannery_hand', means: 1, at: ['premises:cold_store'], shifts: [5, 13] },
  { id: 'net_mender', title: 'Net mender', arch: 'fisherman', means: 1, at: ['premises:net_loft'], shifts: DAY, hours: 8 },
  { id: 'harbourmaster', title: 'Harbourmaster', arch: 'harbour_officer', means: 2, at: ['premises:harbourmaster'], weight: 0.4, shifts: [6], hours: 10 },
  { id: 'harbour_officer', title: 'Harbour officer', arch: 'harbour_officer', means: 1, at: ['premises:harbourmaster'], shifts: [6, 14] },
  // At the shops' counters (shopStaff.ts), and in their back rooms.
  { id: 'chandler', title: 'Chandler', arch: 'chandler', means: 1, at: ['property:chandlery'], shifts: DAY, counter: true },
  { id: 'tackle_clerk', title: 'Bait & tackle clerk', arch: 'chandler', means: 0, at: ['property:bait_tackle'], shifts: [5], counter: true },
  { id: 'crew_bartender', title: 'Bartender', arch: 'retail', means: 1, at: ['property:crew_bar'], shifts: [16, 20], counter: true },
];

export const HARBOUR_FIRMS: FirmSpec[] = [
  { id: 'fish_market', trade: 'Fish market', at: ['premises:fish_market'], revenue: 30, names: ['Herring Quay Fish Market'] },
  { id: 'fishing', trade: 'Fishing company', at: ['premises:net_loft'], revenue: 30,
    names: ['{surname} & Sons Fishing', '{surname} Fisheries', 'Northern Star Fishing', '{place} Trawlers'] },
  { id: 'cannery', trade: 'Cannery', at: ['premises:cannery'], revenue: 34, names: ['Bayhaven Canning Co.'] },
  { id: 'cold_store', trade: 'Cold storage', at: ['premises:cold_store'], revenue: 30, names: ['Harbour Cold Storage', '{surname} Cold Stores'] },
  { id: 'boatyard', trade: 'Boatyard', at: ['premises:boat_shed'], revenue: 32, names: ['{surname} Boatyard', '{surname} & {surname2} Boatbuilders'] },
  { id: 'harbour_authority', trade: 'Harbour authority', at: ['premises:harbourmaster'], revenue: 28, names: ['Herring Quay Harbour Authority'] },
  { id: 'crab_shack', trade: 'Seafood shack', at: ['premises:crab_shack'], revenue: 26, names: ['The Crab Shack'] },
  { id: 'chowder_hut', trade: 'Seafood shack', at: ['premises:chowder_hut'], revenue: 26, names: ['The Chowder Hut'] },
];
