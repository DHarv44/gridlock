// Headless checks of the fishing harbour (world/harbour.ts, harbourLots.ts): Bayhaven's harbour zone
// gets its wharf, piers, breakwater and boatyard off the quay, inside the sea margin; the decks are dry
// and the basin between them is water a boat can use; the quay's rail opens onto the wharf; every
// premises the pack lists is laid out, the properties that trade from them take their own lots and
// nothing else does; the boats' berths lie alongside the piers, afloat.
// `npx tsx scripts/harbour.ts [seed]`
import { FIRMS, PEDS, PROFESSIONS, RULES, VEHICLES, ZONES, PROPERTIES } from '../src/shared/packs';
import { harbourCrew } from '../src/shared/world/harbourCrew';
import { CityMap, generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';
import { MAP_SIZE } from '../src/shared/world/cityTypes';
import { harbourDecks, WHARF_D } from '../src/shared/world/harbour';
import { markets } from '../src/shared/world/fishMarket';
import { DOCK_DEPTH, moorings } from '../src/shared/world/moorings';
import { afloat } from '../src/shared/sim/boat';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const mid = (r: { x0: number; y0: number; x1: number; y1: number }) => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });

const seed = Number(process.argv[2] ?? RULES.citySeed);
const city = generateCity(seed);
const map = new CityMap(city);
const statics = new StaticWorld(city);
const hs = city.harbours ?? [];
check(hs.length === 1, `one harbour (${hs.map((h) => `${h.shore} ${Math.round(h.a)}..${Math.round(h.b)}, ${h.piers.length} piers`).join('; ')})`);
for (const h of hs) {
  const decks = [h.wharf, h.hard, h.slip, ...h.piers, ...h.mole];
  check(decks.every((r) => r.x0 >= 0 && r.y0 >= 0 && r.x1 <= MAP_SIZE && r.y1 <= MAP_SIZE), 'inside the map');
  check(decks.every((r) => { const c = mid(r); return !map.isWater(c.x, c.y) && !statics.boatWater(c.x, c.y); }), 'every deck is dry ground');
  // The basin: between the piers, off the wharf's face, is water.
  const across = h.shore === 'n' || h.shore === 's', sea = h.shore === 'n' || h.shore === 'w' ? -1 : 1;
  const at = (t: number, d: number) => across ? { x: t, y: h.quay + sea * d } : { x: h.quay + sea * d, y: t };
  const p0 = mid(h.piers[0]), p1 = mid(h.piers[1] ?? h.piers[0]);
  const tm = across ? (p0.x + p1.x) / 2 : (p0.y + p1.y) / 2;
  const basin = at(tm, WHARF_D + 8);
  check(map.isWater(basin.x, basin.y) && statics.boatWater(basin.x, basin.y), 'the basin between the piers is water');
  // The quay's rail opens onto the wharf: walk off the promenade onto it.
  const w = mid(h.wharf), on = at(across ? w.x : w.y, 3), back = at(across ? w.x : w.y, -1.5);
  let blocked = false;
  for (let s = 0; s <= 1; s += 0.05) if (statics.resolveCircle({ x: back.x + (on.x - back.x) * s, y: back.y + (on.y - back.y) * s }, 0.35)) blocked = true;
  check(!blocked, 'you walk from the promenade onto the wharf');
  check(city.obstacles.some((o) => o.kind === 'harbour' && !o.obb), 'the light stands on the breakwater');
  check(city.obstacles.filter((o) => o.kind === 'harbour' && o.obb).length > 40, 'armour stones along the breakwater');
}

// The premises: every one the zone lists, as many as it asks for.
for (const z of ZONES) {
  if (z.layout !== 'harbour') continue;
  const zi = ZONES.indexOf(z);
  const lots = city.lots.filter((l) => l.zone === zi && l.premises !== undefined);
  for (const id of new Set((z.premises ?? []).map((p) => p.id))) {
    const want = (z.premises ?? []).filter((p) => p.id === id).reduce((n, p) => n + p.count, 0);
    const got = lots.filter((l) => z.premises![l.premises!].id === id && l.building).length;
    check(got === want, `${id}: ${got} of ${want} laid out with a building`);
  }
  check(city.lots.filter((l) => l.zone === zi && l.harbour === 'quay').every((l) => l.front === -1 || l.front === city.lots.find((q) => q.zone === zi && q.harbour === 'quay')!.front), 'the quay row faces the water');
}
for (const p of PROPERTIES.filter((s) => s.premises)) {
  const pi = PROPERTIES.indexOf(p);
  const lot = city.lots.find((l) => l.property === pi);
  check(!!lot && ZONES[lot.zone].premises?.[lot.premises!]?.id === p.premises, `${p.id} trades from its own premises`);
}
check(city.lots.every((l) => l.premises === undefined || l.service === undefined), 'no service takes a premises lot');

