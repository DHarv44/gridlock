// Headless check of the homeless camps under the L (world/camps.ts, game/campCensus.ts,
// game/campLife.ts): where they are, who lives in them (census residents of no fixed address), and
// their days: bedded down in camp at night, out up the alley in the morning, back down it at night.
// `npx tsx scripts/camps.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-camps-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { CAMPS, RULES } = await import('../src/shared/packs');
const { campSolid } = await import('../src/shared/world/campProps');
const { viaductExtent } = await import('../src/shared/world/railgen');
const { homeless } = await import('../src/server/game/campCensus');
const { canWork } = await import('../src/server/game/census');
const { inspectEntity } = await import('../src/server/game/inspection');
const { activity } = await import('../src/server/game/activity');
const { shownName } = await import('../src/server/game/professions');
const { killPed } = await import('../src/server/game/combat/damage');
type CampLife = import('../src/server/game/campLife').CampLife;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('CAMPS', RULES.citySeed);
room.stop();
const joined = room.join('Watcher', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world, census = room.census, city = w.city;
const life = (room as unknown as { pop: { camps: CampLife } }).pop.camps;
const me = w.peds.get(pl.pid)!;
const tick = (s: number) => { for (let k = 0; k < s * 30; k++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); } };

// 1. Where they are: under the viaduct, clear of the stations, lots of their own.
const camps = city.camps ?? [];
const r = city.railway!;
const { a0, a1 } = viaductExtent(r);
const along = (p: { x: number; y: number }) => (r.axis === 'v' ? p.y : p.x), across = (p: { x: number; y: number }) => (r.axis === 'v' ? p.x : p.y);
check(camps.length > 0, `the city has camps under the L (${camps.length})`);
check(camps.every((c) => c.spots.every((s) => along(s) > a0 && along(s) < a1 && Math.abs(across(s) - r.pos) < r.width / 2)), 'every spot under the viaduct, in its corridor');
check(camps.every((c) => r.stations.every((st) => c.spots.every((s) => Math.abs(along(s) - st.a) > st.half + 6))), 'none by a station');
check(camps.every((c) => { const l = city.lots[c.lot]; return l.use === 'camp' && !!city.blocks[l.block] && !city.blocks[l.block].lots.includes(l.id); }),
  'each a camp lot with a real block, not one of the block\'s lots');
check(camps.every((c) => c.spots.every((s) => !w.statics.resolveCircle({ x: s.x, y: s.y }, 0.4) && !w.map.isWater(s.x, s.y))), 'every spot clear to stand on');

// 1b. What stands in them (world/campProps.ts): a shelter behind each spot, a barrel, all in the
// corridor, the middle clear, and the solid ones solid.
const specOf = (c: (typeof camps)[number], p: (typeof camps)[number]['props'][number]) => CAMPS[c.kind].props![p.p];
check(camps.every((c) => c.props.filter((p) => specOf(c, p).role === 'shelter').length === c.spots.length), 'a shelter at every spot');
check(camps.every((c) => c.props.filter((p) => specOf(c, p).role === 'fire').length === 1), 'a burn barrel in each');
check(camps.every((c) => c.props.every((p) => Math.abs(across(p) - r.pos) + (r.axis === 'v' ? p.hx : p.hy) <= r.width / 2 + 1e-6)), 'everything inside the corridor');
const solid = camps.flatMap((c) => c.props.map((p) => campSolid(c, p)).filter((s) => !!s));
const blocked = (x: number, y: number, rad: number) => solid.some((s) => ('r' in s ? Math.hypot(x - s.x, y - s.y) < s.r + rad
  : x > s.x0 - rad && x < s.x1 + rad && y > s.y0 - rad && y < s.y1 + rad));
check(camps.every((c) => c.spots.every((s) => !blocked(s.x, s.y, 0.4))), 'nothing on anyone\'s spot');
check(camps.every((c) => c.spots.every((s) => {
  // From the middle of the alley, straight out to the spot.
  for (let t = 0; t <= 1; t += 0.1) { const x = r.axis === 'v' ? r.pos + (s.x - r.pos) * t : s.x, y = r.axis === 'v' ? s.y : r.pos + (s.y - r.pos) * t; if (blocked(x, y, 0.35)) return false; }
  return true;
})), 'a clear way from the middle of the alley to each spot');
check(camps.every((c) => { const sh = c.props.find((p) => specOf(c, p).solid && specOf(c, p).role === 'shelter'); return !sh || !!w.statics.resolveCircle({ x: sh.x, y: sh.y }, 0.3); }), 'shelters are solid');
const kinds = new Map<string, number>();
for (const c of camps) for (const p of c.props) kinds.set(specOf(c, p).id, (kinds.get(specOf(c, p).id) ?? 0) + 1);
console.log('     ', [...kinds].map(([k, n]) => `${k} ${n}`).join(', '));

// 2. Who lives there: census residents of no fixed address.
const people = census.residents.filter((p) => homeless(p));
const lots = new Set(camps.map((c) => c.lot));
check(people.length > 0 && people.every((p) => lots.has(census.households[p.household - 1].lot)), `${people.length} people live in them, each in a camp`);
check(people.every((p) => !p.job && !canWork(p) && p.haunt === null && p.outings === null), 'no jobs, no haunts or outings');
const women = people.filter((p) => p.identity?.gender === 'female');
check(people.every((p) => p.archetype === (p.identity?.gender === 'female' ? 'bum_woman' : 'bum')), `dressed for living rough (${women.length} women, ${people.length - women.length} men)`);
const units = new Set(people.map((p) => census.households[p.household - 1].lot + ':' + census.households[p.household - 1].unit));
check(units.size === people.length, 'one to a spot');
check(!(room.housing?.homes() ?? []).some((h) => lots.has(h.lot)), 'no camp spot is on the housing market');

