// Headless checks of the jail (universes/bayhaven/jailPlan.ts): the county jail is in town, walk-in,
// its cells locked all round (someone walking at the bars, the walls or the corners stays in), its
// prisoners and officers at their posts, and the precincts' cells locked too (a town without a jail
// keeps its prisoners there). `npx tsx scripts/jail.ts [seed]`
import { RULES, SERVICES } from '../src/shared/packs';
import { generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

const city = generateCity(Number(process.argv[2] ?? RULES.citySeed));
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

console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
