// Headless checks of the jail (universes/bayhaven/jailPlan.ts): the county jail is in town, walk-in,
// its cells locked all round (someone walking at the bars, the walls or the corners stays in), its
// prisoners and officers at their posts, and the precincts' cells locked too (a town without a jail
// keeps its prisoners there). `npx tsx scripts/jail.ts [seed]`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RULES, SERVICES } from '../src/shared/packs';
import { SHOP_SHIFTS } from '../src/shared/shopHours';
import { scheduledLot } from '../src/server/game/census';
import { shownName } from '../src/server/game/professions';
import { generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

const seed = Number(process.argv[2] ?? RULES.citySeed);
const city = generateCity(seed);
const statics = new StaticWorld(city);
const jails = city.interiors.filter((i) => SERVICES[i.place.spec]?.jail && !i.property);
const county = jails.find((i) => SERVICES[i.place.spec].verb === 'jail');
check(!!county, `the county jail is in town${county ? ` (${(county.place as { name?: string }).name ?? ''})` : ''}`);

/** Walking from a cell's middle toward points well outside it, every way: never out of the cell. */
function locked(cell: { x0: number; y0: number; x1: number; y1: number }): boolean {
  const cx = (cell.x0 + cell.x1) / 2, cy = (cell.y0 + cell.y1) / 2;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, tx = cx + Math.cos(a) * 12, ty = cy + Math.sin(a) * 12;
    const p = { x: cx, y: cy };
    for (let s = 0; s < 200; s++) {
      const d = Math.hypot(tx - p.x, ty - p.y);
      if (d < 0.05) break;
      p.x += ((tx - p.x) / d) * 0.06; p.y += ((ty - p.y) / d) * 0.06;
      statics.resolveCircle(p, 0.3, 0, true);
    }
    if (p.x < cell.x0 - 0.05 || p.x > cell.x1 + 0.05 || p.y < cell.y0 - 0.05 || p.y > cell.y1 + 0.05) return false;
  }
  return true;
}

if (county) {
  const cells = county.cells ?? [];
  check(cells.length === 5, `five cells (${cells.length})`);
  check(cells.every(locked), 'every cell is locked: walking at its bars, walls and corners, nobody gets out');
  check(county.props.filter((p) => p.kind === 'bars').length >= 5 && county.props.filter((p) => p.kind === 'bed').length === 5, 'bars on the cell fronts, the sally port and the yard; a bunk in each cell');
  const inmates = county.guards.filter((g) => g.arch === 'inmate'), officers = county.guards.filter((g) => g.arch === 'corrections');
  const inCell = (s: { x: number; y: number }) => cells.findIndex((c) => s.x > c.x0 && s.x < c.x1 && s.y > c.y0 && s.y < c.y1);
  check(inmates.length === 2 && inmates.every((g) => inCell(g.spot) >= 0), 'two prisoners, each in a cell');
  check(officers.length === 2 && officers.every((g) => inCell(g.spot) < 0) && county.clerkArch === 'corrections', 'officers on the corridor, in the yard and at the desk');
  // The way in: from the street door through the lobby and the sally port to the cells' bars.
  const door = county.place, front = cells[0];
  const p = { x: door.x, y: door.y }, tx = (front.x0 + front.x1) / 2, ty = (front.y0 + front.y1) / 2;
  check(!!statics.raycast(p.x, p.y, tx, ty, 1.2), 'from the door, the cells are behind something (the counter, the bars)');
}
const precincts = city.interiors.filter((i) => SERVICES[i.place.spec]?.verb === 'police' && i.cells?.length);
check(precincts.length > 0 && precincts.every((i) => i.cells!.length === 3 && i.cells!.every(locked)), `the precincts' cells are locked (${precincts.length} precincts)`);

// Its people are the town's (a live world): residents of the census with a trade, on shifts, named.
if (county) {
  const dir = mkdtempSync(join(tmpdir(), 'gridlock-jail-'));
  process.env.GRIDLOCK_DATA = dir;
  const { Room } = await import('../src/server/room');
  const room = new Room('JAIL', seed), w = room.world, roster = w.services!;
  const lot = county.place.lot, posts = [...roster.posts.values()].filter((p) => p.lot === lot);
  const post = (title: string) => posts.filter((p) => p.title.startsWith(title));
  // Which of the day's three shifts (6am, 2pm, 10pm) it's worked on, and by someone.
  const on = (p: (typeof posts)[number]) => SHOP_SHIFTS.continuous.map((s) => !!p.staff[p.starts.indexOf(s)]);
  const desk = post('Desk sergeant')[0], officers = post('Corrections officer'), warden = post('Warden')[0], inmates = post('Inmate');
  check(!!desk && on(desk).every(Boolean), 'the desk: a desk sergeant on every shift');
  check(officers.length === 2 && officers.some((p) => on(p).every(Boolean)) && officers.some((p) => on(p).join() === 'true,true,false'),
    'officers on the corridor round the clock, in the yard by day: thinner at night');
  check(!!warden && on(warden).join() === 'true,false,false', 'the warden, by day');
  const hires = [desk, ...officers, warden].flatMap((p) => p?.staff ?? []).filter((r) => !!r);
  check(hires.every((r) => r!.identity?.name && !r!.side && r!.job?.role === 'service' && r!.job.lot === lot && r!.job.duration === 480),
    'every one of them a named resident whose job it is, on a shift there (nobody\'s second job)');
  check(hires.every((r) => ['desk_sergeant', 'corrections_officer', 'warden'].includes(r!.profession ?? '')), 'their trade is the jail\'s (PROFESSIONS)');
  const o = officers[0].staff[0]!;
  check(shownName(o.identity!.name, o) === `${o.identity!.name} · Corrections officer`, `looked at: "${shownName(o.identity!.name, o)}"`);
  check(inmates.length === 2 && inmates.every((p) => p.staff.length === 1 && p.staff[0]!.job!.duration === 1440 &&
    [0, 300, 720, 1300].every((m) => { w.gameMinutes = m; return roster.current(p) === p.staff[0]; })),
    'the two prisoners: one resident each, there round the clock');
  const lifer = inmates[0]?.staff[0];
  check(!!lifer && [0, 300, 720, 1300].every((m) => scheduledLot(room.census, lifer, m) === lot) && /^Inmate, \d+ years?$/.test(lifer.job!.title ?? ''),
    `they never go home, and carry their sentence ("${lifer ? shownName(lifer.identity!.name, lifer) : ''}")`);
  w.gameMinutes = 3 * 60;
  check(roster.current(warden) === undefined && roster.current(officers.find((p) => !on(p)[2])!) === undefined, 'at three in the morning: no warden, nobody in the yard');
  const jobs = room.census.residents.filter((r) => r.job?.lot === lot && !r.job.role);
  check(jobs.length > 0 && jobs.every((r) => ['desk_sergeant', 'corrections_officer', 'warden'].includes(r.profession ?? '')), `the jail's other jobs are the jail's trades too (${jobs.length})`);
  room.stop();
  rmSync(dir, { recursive: true, force: true });
}

console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
