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
const { bedHeightAt, campBed, campSolid } = await import('../src/shared/world/campProps');
const { viaductExtent } = await import('../src/shared/world/railgen');
const { homeless } = await import('../src/server/game/campCensus');
const { canWork } = await import('../src/server/game/census');
const { inspectEntity } = await import('../src/server/game/inspection');
const { activity } = await import('../src/server/game/activity');
const { shownName } = await import('../src/server/game/professions');
const { killPed } = await import('../src/server/game/combat/damage');
const { pedFlags } = await import('../src/server/game/systems/snapshot');
const { PF } = await import('../src/shared/protocol');
const { setTask } = await import('../src/server/game/ai/tasks');
const { deterministic } = await import('../src/server/game/determinism');
type CampLife = import('../src/server/game/campLife').CampLife;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// Walkers' detour searches and the residents' sweeps run on time budgets: fixed work per tick, so
// the camp's people come and go the same way every run (game/determinism.ts), however busy the machine.
deterministic();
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
// The way winding down each camp (world/campGround.ts): clear of everything solid (its things, the
// viaduct's columns) from the street in to the far end, and on out to every spot.
const clearLine = (p: { x: number; y: number }, q: { x: number; y: number }) => {
  const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 0.2);
  for (let i = 0; i <= n; i++) if (w.statics.resolveCircle({ x: p.x + (q.x - p.x) * i / n, y: p.y + (q.y - p.y) * i / n }, 0.35)) return false;
  return true;
};
check(camps.every((c) => clearLine(c.mouth, c.way[0]) && c.way.every((q, i) => !i || clearLine(c.way[i - 1], q))), 'a clear way down each camp from the street');
check(camps.every((c) => c.spots.every((s) => clearLine(s, c.way[s.join]))), 'and out from it to every spot');
// Not two rows along the walls: some shelters stand well out in the alley.
const shelters = camps.flatMap((c) => c.props.filter((p) => specOf(c, p).role === 'shelter'));
const wellOut = shelters.filter((p) => Math.abs(across(p) - r.pos) + (r.axis === 'v' ? p.hx : p.hy) < r.width / 2 - 1.5);
check(wellOut.length >= shelters.length * 0.25, `shelters out in the alley as well as by the walls (${wellOut.length} of ${shelters.length})`);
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
const SAYS = CAMPS[camp.kind].says;
const cx = (camp.rect.x0 + camp.rect.x1) / 2, cy = (camp.rect.y0 + camp.rect.y1) / 2;
me.body.x = camp.mouth.x + (r.axis === 'v' ? 0 : 0); me.body.y = camp.mouth.y;
// Stand in the street at the camp's mouth, a little out.
if (r.axis === 'v') me.body.y += camp.mouth.y < cy ? -12 : 12; else me.body.x += camp.mouth.x < cx ? -12 : 12;
w.gameMinutes = 23 * 60 + 30;
tick(3);
const seen = () => mine.map((p) => [p, w.peds.get((room as unknown as { pop: { residents: { live(r: unknown): { id: number } | undefined } } }).pop.residents.live(p)?.id ?? 0)] as const);
const night = seen().filter(([p]) => life.inCamp(p, w.gameMinutes));
check(night.length === mine.length && night.every(([, ped]) => !!ped), `at half eleven all ${mine.length} of this camp are home`);
check(night.every(([p, ped]) => { const s = life.rest(p)!; return Math.hypot(ped!.body.x - s.x, ped!.body.y - s.y) < 1.6; }), 'each where they sleep (at their spot, or on their mattress)');
// Whoever's shelter is a bed (a mattress) sleeps on it, along it; the rest on the ground at their spot.
const onBeds = people.filter((p) => { const c = camps.find((k) => k.lot === census.households[p.household - 1].lot)!; return !!campBed(c, life.spot(p)!); });
check(people.every((p) => { const c = camps.find((k) => k.lot === census.households[p.household - 1].lot)!, s = life.spot(p)!, at = life.rest(p)!, bed = campBed(c, s);
  return bed ? Math.abs(at.x - bed.x) <= bed.hx && Math.abs(at.y - bed.y) <= bed.hy && bedHeightAt(camps, at.x, at.y) > 0 : at.x === s.x && at.y === s.y && bedHeightAt(camps, at.x, at.y) === 0; }),
  `${onBeds.length} sleep on their mattresses, the rest on the ground at their spots`);
// Bedded down; one may be up peeing against the wall behind (behaviour vagrant: relief.ts).
const PEEING = 'Peeing on a wall';
const one = night.map(([, ped]) => ped!).find((ped) => activity(w, ped) !== PEEING) ?? night[0][1]!;
check(night.every(([, ped]) => [PEEING, SAYS.bedded].includes(activity(w, ped!))) && activity(w, one) === SAYS.bedded,
  `bedded down (${activity(w, one)})`);