// 3. At night they're in camp, bedded down at their spots.
const camp = camps.reduce((a, b) => (people.filter((p) => census.households[p.household - 1].lot === b.lot).length >
  people.filter((p) => census.households[p.household - 1].lot === a.lot).length ? b : a));
const mine = people.filter((p) => census.households[p.household - 1].lot === camp.lot);
const cx = (camp.rect.x0 + camp.rect.x1) / 2, cy = (camp.rect.y0 + camp.rect.y1) / 2;
me.body.x = camp.mouth.x + (r.axis === 'v' ? 0 : 0); me.body.y = camp.mouth.y;
// Stand in the street at the camp's mouth, a little out.
if (r.axis === 'v') me.body.y += camp.mouth.y < cy ? -12 : 12; else me.body.x += camp.mouth.x < cx ? -12 : 12;
w.gameMinutes = 23 * 60 + 30;
tick(3);
const seen = () => mine.map((p) => [p, w.peds.get((room as unknown as { pop: { residents: { live(r: unknown): { id: number } | undefined } } }).pop.residents.live(p)?.id ?? 0)] as const);
const night = seen().filter(([p]) => life.inCamp(p, w.gameMinutes));
check(night.length === mine.length && night.every(([, ped]) => !!ped), `at half eleven all ${mine.length} of this camp are home`);
check(night.every(([p, ped]) => { const s = life.spot(p)!; return Math.hypot(ped!.body.x - s.x, ped!.body.y - s.y) < 1.6; }), 'each at their spot');
// Bedded down; one may be up peeing against the wall behind (behaviour vagrant: relief.ts).
const PEEING = 'Peeing on a wall';
const one = night.map(([, ped]) => ped!).find((ped) => activity(w, ped) !== PEEING) ?? night[0][1]!;
check(night.every(([, ped]) => [PEEING, 'Bedded down for the night'].includes(activity(w, ped!))) && activity(w, one) === 'Bedded down for the night',
  `bedded down (${activity(w, one)})`);
check(shownName(one.npcName!, one.resident) === one.npcName + ' · No fixed address', `shown as "${shownName(one.npcName!, one.resident)}"`);
const card = inspectEntity(w, census, one.id);
console.log('     ', JSON.stringify(card?.rows.filter(([k]) => ['Job', 'Home', 'Activity'].includes(k))));

// 4. In the morning those who go out head up the alley to the street; the rest stay.
w.gameMinutes = 11 * 60;
tick(40);
const day = seen();
const stayers = day.filter(([p]) => life.inCamp(p, w.gameMinutes)), leavers = day.filter(([p]) => !life.inCamp(p, w.gameMinutes));
check(leavers.length > 0, `${leavers.length} go out for the day, ${stayers.length} stay`);
check(stayers.every(([p, ped]) => { const s = life.spot(p)!; return !!ped && Math.hypot(ped.body.x - s.x, ped.body.y - s.y) < 1.6 && ['Hanging around the camp', PEEING].includes(activity(w, ped)); }),
  'those who stay hang around the camp');
// Out of camp: not settled at their spot any more (one whose spot is by the mouth may wander near it).
const gone = leavers.filter(([p, ped]) => { const s = life.spot(p)!; return !ped || (ped.ai?.task !== 'stand' && Math.hypot(ped.body.x - s.x, ped.body.y - s.y) > 3); });
check(gone.length === leavers.length, `the others have left their spots (${gone.length} of ${leavers.length})`);

// 5. At night one out in the street walks back down the alley to their spot.
const back = leavers.find(([, ped]) => !!ped && !ped.dead);
if (back) {
  const [p, ped] = back;
  w.gameMinutes = 23 * 60 + 30;
  let t = 0;
  const s = life.spot(p)!;
  while (t < 120 && Math.hypot(ped!.body.x - s.x, ped!.body.y - s.y) > 1.6) { tick(1); t++; }
  tick(2); // the last steps, and settled in
  check(Math.hypot(ped!.body.x - s.x, ped!.body.y - s.y) <= 1.6 && ped!.ai!.task === 'stand', `${ped!.npcName} walks home to his spot (${t} s)`);
} else check(false, 'someone out to walk home');

// 6. Gone from sight and back: the same people, once each, at their spots.
me.body.x += r.axis === 'v' ? 600 : 0; me.body.y += r.axis === 'v' ? 0 : 600;
tick(4);
check(seen().every(([, ped]) => !ped), 'they\'re gone when nobody\'s near');
me.body.x -= r.axis === 'v' ? 600 : 0; me.body.y -= r.axis === 'v' ? 0 : 600;
tick(3);
const again = seen();
check(again.every(([, ped]) => !!ped), 'and back at their spots when someone comes');
const bound = [...w.peds.values()].filter((p) => p.resident && mine.includes(p.resident));
check(bound.length === mine.length, `each of them once (${bound.length})`);

// 7. Someone killed stays dead: nobody stands in for them.
const victim = again[0][1]!;
killPed(w, victim, null);
tick(2);
me.body.x += r.axis === 'v' ? 600 : 0; me.body.y += r.axis === 'v' ? 0 : 600;
tick(4);
me.body.x -= r.axis === 'v' ? 600 : 0; me.body.y -= r.axis === 'v' ? 0 : 600;
tick(3);
check(!!again[0][0].deceased && !seen()[0][1], 'one killed isn\'t back');

console.log(failures ? `${failures} check(s) failed` : 'all camp checks passed');
process.exit(failures ? 1 : 0);
