// The businesses in Bayhaven's offices, shops and yards (server firms.ts): what they do, where they
// set up, what they're called and what each of their people brings in an hour. A building can hold
// several, a suite or floor each; whoever owns one pays its staff and keeps the takings.
import type { FirmSpec } from '../../shared/packs/types';

const TOWERS = ['building:tower', 'zone:downtown'];
const OFFICES = ['building:tower', 'zone:downtown', 'zone:midtown'];
const SHOPS = ['zone:commercial', 'zone:residential', 'zone:barrio', 'zone:projects', 'zone:suburbs', 'zone:midtown'];
const YARDS = ['zone:industrial', 'zone:docks', 'building:warehouse', 'building:hangar'];

export const FIRMS: FirmSpec[] = [
  { id: 'law', trade: 'Law office', at: TOWERS, weight: 2, revenue: 52,
    names: ['{surname} & {surname2}', '{surname} {surname2} LLP', '{surname} Legal'] },
  { id: 'insurance', trade: 'Insurance broker', at: OFFICES, weight: 2, revenue: 38,
    names: ['{place} Mutual', '{surname} Insurance', 'Harbor Assurance'] },
  { id: 'accounts', trade: 'Accountants', at: OFFICES, weight: 2, revenue: 36,
    names: ['{surname} & Co.', '{surname} {surname2} Accounting', '{place} Bookkeeping'] },
  { id: 'software', trade: 'Software firm', at: OFFICES, revenue: 46,
    names: ['{place} Systems', '{surname} Data', 'Baylight Software'] },
  { id: 'design', trade: 'Design studio', at: ['zone:midtown', 'zone:commercial'], revenue: 32,
    names: ['Studio {surname}', '{surname} Design', '{place} Creative'] },
  { id: 'realty', trade: 'Real estate agents', at: [...OFFICES, 'zone:suburbs'], revenue: 34,
    names: ['{surname} Realty', '{place} Homes', '{surname} Property'] },
  { id: 'clothing', trade: 'Clothing store', at: SHOPS, weight: 2, revenue: 21,
    names: ["{surname}'s", '{place} Threads', '{surname} Outfitters'] },
  { id: 'hardware', trade: 'Hardware store', at: SHOPS, weight: 2, revenue: 22,
    names: ['{surname} Hardware', '{place} Supply', '{surname} & Sons'] },
  { id: 'restaurant', trade: 'Restaurant', at: SHOPS, weight: 2, revenue: 20,
    names: ["{surname}'s Kitchen", '{place} Grill', "Mama {surname}'s"] },
  { id: 'print', trade: 'Print shop', at: SHOPS, revenue: 23,
    names: ['{place} Print', '{surname} Press', 'Quick Copy'] },
  { id: 'fabrication', trade: 'Machine shop', at: YARDS, weight: 2, revenue: 28,
    names: ['{surname} Fabrication', '{place} Machine Works', '{surname} Metal'] },
  { id: 'haulage', trade: 'Haulage firm', at: YARDS, weight: 2, revenue: 27,
    names: ['{surname} Haulage', '{place} Freight', '{surname} & {surname2} Transport'] },
  { id: 'import', trade: 'Import and export', at: ['zone:docks', 'zone:industrial'], revenue: 31,
    names: ['{place} Trading', '{surname} Imports', 'Pacific Rim Export'] },
  { id: 'trading', trade: 'Trading company', at: ['any'], weight: 0.5, revenue: 26,
    names: ['{surname} Trading', '{place} Wholesale'] },
];