check(!!(pedFlags(one) & PF.lie) && !(pedFlags(one) & PF.sit), 'lying down asleep, not standing (PF.lie)');
check(shownName(one.npcName!, one.resident) === one.npcName + ' · No fixed address', `shown as "${shownName(one.npcName!, one.resident)}"`);
const card = inspectEntity(w, census, one.id);
console.log('     ', JSON.stringify(card?.rows.filter(([k]) => ['Job', 'Home', 'Activity'].includes(k))));
const home = card?.rows.find(([k]) => k === 'Home')?.[1] ?? '';
check(home.startsWith(CAMPS[camp.kind].name) && !/Lot \d/.test(home), `their home reads as the camp, no lot number ("${home}")`);

// 4. In the morning those who go out head up the alley to the street; the rest stay.
w.gameMinutes = 11 * 60;
tick(40);
const day = seen();
const stayers = day.filter(([p]) => life.inCamp(p, w.gameMinutes)), leavers = day.filter(([p]) => !life.inCamp(p, w.gameMinutes));
check(leavers.length > 0, `${leavers.length} go out for the day, ${stayers.length} stay`);
// At their spot, or a few steps off it peeing against the wall behind.
const about = (ped: { body: { x: number; y: number } } & Parameters<typeof activity>[1], s: { x: number; y: number }) => {
  const d = Math.hypot(ped.body.x - s.x, ped.body.y - s.y), a = activity(w, ped);
  return (a === SAYS.about && d < 1.6) || (a === PEEING && d <= 4);
};
check(stayers.every(([p, ped]) => !!ped && about(ped, life.spot(p)!)), 'those who stay hang around the camp');
check(stayers.every(([, ped]) => !(pedFlags(ped!) & PF.lie)), 'and up by day');
// Out of camp: not settled at their spot any more (one whose spot is by the mouth may wander near it).
// (Some way off it and not posted there: wandering, or still walking out to the mouth.)
const gone = leavers.filter(([p, ped]) => { const s = life.spot(p)!; return !ped || (Math.hypot(ped.body.x - s.x, ped.body.y - s.y) > 3 && ![SAYS.about, SAYS.bedded].includes(activity(w, ped))); });
const stuck = leavers.filter((l) => !gone.includes(l)).map(([p, ped]) => `${ped!.ai?.task} ${activity(w, ped!)} ${Math.hypot(ped!.body.x - life.spot(p)!.x, ped!.body.y - life.spot(p)!.y).toFixed(1)} m`);
check(gone.length === leavers.length, `the others have left their spots (${gone.length} of ${leavers.length}${stuck.length ? ": " + stuck.join("; ") : ""})`);
// Out of the mouth they go off along the cross street, not back down the alley through the camp.
tick(25);
const inAlley = (q: { x: number; y: number }) => q.x > camp.rect.x0 + 1 && q.x < camp.rect.x1 - 1 && q.y > camp.rect.y0 + 1 && q.y < camp.rect.y1 - 1;
const backThrough = leavers.filter(([, ped]) => !!ped && !ped.dead && w.peds.get(ped.id) === ped && ped.ai?.task === 'wander' && inAlley(ped.body));
check(!backThrough.length, `nobody heads back down through the camp to leave (${backThrough.length})`);

// Who's at their spot, home and settled, now (whichever ped is them: one may have come home unseen).
const pool = (room as unknown as { pop: { residents: { live(r: unknown): { id: number } | undefined } } }).pop.residents;
const settled = (p: (typeof mine)[number]) => {
  const ped = w.peds.get(pool.live(p)?.id ?? 0), s = life.rest(p)!;
  const d = ped ? Math.hypot(ped.body.x - s.x, ped.body.y - s.y) : Infinity;
  // At their spot; or up from it peeing against the wall behind.
  return !!ped && ((ped.ai?.task === 'stand' && d <= 1.6) || (activity(w, ped) === PEEING && d <= 4));
};
/** Their hour back (minutes of the day). */
const hourBack = (p: (typeof mine)[number]) => { let m = 12 * 60; while (m < 24 * 60 && !life.inCamp(p, m)) m++; return m; };

// 5. In the evening they set off in time to be home at their hour, not hours after it.
const out = leavers.filter(([, ped]) => !!ped && !ped.dead && w.peds.get(ped.id) === ped);
if (out.length) {
  const [p] = out[0], due = hourBack(p);
  w.gameMinutes = due - 90;
  let t = 0;
  const trail: string[] = [];
  while (t < 140 && !settled(p)) {
    tick(1); t++;
    const ped = w.peds.get(pool.live(p)?.id ?? 0), s = life.rest(p)!;
    if (t % 10 === 0) trail.push(ped ? `${t}s ${ped.ai?.task} ${activity(w, ped)} ${Math.hypot(ped.body.x - s.x, ped.body.y - s.y).toFixed(0)} m` : `${t}s unseen`);
  }
  const at = w.gameMinutes, home = settled(p) && at <= due + 30;
  check(home, `resident ${p.id} is home by their hour (${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')}, due ${Math.floor(due / 60)}:${String(due % 60).padStart(2, '0')})${home ? '' : ': ' + trail.join('; ')}`);
} else check(false, 'someone out to walk home');

