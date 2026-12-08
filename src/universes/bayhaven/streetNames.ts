// Bayhaven street-name pools (nouns in the universe; shared/world/municipalSigns.ts assigns them
// deterministically to road lines without touching city-generation RNG). American English, no real brands.
import type { StreetNamePool } from '../../shared/packs/types';

export const STREET_NAMES: StreetNamePool = {
  // Wide multi-lane arterials (boulevards & parkways).
  arterials: [
    'Harbor Blvd', 'Bayview Pkwy', 'Founders Blvd', 'Lighthouse Pkwy', 'Coastal Blvd',
    'Lantern Blvd', 'Saltmarsh Pkwy', 'Gannet Blvd', 'Marina Pkwy', 'Midtown Blvd',
    'Boardwalk Ave', 'Shipyard Blvd', 'Seawall Pkwy', 'Commerce Blvd',
  ],
  // North-south avenues & ways.
  avenues: [
    'Ocean Ave', 'Cedar Ave', 'Beacon Ave', 'Pier Ave', 'Maple Ave', 'Alder Ave',
    'Spruce Ave', 'Driftwood Ave', 'Gull Way', 'Anchor Ave', 'Cypress Ave', 'Quay Ave',
    'Tidewater Ave', 'Bayside Ave', 'Clover Ave', 'Linden Ave', 'Birch Ave', 'Walnut Ave',
    'Channel Way', 'Cove Ave', 'Pelican Ave', 'Ashby Ave', 'Millbrook Ave', 'Eastfield Ave',
  ],
  // East-west streets & drives.
  streets: [
    '1st St', '2nd St', '3rd St', '4th St', '5th St', '6th St', '7th St', '8th St',
    '9th St', '10th St', '11th St', '12th St', 'Pine St', 'Oak St', 'Elm St', 'Chestnut St',
    'Sycamore St', 'Dockside St', 'Market St', 'Union St', 'Ferry St', 'Wharf St',
    'Meadow Dr', 'Orchard Rd', 'Creek Rd', 'Pasture Rd',
  ],
};
