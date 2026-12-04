// Headless check of the civic offices on the town squares (places.ts, civicPlans.ts, world/portico.ts):
// - Per seed: the courthouse and city hall face a square, the biggest lots there, each behind a
//   portico: its columns solid, inside the lot, clear of the building, the door's bay open out to the
//   street, the building tall enough for the pediment. The post office, the paper, a bank and a diner
//   face a square too; the bail bondsmen and the lawyers are near the court.
// - In the default city, walked from the street door: through the screening arch to the clerk's
//   window, into the courtroom, round to the judge's spot and the chambers, down to the cell corridor,
//   but not into the cells (locked). City hall's mayor and the post office's sorting room reached.
// `npx tsx scripts/courthouse.ts [seed...]`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/courthouse';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/courthouse', { recursive: true, force: true });
const { PROFESSIONS, PROPERTIES, RULES, SERVICES } = await import('../src/shared/packs');
const { generateCity } = await import('../src/shared/world/city');
const { DIR_VEC } = await import('../src/shared/world/cityTypes');
const { PORTICO_D, PORTICO_MIN_H, porticoOf } = await import('../src/shared/world/portico');
type City = import('../src/shared/world/cityTypes').City;
type Place = import('../src/shared/world/cityTypes').Place;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const svc = (c: City, id: string) => c.services.filter((p) => SERVICES[p.spec].id === id);
const prop = (c: City, id: string) => c.properties.filter((p) => PROPERTIES[p.spec].id === id);
const faces = (c: City, ps: Place[]) => ps.some((p) => c.lots[p.lot].facesSquare !== undefined);
const inRect = (r: { x0: number; y0: number; x1: number; y1: number }, x: number, y: number, m = 0) => x >= r.x0 - m && x <= r.x1 + m && y >= r.y0 - m && y <= r.y1 + m;

const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [...new Set([RULES.citySeed, 1337, 4242])];
for (const seed of seeds) {
  const c = generateCity(seed), tag = `seed ${seed}:`;
  const court = svc(c, 'courthouse'), hall = svc(c, 'city_hall');
  check(court.length === 1 && hall.length === 1, `${tag} a courthouse and a city hall (${court[0]?.name}; ${hall[0]?.name})`);
  for (const p of [...court, ...hall]) {
    const lot = c.lots[p.lot], b = lot.building!, what = `${tag} ${SERVICES[p.spec].id}`;
    const facing = c.lots.filter((l) => l.facesSquare !== undefined && l.building && l.use === 'building');
    check(lot.facesSquare !== undefined, `${what} faces ${lot.facesSquare === undefined ? 'no square' : 'a square'} (${facing.length} lots do)`);
    check(!!lot.portico && b.h >= PORTICO_MIN_H, `${what} behind a portico, the building ${b.h.toFixed(1)} m up`);
    const i = c.interiors.find((x) => x.place === p);
    check(i?.layout === (SERVICES[p.spec].interior as string), `${what} walked into: ${i?.layout}`);
    // The portico: columns solid, on the lot and clear of the building; the steps on the lot.
    const pt = porticoOf(lot), cols = c.obstacles.filter((o) => o.kind === 'portico' && inRect(lot.rect, (o.rect.x0 + o.rect.x1) / 2, (o.rect.y0 + o.rect.y1) / 2));
    check(cols.length === pt.columns.length && pt.columns.length >= 4, `${what}: ${cols.length} columns, solid`);
    check(pt.columns.every((k) => inRect(lot.rect, k.x, k.y) && !inRect(b.rect, k.x, k.y, 0.3)), `${what}: the columns on its lot, clear of the wall`);
    const [dx, dy] = DIR_VEC[lot.front as 0 | 1 | 2 | 3];
    check(inRect(lot.rect, pt.x + dx * PORTICO_D, pt.y + dy * PORTICO_D, 0.05), `${what}: the steps on its own lot`);
    // The door's bay: open from the door out past the steps.
    let open = true;
    for (let s = 0; s <= PORTICO_D + 0.5; s += 0.25) {
      const x = p.x + dx * s, y = p.y + dy * s;
      if (c.obstacles.some((o) => inRect(o.rect, x, y, 0.3))) open = false;
    }
    check(open, `${what}: the way in between the middle columns is open`);
  }
  check(faces(c, svc(c, 'post_office')) && faces(c, svc(c, 'paper')), `${tag} the post office and the Courier on a square`);
  check(faces(c, svc(c, 'bank')) && faces(c, prop(c, 'diner')), `${tag} a bank and a diner on a square`);
  const near = [...svc(c, 'bail_bonds'), ...svc(c, 'lawyer')].map((p) => Math.round(Math.hypot(p.x - court[0].x, p.y - court[0].y)));
  check(near.length === 4 && near.every((d) => d < 400), `${tag} bail bondsmen and lawyers near the court (${near.join(', ')} m)`);
}

