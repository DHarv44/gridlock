// Headless checks of the speedway's site (docs/SPEEDWAY.md; world/circuit.ts, circuitTrack.ts;
// universes/bayhaven/speedway.ts): it's laid out on the plot kept for it, the same every time; its
// courses are closed loops of about the right length inside the plot, with nothing colliding on
// them; the race office is a walk-in place on the site's building; the turns are banked (and the
// straights flat), and a car turns tighter on the banking; and adding it moved no index a save keeps.
// `npx tsx scripts/speedway.ts [seed]`
import { RESERVES, RULES, SERVICES, VEHICLES, vehicleIndex } from '../src/shared/packs';
import { generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';
import type { Block, Lot } from '../src/shared/world/cityTypes';
import { circuitLift, circuitSpec, toWorld } from '../src/shared/world/circuit';
import { type Body, type Controls, stepVehicle } from '../src/shared/sim/physics';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

const seed = Number(process.argv[2] ?? RULES.citySeed);
const city = generateCity(seed);
const statics = new StaticWorld(city);
const sites = city.circuits ?? [];
check(sites.length === 1 && SERVICES[sites[0].service].id === 'speedway', `the speedway is laid out on its plot (${sites.length} site)`);
check(JSON.stringify(generateCity(seed).circuits) === JSON.stringify(city.circuits), 'the same every time (server and clients agree)');
const site = sites[0];

if (site) {
  const spec = circuitSpec(site), o = spec.oval;
  // The courses: closed, about as long as planned, inside the plot.
  const plot = city.blocks[city.lots[site.lot].block].rect;
  for (const c of site.courses) {
    const [a, z] = [c.pts[0], c.pts[c.pts.length - 1]];
    const closed = Math.hypot(a[0] - z[0], a[1] - z[1]) < 8;
    const inside = c.pts.every(([u, w]) => { const [x, y] = toWorld(site, u, w); return x > plot.x0 + 6 && x < plot.x1 - 6 && y > plot.y0 + 6 && y < plot.y1 - 6; });
    const [lo, hi] = c.kind === 'stock' ? [1700, 1800] : [1500, 2500];
    check(closed && inside && c.length > lo && c.length < hi, `${c.name}: a closed ${c.kind} loop of ${Math.round(c.length)} m inside the plot`);
    // Nothing to hit along it: its middle and both sides, a car's width in from the edges.
    let hits = 0;
    const n = c.pts.length;
    c.pts.forEach((p, i) => {
      const q = c.pts[(i + 1) % n], du = q[0] - p[0], dw = q[1] - p[1], l = Math.hypot(du, dw) || 1;
      for (const off of [0, -(c.width / 2 - 1.8), c.width / 2 - 1.8]) {
        const [x, y] = toWorld(site, p[0] + (dw / l) * off, p[1] - (du / l) * off);
        if (statics.resolveCircle({ x, y }, 1, 0)) hits++;
      }
    });
    check(hits === 0, `${c.name}: nothing colliding on it (${hits} spots blocked)`);
  }
  const tires = city.obstacles.filter((ob) => ob.color === spec.tires.color).length;
  check(tires >= 4, `tire barriers outside the road courses' sharp corners (${tires})`);

  // The race office: the service's building, walk-in.
  const k = city.interiors.findIndex((i) => !i.property && SERVICES[i.place.spec]?.circuit);
  const office = city.interiors[k];
  check(!!office && office.place.lot === site.lot && SERVICES[office.place.spec].verb === 'raceway',
    `the race office is a walk-in place on the site's building (${office ? (city.services[office.place.id] as { name?: string })?.name ?? '' : 'none'})`);
  const names = city.lots.filter((l) => l.campus === site.service || l.id === site.lot).map((l) => city.lots[l.id].building ? 'b' : '-').join('');
  check(names.length >= 5, `its buildings on their own lots: office, pit garages, three grandstands (${names})`);

  // Banking: up in the turns (out at the apex), flat down the straights' middles.
  const turn = o.straight / 2 + o.radius;
  const bank = (u: number, w: number) => { const [x, y] = toWorld(site, u, w); return statics.bankAt(x, y); };
  const lift = (u: number, w: number) => { const [x, y] = toWorld(site, u, w); return circuitLift(sites, x, y); };
  check(bank(-turn, 0) > 0.99 && bank(turn, 0) > 0.99 && bank(0, o.radius) === 0 && bank(0, -o.radius) === 0 && bank(0, 0) === 0,
    'banked through the turns, flat down the straights and in the infield');
  check(lift(-turn - o.width / 2 + 1, 0) > lift(-turn, 0) && lift(-turn, 0) > lift(-turn + o.width / 2 - 1, 0) && lift(0, o.radius) === 0,
    `the turns rise toward the wall (${lift(-turn - o.width / 2 + 1, 0).toFixed(1)} m at the top), the straights lie flat`);

  // A car at speed turns tighter on the banking than on the flat.
  const car = VEHICLES[vehicleIndex('sedan')];
  const ctl = { mx: 0, my: 0, throttle: 0.6, steer: 1, handbrake: false, sprint: false, up: false, down: false } as Controls;
  const turnOn = (b: number) => {
    const world = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null, bankAt: () => b } as unknown as StaticWorld;
    const body: Body = { x: 0, y: 0, angle: 0, vx: 30, vy: 0, av: 0, alt: 0 };
    for (let s = 0; s < 45; s++) stepVehicle(body, car, ctl, 1 / 30, world, true);
    return Math.abs(body.angle);
  };
  const flat = turnOn(0), banked = turnOn(1);
  check(banked > flat * 1.1, `a car at speed turns tighter on the banking (${(banked * 57.3).toFixed(0)}° against ${(flat * 57.3).toFixed(0)}° in 1.5 s)`);
}

