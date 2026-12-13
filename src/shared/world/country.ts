// Append the village after even the circuit lots and interiors. Old saves use
// numeric references to each of those arrays. Don't draw from the city RNG.
import { type Rect, rectContains, rectH, rectW } from '../math';
import { PROPERTIES, SERVICES, ZONES } from '../packs';
import { type City, Dir, type Lot, type Place } from './cityTypes';
import { frameOf } from './grounds';
import { buildInterior } from './interiors';
import { frontPoints } from './placegen';

const area = (r: Rect) => rectH(r) * rectW(r);
const clip = (r: Rect, box: Rect): Rect => ({
  x0: Math.max(r.x0, box.x0), x1: Math.min(r.x1, box.x1),
  y0: Math.max(r.y0, box.y0), y1: Math.min(r.y1, box.y1),
});

export function layoutCountry(city: City): void {
  const plots = (city.farms ?? []).flatMap(farm => {
    const lot = city.lots[farm.lot], spec = ZONES[lot.zone].wild?.village;
    if (!spec || lot.front === -1) return [];
    const r = lot.rect, ns = lot.front === Dir.N || lot.front === Dir.S;
    const width = ns ? rectW(r) : rectH(r), depth = ns ? rectH(r) : rectW(r);
    const start = farm.yard ? (ns ? farm.yard.x1 - r.x0 : farm.yard.y1 - r.y0) + 3 : 0;
    return [{ farm, lot, spec, width, depth, start, frame: frameOf(r, lot.front, 0) }];
  });
  // Prefer a bare field. A wide farm can give up its outer strips instead.
  const best = plots.filter(p => p.depth >= 43 && p.width - p.start >= 84)
    .sort((a, b) => Number(!!a.start) - Number(!!b.start) || area(b.lot.rect) - area(a.lot.rect))[0];
  const clear: Rect[] = [];
  for (const plot of plots) {
    const { lot, farm, start, width, depth, frame: f, spec } = plot;
    if (width - start < 36) continue;
    // A six-metre loop around the outer crop strips with both ends on the road.
    const left = start + 2, right = width - 2;
    farm.tracks = [f.at(left, left + 6, 0, depth - 2), f.at(right - 6, right, 0, depth - 2),
      f.at(left + 6, right - 6, depth - 8, depth - 2)];
    clear.push(...farm.tracks);
    const field = f.at(left + 7, right - 7, plot === best ? 29 : 0, depth - 9);
    farm.fields = farm.fields.flatMap(strip => {
      const rect = strip.rect;
      // Keep the strips directly behind the farm buildings.
      const back = clip(rect, f.at(0, start, 0, depth));
      if (rectW(back) > 0 && rectH(back) > 0) return [strip];
      const r = clip(rect, field);
      return rectW(r) > 3 && rectH(r) > 3 ? [{ ...strip, rect: r }] : [];
    });
    if (plot !== best) continue;
    const lo = left + 6, hi = right - 6;
    farm.village = f.at(lo, hi, 0, 28);
    clear.push(farm.village);
    const offices = [spec.station, ...spec.shops];
    const frontage = 22 + spec.shops.length * 17;
    const homes = Math.max(1, Math.floor((hi - lo - frontage) / 16));
    const street = [...offices, ...Array<string>(homes).fill('')];
    const extra = (hi - lo - frontage - 12 * homes) / street.length;
    let u = lo;
    for (const [index, id] of street.entries()) {
      const home = !id, station = index === 0;
      const size = (station ? 22 : home ? 12 : 17) + extra;
      const si = station ? SERVICES.findIndex(s => s.id === id) : -1;
      const pi = !home && !station ? PROPERTIES.findIndex(p => p.id === id) : -1;
      const shop = PROPERTIES[pi], office = SERVICES[si];
      const name = home ? spec.name + ' Cottage ' + (index - offices.length + 1) : (office ?? shop).name + ', ' + spec.name;
      const l: Lot = { id: city.lots.length, rect: f.at(u, u + size, 0, 28), block: lot.block,
        zone: lot.zone, front: lot.front, use: home ? 'yard' : 'building', name };
      const b = l.building = { lot: l.id, rect: f.at(u + 1.5, u + size - 1.5, home ? 7 : 9, home ? 17 : 22),
        kind: home ? 'house' as const : 'block' as const, windows: 2, h: home ? 5 : 5.6,
        roof: index % 2 ? '#744b3d' : '#424e50', wall: ZONES[l.zone].wall[index % ZONES[l.zone].wall.length],
        sign: office?.sign ?? shop?.signColor };
      const { door, pad } = frontPoints(l);
      l.door = door;
      const place: Place = { id: -1, lot: l.id, verb: 'building', spec: -1, ...door, name };
      if (!home) {
        l.pad = pad;
        const list = station ? city.services : city.properties;
        Object.assign(place, { id: list.length, verb: station ? office.verb : shop.kind, spec: station ? si : pi, pad });
        if (station) l.service = si;
        else { l.property = pi; l.propertyId = place.id; }
        list.push(place);
      }
      city.lots.push(l);
      city.blocks[l.block].lots.unshift(l.id);
      const bi = city.buildings.push(b) - 1;
      const interior = buildInterior(place, pi >= 0, bi, l, home ? 'home' : (office ?? shop).interior!, city.seed);
      if (interior) {
        city.interiors.push(interior);
        place.counter = { x: interior.counter.x, y: interior.counter.y };
        if (interior.bench) place.bench = { x: interior.bench.x, y: interior.bench.y };
        if (interior.desk) place.desk = { x: interior.desk.x, y: interior.desk.y };
      }
      u += size;
    }
  }
  if (clear.length) city.trees = city.trees.filter(t => !clear.some(r => rectContains(r, t.x, t.y, 1)));
}
