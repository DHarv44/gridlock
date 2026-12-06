// Headless checks of the airport's airliners (server systems/airliners.ts, airlinerRoutes.ts,
// groundCrew.ts) and its fuel farm (world/airportLots.ts): two on stand at the start with each stand's
// tug and baggage tractor and the farm's fuel trucks; one comes in from beyond the land's edge (farther
// out than anyone's sent it) down a steep glide, lands, rolls out, taxis to a stand and parks nose
// in; the crew work it; it's pushed back onto the taxiway, taxis out, takes off and climbs away past
// the edge again. Nothing on the ground runs into anything. Runs the airliners alone, fast.
// `npx tsx scripts/airliners.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/airliners';
const { Room } = await import('../src/server/room');
const { RULES, VEHICLES } = await import('../src/shared/packs');
const { LAND0, LAND_X1, LAND_Y1 } = await import('../src/shared/world/cityTypes');
const { updateAirliners, airlinerStates } = await import('../src/server/game/systems/airliners');
const { airportFrame, parkCentre } = await import('../src/server/game/systems/airlinerRoutes');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('AIR', RULES.citySeed);
room.stop();
const w = room.world;
const ap = w.city.airports?.[0];
check(!!ap, 'an airport');
if (!ap) process.exit(1);
const fr = airportFrame(ap);

// The fuel farm: its tanks inside the airport, clear of the paving, a fuel truck bay before each.
const tanks = w.city.obstacles.filter((o) => o.kind === 'tank');
const inside = (r: { x0: number; y0: number; x1: number; y1: number }, o: { x0: number; y0: number; x1: number; y1: number }) => o.x0 >= r.x0 && o.x1 <= r.x1 && o.y0 >= r.y0 && o.y1 <= r.y1;
const meets = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
check(tanks.length === 3 && ap.fuel.length === tanks.length, `a fuel farm: ${tanks.length} tanks, ${ap.fuel.length} fuel truck bays`);
check(tanks.every((t) => inside(ap.site, t.rect) && ![ap.apron, ...ap.taxiways, ap.runway].some((r) => meets(r, t.rect))), 'its tanks inside the airport, off the paving');
check(tanks.every((t) => !w.city.buildings.some((b) => meets(b.rect, t.rect))), 'clear of the buildings');

// Run the airport alone: its clock and the airliners, nothing else.
const DT = 1 / 30;
const advance = (s: number, each?: () => void) => {
  for (let i = 0; i < s / DT; i++) { w.time += DT; w.gameMinutes += DT * RULES.gameMinutesPerSecond; updateAirliners(w, DT); each?.(); }
};
w.gameMinutes = 8 * 60;
advance(DT);
const start = airlinerStates(w);
check(start.length === 2 && start.every((s) => s.phase === 'parked'), `two on stand at the start (${start.map((s) => `${s.phase}@${s.stand + 1}`).join(', ')})`);
const parkedOk = start.every((s) => {
  const v = w.vehicles.get(s.vid)!, c = parkCentre(ap.stands[s.stand], v.spec.length);
  return Math.hypot(v.body.x - c.x, v.body.y - c.y) < 0.5 && Math.abs(Math.sin(v.body.angle - ap.stands[s.stand].angle)) < 0.01 && Math.cos(v.body.angle - ap.stands[s.stand].angle) > 0;
});
check(parkedOk, 'parked nose in at their stands');
const crewIds = [...w.vehicles.values()].filter((v) => ['pushback_tug', 'baggage_tractor', 'fuel_bowser'].includes(v.spec.id));
check(crewIds.length === ap.stands.length * 2 + ap.fuel.length, `the ground crew: ${crewIds.length} vehicles (a tug and a tractor a stand, a fuel truck a bay)`);