{
  // Adding the speedway moved nothing (saves keep indexes): the town generated without it is, array
  // by array, the start of the one with it. The one change is the plot's own lot, kept for it
  // before: it's the race office's lot now.
  const i = SERVICES.findIndex((s) => s.circuit);
  const later = SERVICES.splice(i + 1);
  const [spec] = SERVICES.splice(i, 1);
  const before = generateCity(seed) as unknown as Record<string, unknown>;
  SERVICES.push(spec);
  const withIt = later.length ? generateCity(seed) : city;
  SERVICES.push(...later);
  const after = withIt as unknown as Record<string, unknown>;
  const plot = (before.lots as Lot[]).find((l) => l.reserve !== undefined && RESERVES[l.reserve].id === spec.circuit!.reserve);
  const moved: string[] = [];
  let kept = 0;
  for (const [key, a] of Object.entries(before)) {
    if (!Array.isArray(a)) continue;
    const b = after[key] as unknown[];
    if (!Array.isArray(b) || b.length < a.length) { moved.push(`${key} shorter`); continue; }
    a.forEach((e, n) => {
      if (plot && ((key === 'lots' && n === plot.id) || (key === 'blocks' && n === plot.block))) return;
      if (JSON.stringify(e) === JSON.stringify(b[n])) kept++;
      else if (moved.length < 5) moved.push(`${key}[${n}]`);
    });
  }
  const pb = plot && (before.blocks as Block[])[plot.block], ab = plot && withIt.blocks[plot.block];
  check(!!plot && !before.circuits && (before.services as unknown[]).length === withIt.services.length - 1 && !moved.length,
    `every lot, parking spot, building, prop, camp and place there was keeps its index (${kept} the same${moved.length ? `; moved: ${moved.join(' ')}` : ''})`);
  check(!!plot && site?.lot === plot.id && withIt.lots[plot.id].campus === i && JSON.stringify(ab!.lots.slice(0, pb!.lots.length)) === JSON.stringify(pb!.lots),
    'the plot\'s own lot is the race office\'s now; the speedway\'s other lots come after every other');
}

console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