// 5b. One out in the street off the alley's mouth sets off home when due, and keeps going all the
// way, never turning back out: their walk's estimate shrinks faster than the clock runs as they near
// home (by the streets it's taken as longer than straight), so later in the walk they're no longer
// "due" by it (here: the clock an hour back once they're on their way).
w.gameMinutes = 13 * 60;
tick(3);
const states = (life as unknown as { state: Map<{ id: number }, string> }).state;
const walker = mine.map((p) => [p, w.peds.get(pool.live(p)?.id ?? 0)] as const).find(([p, ped]) => !!ped && !ped.dead && !life.inCamp(p, w.gameMinutes));
if (walker) {
  // Out in the street where the watcher stands, wandering (as drift() lets them out).
  const [p, ped] = walker, s = life.spot(p)!, due = hourBack(p);
  ped!.body.x = me.body.x + 2; ped!.body.y = me.body.y + 2;
  delete ped!.commute; ped!.ai!.post = null; ped!.ai!.block = -1;
  setTask(ped!, 'wander');
  states.set(ped!, 'out');
  const est = (life as unknown as { walk(p: unknown, c: unknown, s: unknown): number }).walk(ped, camp, s);
  w.gameMinutes = due - Math.ceil(est) + 1;
  tick(1);
  const off = states.get(ped!) === 'returning';
  w.gameMinutes = due - Math.ceil(est) - 60;
  const start = Math.hypot(ped!.body.x - s.x, ped!.body.y - s.y);
  let t = 0, turned = 0, was = states.get(ped!);
  while (t < 240 && !settled(p)) {
    for (let k = 0; k < 30; k++) {
      tick(1 / 30);
      const now = states.get(ped!);
      if (was === 'returning' && now !== 'returning' && now !== 'home') turned++;
      was = now;
    }
    t++;
  }
  check(off && settled(p) && t > 10 && !turned, `resident ${p.id} sets off home when due and walks the ${start.toFixed(0)} m to their spot (${t} s), never turning back out (${turned})`);
} else check(false, 'someone out to walk home');

// 6. Gone from sight and back: the same people, once each, at their spots.
w.gameMinutes = 23 * 60 + 30;
me.body.x += r.axis === 'v' ? 600 : 0; me.body.y += r.axis === 'v' ? 0 : 600;
tick(4);
check(seen().every(([, ped]) => !ped), 'they\'re gone when nobody\'s near');
me.body.x -= r.axis === 'v' ? 600 : 0; me.body.y -= r.axis === 'v' ? 0 : 600;
tick(3);
// Traffic can kill a walker during the day. Check every surviving identity and never
// require the population streamer to resurrect a deceased resident.
const returned = seen();
check(returned.every(([p, ped]) => !p.deceased || !ped), 'no deceased resident respawned');
const again = returned.filter(([p]) => !p.deceased);
const missing = again.filter(([, ped]) => !ped).map(([p]) => {
  const s = life.spot(p)!, live = pool.live(p);
  return `${p.id}${live ? ` (live ${live.id}, not in the world)` : ''}${w.statics.resolveCircle({ x: s.x, y: s.y }, 0.4) ? ' spot blocked' : ''}`;
});
check(!missing.length, `and back at their spots when someone comes${missing.length ? `: ${missing.join(', ')} missing, ${w.peds.size} peds` : ''}`);
const bound = [...w.peds.values()].filter((p) => p.resident && mine.includes(p.resident));
check(again.length > 0 && bound.length === again.length && new Set(bound.map(p => p.resident)).size === again.length, `each of them once (${bound.length})`);

// 7. Someone killed stays dead: nobody stands in for them.
const victim = again[0][1]!;
killPed(w, victim, null);
tick(2);
me.body.x += r.axis === 'v' ? 600 : 0; me.body.y += r.axis === 'v' ? 0 : 600;
tick(4);
me.body.x -= r.axis === 'v' ? 600 : 0; me.body.y -= r.axis === 'v' ? 0 : 600;
tick(3);
check(!!again[0][0].deceased && !pool.live(again[0][0]), 'one killed isn\'t back');

console.log(failures ? `${failures} check(s) failed` : 'all camp checks passed');
process.exit(failures ? 1 : 0);