// Someone waiting outside the terminal, to see its arrivals come out.
const exits = w.city.interiors.find((i) => i.terminal)?.terminal?.arrivals ?? [];
const pl = room.join('Waiting', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
const meet = w.peds.get(pl.pid)!;
if (exits[0]) Object.assign(meet.body, { x: exits[0].x + 8, y: exits[0].y + 8 });
const known = new Set(w.peds.keys());
let cameOut = 0;

// Follow the next one in from its first sight to its last.
const seen = new Set(start.map((s) => s.vid));
let vid = 0;
const phases: string[] = [];
let spawnAt = { x: 0, y: 0, alt: 0 }, lastAlt = Infinity, climbing = true, descending = true, minGap = Infinity, maxTaxi = 0;
let gone: { x: number; y: number; alt: number } | null = null, lastPos = { x: 0, y: 0, alt: 0 };
let bowserOut = false, bagsAtHold = false, hooked = false, pushEnd: { x: number; y: number; a: number } | null = null, touchdown: { x: number; y: number } | null = null;
const offLand = (p: { x: number; y: number }) => Math.max(LAND0 - p.x, p.x - LAND_X1, LAND0 - p.y, p.y - LAND_Y1);
const bowsers = crewIds.filter((v) => v.spec.id === 'fuel_bowser');
const bowserHomes = bowsers.map((v) => ({ x: v.body.x, y: v.body.y }));
const wentOut = new Set<number>(), cameBack = new Set<number>();
for (let sec = 0; sec < 1500 && !gone; sec++) {
  advance(1, () => {
    const st = airlinerStates(w);
    if (!vid) { const n = st.find((s) => !seen.has(s.vid)); if (n) { vid = n.vid; const v = w.vehicles.get(vid)!; spawnAt = { x: v.body.x, y: v.body.y, alt: v.body.alt }; } }
    if (!vid) return;
    const me = st.find((s) => s.vid === vid), v = w.vehicles.get(vid);
    if (!me || !v) { if (!gone) gone = lastPos; return; }
    lastPos = { x: v.body.x, y: v.body.y, alt: v.body.alt };
    if (phases.at(-1) !== me.phase) phases.push(me.phase);
    if (me.phase === 'approach') { if (v.body.alt > lastAlt + 1e-6) descending = false; if (!touchdown && v.body.alt === 0) touchdown = { x: v.body.x, y: v.body.y }; }
    if (me.phase === 'takeoff' && v.body.alt > 0 && v.body.alt < lastAlt - 1e-6) climbing = false;
    lastAlt = v.body.alt;
    if (me.phase === 'taxiIn' || me.phase === 'taxiOut') maxTaxi = Math.max(maxTaxi, Math.hypot(v.body.vx, v.body.vy));
    if (me.phase === 'pushback') hooked = true;
    if (me.phase === 'unhook' && !pushEnd) pushEnd = { x: v.body.x, y: v.body.y, a: v.body.angle };
    if (me.phase === 'parked') {
      const c = parkCentre(ap.stands[me.stand], v.spec.length), h = ap.stands[me.stand].angle;
      const hold = { x: c.x - Math.cos(h) * 7 - Math.sin(h) * 3.6, y: c.y - Math.sin(h) * 7 + Math.cos(h) * 3.6 };
      if ([...w.vehicles.values()].some((o) => o.spec.id === 'baggage_tractor' && Math.hypot(o.body.x - hold.x, o.body.y - hold.y) < 1)) bagsAtHold = true;
      if (bowsers.some((b, i) => Math.hypot(b.body.x - bowserHomes[i].x, b.body.y - bowserHomes[i].y) > 40)) bowserOut = true;
    }
    for (const [id, p] of w.peds) {
      if (known.has(id)) continue;
      known.add(id);
      if (exits.some((e) => Math.hypot(e.x - p.body.x, e.y - p.body.y) < 0.5)) cameOut++;
    }
    bowsers.forEach((b, i) => {
      const d = Math.hypot(b.body.x - bowserHomes[i].x, b.body.y - bowserHomes[i].y);
      if (d > 40) wentOut.add(i); else if (d < 1.5 && wentOut.has(i)) cameBack.add(i);
    });
    // Ground separation between airliners off their stands.
    for (const o of st) {
      if (o.vid === vid || o.alt > 1 || me.alt > 1 || me.phase === 'parked' || o.phase === 'parked') continue;
      const ov = w.vehicles.get(o.vid)!;
      minGap = Math.min(minGap, Math.hypot(ov.body.x - v.body.x, ov.body.y - v.body.y));
    }
  });
}
check(vid > 0, 'one comes in on the timetable');
check(offLand(spawnAt) > 900, `it appears ${offLand(spawnAt).toFixed(0)} m out past the land (further than it's sent to anyone: 900)`);
check(spawnAt.alt > 200 && descending, `coming down a steep glide from ${spawnAt.alt.toFixed(0)} m, never climbing on the way`);
const want = ['approach', 'taxiIn', 'parked', 'hook', 'pushback', 'unhook', 'taxiOut', 'takeoff'];
check(want.every((p, i) => phases[i] === p), `land, taxi, park, hook, push, unhook, taxi, take off (${phases.join(' > ')})`);
// (Set in the loop's callback, which the compiler doesn't follow.)
const td = touchdown as { x: number; y: number } | null, out = gone as { x: number; y: number; alt: number } | null;
check(!!td && Math.abs(fr.u(td) - fr.uRunway) < 1 && meets(ap.runway, { x0: td.x - 1, y0: td.y - 1, x1: td.x + 1, y1: td.y + 1 }), 'touching down on the runway\'s centerline');
check(maxTaxi <= 8.01, `taxiing at taxi speed (${maxTaxi.toFixed(1)} m/s at most)`);
check(bagsAtHold, 'the baggage tractor at its hold');
check(bowserOut, 'a bowser out from the farm to it');
check(hooked, 'the tug hooked on for the pushback');
check(!!pushEnd && Math.abs(fr.u(pushEnd) - fr.uTaxi) < 1.5, `pushed back out onto the taxiway (${pushEnd ? (fr.u(pushEnd) - fr.uTaxi).toFixed(1) : '-'} m off its line)`);
check(climbing, 'climbing all the way out');
check(!!out && offLand(out) > 900 && out.alt > 150, `gone ${out ? offLand(out).toFixed(0) : '-'} m past the land, ${out?.alt.toFixed(0)} m up`);
check(minGap > 40, `off their stands, never closer than ${minGap === Infinity ? 'n/a' : minGap.toFixed(0)} m to another`);
check(wentOut.size > 0 && cameBack.size > 0, `bowsers back to their bays after (${cameBack.size} of the ${wentOut.size} that went out)`);
check(exits.length === 3 && cameOut >= 3, `arrivals come out of the terminal's ${exits.length} front doors into town (${cameOut})`);
check(VEHICLES.filter((s) => s.movement === 'jet').every((s) => s.seats === 0 && s.roles.length === 0 && !s.price), 'airliners: nobody gets in, never in traffic or for sale');
console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
