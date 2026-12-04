// Where a harbour premises' people work out in the open (PremisesSpec.staff): a market's traders
// behind their stalls and its buyers in front, a net loft's boat crew on the pier beside a berth, the
// boatyard's hands at the boats hauled out on the hardstand, a shack's cook at its hatch. Each spot is
// a post (server serviceRoster.ts) held by a resident on the trade's shifts; nobody stands there off
// shift. Worked out from the city alone.
import type { PremisesStaff } from '../packs/types';
import type { City } from './cityTypes';
import { markets, type Spot } from './fishMarket';
import { boatyard, type Harbour, harbourPoint } from './harbour';
import { moorings, type Mooring } from './moorings';
import { type Front, premisesFronts } from './premisesFront';

export interface CrewSpot extends Spot { lot: number; profession: string; n: number }

/** How far in from a berth's mooring point a crew stands (towards the boat, m), and apart along it. */
const BERTH_IN = 1.2, BERTH_APART = 2.2;
/** How far a boatwright stands from a hauled-out boat's middle, across it (m). */
const HULL_SIDE = 2.7;

export function harbourCrew(city: City): CrewSpot[] {
  const out: CrewSpot[] = [];
  const fronts = premisesFronts(city).filter(f => f.spec.staff?.length);
  if (!fronts.length) return out;
  const market = new Map(markets(city).map(m => [m.front.lot.id, m]));
  const berths = moorings(city).filter(m => m.berth);
  // Each net loft's crew takes a berth of its own, spread along the harbour nearest it.
  const lofts = fronts.filter(f => f.spec.staff!.some(s => s.at === 'berths'));
  const berthOf = new Map<number, Mooring>();
  for (const h of city.harbours ?? []) {
    const mine = lofts.filter(f => nearest(city, f) === h);
    const here = berths.filter(m => Math.hypot(m.x - (h.wharf.x0 + h.wharf.x1) / 2, m.y - (h.wharf.y0 + h.wharf.y1) / 2) < (h.b - h.a));
    mine.forEach((f, k) => { if (here.length) berthOf.set(f.lot.id, here[Math.floor((k + 0.5) * here.length / mine.length)]); });
  }
  for (const f of fronts) {
    let crew = 0;
    for (const s of f.spec.staff!) for (let n = 0; n < s.count; n++) {
      const spot = place(city, f, s, n, crew++, market.get(f.lot.id)?.[s.at === 'stalls' ? 'keepers' : 'buyers'], berthOf.get(f.lot.id));
      if (spot) out.push({ ...spot, lot: f.lot.id, profession: s.profession, n });
    }
  }
  return out;
}

function place(city: City, f: Front, s: PremisesStaff, n: number, crew: number, spots: Spot[] | undefined, berth: Mooring | undefined): Spot | undefined {
  switch (s.at) {
    case 'stalls': case 'buyers': return spots?.[n];
    case 'berths': {
      if (!berth) return;
      // Along the berth, either side of its middle: the skipper at it, the hands fore and aft.
      const along = (crew % 2 ? 1 : -1) * Math.ceil(crew / 2) * BERTH_APART;
      return { x: berth.x + berth.nx * BERTH_IN - berth.ny * along, y: berth.y + berth.ny * BERTH_IN + berth.nx * along, angle: Math.atan2(berth.ny, berth.nx) };
    }
    case 'hulls': {
      const h = nearest(city, f);
      if (!h) return;
      // Alternate boats, on the side towards the slipway between them.
      const hulls = boatyard(h).hulls, k = n % hulls.length, b = hulls[k], side = k === 0 ? 1 : -1;
      const [x, y] = harbourPoint(h, b.t + side * HULL_SIDE, b.d + (n >= hulls.length ? 2.5 : -1.5));
      const [cx, cy] = harbourPoint(h, b.t, b.d + (n >= hulls.length ? 2.5 : -1.5));
      return { x, y, angle: Math.atan2(cy - y, cx - x) };
    }
    case 'front': {
      const [x, y] = f.P((f.lo + f.hi) / 2 + (n - (s.count - 1) / 2) * 1.2, 0.7);
      return { x, y, angle: f.out };
    }
  }
}

/** The harbour a premises works off: the nearest. */
function nearest(city: City, f: Front): Harbour | undefined {
  const cx = (f.b.x0 + f.b.x1) / 2, cy = (f.b.y0 + f.b.y1) / 2;
  let best: Harbour | undefined, dist = Infinity;
  for (const h of city.harbours ?? []) {
    const d = Math.hypot((h.wharf.x0 + h.wharf.x1) / 2 - cx, (h.wharf.y0 + h.wharf.y1) / 2 - cy);
    if (d < dist) { dist = d; best = h; }
  }
  return best;
}