// Walked, in the default city.
const { Room } = await import('../src/server/room');
const room = new Room('CRTH', RULES.citySeed);
room.stop();
const w = room.world, city = w.city, statics = w.statics;
const interior = (id: string) => city.interiors.find((i) => !i.property && SERVICES[i.place.spec].id === id)!;
type Interior = (typeof city.interiors)[number];
/** Whether a person (r 0.3) gets from just inside the street door to `to` (0.25 m grid). */
function reachable(i: Interior, to: { x: number; y: number }): boolean {
  const [fx, fy] = DIR_VEC[city.lots[i.place.lot].front as 0 | 1 | 2 | 3], r = i.room, S = 0.25;
  const nx = Math.ceil((r.x1 - r.x0) / S), ny = Math.ceil((r.y1 - r.y0) / S);
  const cell = (p: { x: number; y: number }) => [Math.floor((p.x - r.x0) / S), Math.floor((p.y - r.y0) / S)];
  const free = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < nx && cy < ny && !statics.resolveCircle({ x: r.x0 + (cx + 0.5) * S, y: r.y0 + (cy + 0.5) * S }, 0.3);
  const [sx, sy] = cell({ x: i.place.x - fx * 1.2, y: i.place.y - fy * 1.2 }), [tx, ty] = cell(to);
  const seen = new Set([sx * 10000 + sy]), queue = [[sx, sy]];
  while (queue.length) {
    const [cx, cy] = queue.pop()!;
    if (Math.abs(cx - tx) <= 1 && Math.abs(cy - ty) <= 1) return true;
    for (const [dx, dy] of DIR_VEC) {
      const k = (cx + dx) * 10000 + cy + dy;
      if (!seen.has(k) && free(cx + dx, cy + dy)) { seen.add(k); queue.push([cx + dx, cy + dy]); }
    }
  }
  return false;
}
const mid = (r: { x0: number; y0: number; x1: number; y1: number }) => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });

const ct = interior('courthouse');
const arch = ct.props.find((p) => p.kind === 'arch'), belt = ct.props.find((p) => p.kind === 'belt');
check(!!arch && !!belt, 'the courthouse lobby: a screening arch and an X-ray belt');
check(!!arch && reachable(ct, mid(arch.rect)), 'walked in through the arch');
check(reachable(ct, ct.counter) && reachable(ct, ct.clerk), 'the clerk\'s window reached, and the clerk behind it');
const [security, judge, bailiff] = ct.guards;
check(ct.guards.length === 3 && [security, judge, bailiff].every((g) => reachable(ct, g.spot)), 'court security, the judge\'s spot behind the bench and the bailiff all reached');
const pews = ct.props.filter((p) => p.kind === 'bench' && p.h > 0.9);
check(pews.length >= 5, `the gallery's pews and the jury box (${pews.length})`);
// The chambers: the floor between the judge's desk and the couch.
const desk = ct.props.find((p) => p.kind === 'desk' && p.color), couch = ct.props.find((p) => p.kind === 'couch');
const floor = desk && couch && { x: (mid(desk.rect).x + mid(couch.rect).x) / 2, y: (mid(desk.rect).y + mid(couch.rect).y) / 2 };
check(!!floor && reachable(ct, floor), 'into the judge\'s chambers through the door behind the bench');
check(ct.cells?.length === 2, 'two holding cells');
const cells = ct.cells ?? [];
check(cells.every((c) => !reachable(ct, mid(c))), 'the cells are locked: nobody walks in');
// The corridor: 0.9 m out from the bars' middle, away from the cells.
const bars = mid(ct.props.find((p) => p.kind === 'bars')!.rect), cell = mid(cells[0]);
const [ax, ay] = Math.abs(bars.x - cell.x) > Math.abs(bars.y - cell.y) ? [Math.sign(bars.x - cell.x), 0] : [0, Math.sign(bars.y - cell.y)];
check(reachable(ct, { x: bars.x + ax * 0.9, y: bars.y + ay * 0.9 }), 'the cell corridor reached from the courtroom\'s side door');