// Berths alongside the piers, a boat afloat at each.
const berths = moorings(city).filter((m) => m.berth);
check(berths.length >= hs.reduce((n, h) => n + h.piers.length * 2, 0), `${berths.length} berths`);
// The harbour's working boats lie there (systems/moorings.ts); the biggest of them must float at each.
const fleet = VEHICLES.filter((v) => v.roles.includes('fishing'));
check(fleet.length > 0, `the pack has working boats (${fleet.map((v) => v.id).join(', ')})`);
const boat = [...fleet, ...VEHICLES.filter((v) => v.roles.includes('moored'))].sort((a, b) => b.length * b.width - a.length * a.width)[0];
check(berths.every((m) => {
  const off = DOCK_DEPTH + boat.width / 2 + 0.5;
  return !map.isWater(m.x - m.nx, m.y - m.ny) && afloat({ x: m.x + m.nx * off, y: m.y + m.ny * off, angle: m.angle, vx: 0, vy: 0, av: 0, alt: 0 }, boat, statics);
}), `a ${boat.id} is afloat at every berth, dry deck beside it`);
// Nothing stacked on the wharf stands in a berth's way, or off the deck.
const decks = harbourDecks(city), onDeck = (x: number, y: number) => decks.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1);
const stacks = city.obstacles.filter((o) => o.kind === 'harbour' && !o.obb && o.h < 2 && onDeck((o.rect.x0 + o.rect.x1) / 2, (o.rect.y0 + o.rect.y1) / 2));
check(stacks.length > 0 && stacks.every((o) => !map.isWater((o.rect.x0 + o.rect.x1) / 2, (o.rect.y0 + o.rect.y1) / 2)), `${stacks.length} stacks of boxes and pots stand on the wharf`);

// The market (world/fishMarket.ts): its stalls out front, solid; the keepers and buyers stand clear of
// everything; the vans on the wharf, clear of the stacks, nose to tail.
for (const m of markets(city)) {
  check(m.stalls.length === m.spec.stalls && m.stalls.every((s) => !map.isWater(s.x, s.y) && !map.onRoad(s.x, s.y)), `${m.front.spec.id}: ${m.stalls.length} stalls out front, off the road`);
  check(m.stalls.every((s) => !!statics.resolveCircle({ x: s.x, y: s.y }, 0.3)), 'the stalls are solid');
  const van = VEHICLES.find((v) => v.id === m.spec.vans[0].id)!;
  check(m.vans.length === m.spec.vanCount && m.vans.every((v) => onDeck(v.x, v.y) && !statics.resolveCircle({ x: v.x, y: v.y }, van.width / 2)), `${m.vans.length} vans drawn up on the wharf, clear of the stacks`);
}

// Its people (PremisesSpec.staff; world/harbourCrew.ts, bayhaven/harbourWork.ts): every trade the
// premises name is a profession with its own dress and shifts, each post has a spot with room to
// stand on dry ground, and each premises' trades inside, and a firm, are its own.
const harbourZones = ZONES.filter((z) => z.layout === 'harbour');
const staffed = harbourZones.flatMap((z) => (z.premises ?? []).flatMap((p) => p.staff ?? []));
check(staffed.every((s) => { const p = PROFESSIONS.find((q) => q.id === s.profession); return !!p?.shifts && PEDS.some((a) => a.id === p.arch); }), `${new Set(staffed.map((s) => s.profession)).size} outdoor trades, each dressed and on shifts`);
const crew = harbourCrew(city);
const wanted = city.lots.reduce((n, l) => n + (l.premises === undefined || !l.building ? 0 : (ZONES[l.zone].premises?.[l.premises]?.staff ?? []).reduce((a, s) => a + s.count, 0)), 0);
check(crew.length === wanted, `${crew.length} of ${wanted} harbour posts placed`);
const cramped = crew.filter((c) => map.isWater(c.x, c.y) || !!statics.resolveCircle({ x: c.x, y: c.y }, 0.3));
check(!cramped.length, `every post has room to stand${cramped.length ? ': not ' + cramped.map((c) => c.profession + '/' + c.n).join(', ') : ''}`);
for (const id of new Set(harbourZones.flatMap((z) => (z.premises ?? []).map((p) => p.id)))) {
  const tag = 'premises:' + id;
  if (PROPERTIES.some((p) => p.premises === id)) continue; // a shop's: its counter's trade
  check(PROFESSIONS.some((p) => p.at?.includes(tag)) && FIRMS.some((f) => f.at.includes(tag)), `${id}: its own trades inside and its own firm`);
}

console.log(failed ?`${failed} check(s) failed` : 'all ok');
process.exit(failed ? 1 : 0);