const ch = interior('city_hall');
check(reachable(ch, ch.counter) && reachable(ch, ch.clerk), 'city hall: the counter, and the clerks behind it');
check(reachable(ch, ch.guards[0].spot), 'city hall: the mayor\'s office');
const po = interior('post_office');
check(reachable(po, po.counter) && reachable(po, po.guards[0].spot), 'the post office: the counter and the sorting room');

// Its people: census residents in their trades (professions.ts), hired post by post on its shifts.
const { shownName } = await import('../src/server/game/professions');
const { workingShift } = await import('../src/shared/shopHours');
const pl = room.join('Visitor', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const roster = w.services!, census = room.census;
const postOf = (i: Interior, k: number) => roster.posts.get(`${i.place.lot}/interior-guard/${k}`);
const staffOf = (i: Interior, k: number) => (postOf(i, k)?.staff ?? []).filter((r) => !!r);
const name = (r: (typeof census.residents)[number]) => shownName(r.identity!.name, r);
const officers = staffOf(ct, 0), judges = staffOf(ct, 1), bailiffs = staffOf(ct, 2);
check(officers.length >= 3 && officers.every((r) => r.profession === 'court_officer'), `court security at the arch round the clock (${officers.length} shifts: ${officers.map(name).join(', ')})`);
check(judges.length >= 1 && judges.every((r) => r.profession === 'judge' && r.job!.title === 'Judge' && workingShift(r.job!.start, 10 * 60) && !workingShift(r.job!.start, 22 * 60)),
  `a judge on the bench by day, not at night (${judges.map(name).join(', ')})`);
check(bailiffs.length >= 1 && bailiffs.every((r) => r.profession === 'bailiff'), `a bailiff (${bailiffs.map(name).join(', ')})`);
const atLot = (i: Interior) => census.residents.filter((r) => r.job?.lot === i.place.lot && !r.deceased);
const window = atLot(ct).filter((r) => r.job!.role === 'clerk');
check(window.length >= 1 && window.every((r) => r.profession === 'court_clerk'), `the clerk of court at the window (${window.map(name).join(', ')})`);
const trades = new Set(atLot(ct).map((r) => r.profession));
check(trades.has('parole_officer') && [...trades].every((t) => PROFESSIONS.find((p) => p.id === t)?.at?.includes('verb:court')), `the courthouse's other jobs are its trades: ${[...trades].join(', ')}`);
const mayor = staffOf(ch, 0)[0];
check(mayor?.profession === 'mayor', `the mayor in city hall: ${mayor && name(mayor)}`);
const sorters = staffOf(po, 0), poCounter = atLot(po).filter((r) => r.job!.role === 'clerk');
check(sorters.every((r) => r.profession === 'postal_worker') && sorters.length >= 1 && poCounter.every((r) => r.profession === 'postal_clerk') && poCounter.length >= 1,
  `the post office: ${poCounter.length} postal clerks on the counter, ${sorters.length} sorters`);
const bonds = city.interiors.find((i) => !i.property && SERVICES[i.place.spec].id === 'bail_bonds')!;
check(atLot(bonds).filter((r) => r.job!.role === 'clerk').every((r) => r.profession === 'bail_bondsman'), 'a bail bondsman behind the counter, all hours');

// Townsfolk on the squares: out for an hour or two on the benches.
const squares = new Set(city.lots.filter((l) => l.square !== undefined).map((l) => l.id));
const visitors = census.residents.filter((r) => r.outings?.some((o) => squares.has(o.lot)));
check(visitors.length >= 40, `${visitors.length} townsfolk spend time on the squares`);

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
