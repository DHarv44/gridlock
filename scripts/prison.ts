// Headless checks of the state prison (universes/bayhaven/prison.ts, prisonPlan.ts; world/walledSite.ts):
// it's laid out on the plot kept for it, the same every time; the cellhouse is walk-in from the
// street, its cells locked all around, a prisoner placed in each one's front half by its bars; the
// fences, gate and towers close off the rest (nobody walks out of the yard); long sentences go to it
// and short ones to the county jail; its people are the town's, its inmates there around the clock;
// and adding it moved no index a save keeps.
// `npx tsx scripts/prison.ts [seed]`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RESERVES, RULES, SERVICES } from '../src/shared/packs';
import { generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';
import type { Block, Lot } from '../src/shared/world/cityTypes';
import type { Rect } from '../src/shared/math';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

const seed = Number(process.argv[2] ?? RULES.citySeed);
const city = generateCity(seed);
const statics = new StaticWorld(city);
const sites = city.walled ?? [];
check(sites.length === 1 && SERVICES[sites[0].service].id === 'prison', `the state prison is laid out on its plot (${sites.length} site)`);
check(JSON.stringify(generateCity(seed).walled) === JSON.stringify(city.walled), 'the same every time (server and clients agree)');
const site = sites[0];
const k = city.interiors.findIndex((i) => !i.property && SERVICES[i.place.spec]?.walled);
const prison = city.interiors[k];
check(!!prison && prison.place.lot === site?.lot, `its cellhouse is a walk-in place on the site's building (${prison ? (city.services[prison.place.id] as { name?: string })?.name ?? '' : 'none'})`);

/** Walks from (x, y) toward (tx, ty) as a person would, sliding along what's in the way; where it ends. */
function walk(x: number, y: number, tx: number, ty: number, step = 0.06, max = 20000): { x: number; y: number } {
  const p = { x, y };
  for (let s = 0; s < max; s++) {
    const d = Math.hypot(tx - p.x, ty - p.y);
    if (d < 0.05) break;
    p.x += ((tx - p.x) / d) * Math.min(step, d); p.y += ((ty - p.y) / d) * Math.min(step, d);
    statics.resolveCircle(p, 0.3, 0, true);
  }
  return p;
}
const within = (r: Rect, p: { x: number; y: number }, e = 0.05) => p.x > r.x0 - e && p.x < r.x1 + e && p.y > r.y0 - e && p.y < r.y1 + e;
/** Walking from the middle of `r` toward points `far` off, every way: never out of `r`. */
function shut(r: Rect, far: number, ways = 16): boolean {
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  for (let n = 0; n < ways; n++) {
    const a = (n / ways) * Math.PI * 2;
    if (!within(r, walk(cx, cy, cx + Math.cos(a) * far, cy + Math.sin(a) * far))) return false;
  }
  return true;
}

if (prison) {
  const cells = prison.cells ?? [];
  check(cells.length === 27, `27 cells, two rows facing across the day room (${cells.length})`);
  check(cells.every((c) => shut(c, 12)), 'every cell is locked: walking at its bars, walls and corners, nobody gets out');
  const { cellSpot, nearestJail } = await import('../src/server/game/systems/jail');
  // A prisoner stands in the cell's front half, by its bars: the way they face, the bars are close.
  check(cells.every((c, n) => {
    const s = cellSpot(prison, n);
    return within(c, s) && !!statics.raycast(s.x, s.y, s.x + Math.cos(s.angle) * 1.6, s.y + Math.sin(s.angle) * 1.6, 1.2);
  }), 'each prisoner\'s spot is in their cell, facing the bars close by (both rows)');
  const inCell = (s: { x: number; y: number }) => cells.findIndex((c) => within(c, s, 0));
  const inmates = prison.guards.filter((g) => g.arch === 'inmate'), officers = prison.guards.filter((g) => g.arch === 'corrections');
  check(inmates.length === 10 && inmates.filter((g) => inCell(g.spot) >= 0).length === 8, `ten inmates always inside: eight in cells, two at the day room's tables (${inmates.length})`);
  check(officers.length === 3 && officers.every((g) => inCell(g.spot) < 0) && prison.clerkArch === 'corrections', 'officers at the sally port and on the floor, a sergeant at the desk');
  // The way in from the street: the door's clear from the pad; from the door the cells are behind
  // the counter and the bars.
  const svc = city.services[prison.place.id];
  check(!!svc.pad && !statics.raycast(svc.pad.x, svc.pad.y, svc.x, svc.y, 1.2), 'the street door is clear from the curb');
  check(!!statics.raycast(svc.x, svc.y, (cells[0].x0 + cells[0].x1) / 2, (cells[0].y0 + cells[0].y1) / 2, 1.2), 'from the door, the cells are behind something');

  // The fences: from the yard behind the cellhouse, nobody walks out of the outer fence's bounds.
  const xs = site.fences.flatMap((f) => [f.x0, f.x1]), ys = site.fences.flatMap((f) => [f.y0, f.y1]);
  const outer: Rect = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const yard = site.pieces.filter((p) => p.model === 'prison_hoop');
  const from = yard.length ? { x: (yard[0].x + yard[1].x) / 2, y: (yard[0].y + yard[1].y) / 2 } : { x: 0, y: 0 };
  let out = 0;
  for (let n = 0; n < 24; n++) {
    const a = (n / 24) * Math.PI * 2, end = walk(from.x, from.y, from.x + Math.cos(a) * 500, from.y + Math.sin(a) * 500, 0.25);
    if (!within(outer, end)) out++;
  }
  check(yard.length === 2 && out === 0, `from the yard, every way out ends at a fence, the gate, a tower or the cellhouse (${out} of 24 got out)`);
  check(site.pieces.filter((p) => p.model === 'prison_tower').length === 4 && site.pieces.filter((p) => p.model === 'prison_gate_leaf').length === 2,
    'four towers, and the gate shut through both fences');
  // Its buildings as data (footprint, height, angle: however they're drawn), none on another.
  const bs = site.buildings, ids = bs.map((b) => b.id).join(' ');
  const apart = bs.every((a, n) => bs.every((b, m) => m <= n || a.rect.x1 <= b.rect.x0 || b.rect.x1 <= a.rect.x0 || a.rect.y1 <= b.rect.y0 || b.rect.y1 <= a.rect.y0));
  check(ids === 'prison_cellhouse prison_gate prison_tower prison_tower prison_tower prison_tower prison_cellblock prison_cellblock prison_mess'
    && JSON.stringify(bs[0].rect) === JSON.stringify(city.lots[site.lot].building?.rect) && bs.every((b) => b.h > 0 && Number.isFinite(b.angle)) && apart,
  `its buildings kept as data, none on another (${ids})`);

  // Sentences: long ones to the prison, short ones to the county jail, wherever they're caught.
  const dir = mkdtempSync(join(tmpdir(), 'gridlock-prison-'));
  process.env.GRIDLOCK_DATA = dir;
  const { Room } = await import('../src/server/room');
  const room = new Room('PRIS', seed), w = room.world;
  const county = w.city.interiors.findIndex((i) => !i.property && SERVICES[i.place.spec]?.jail && !SERVICES[i.place.spec].jail!.minDays);
  const min = SERVICES[prison.place.spec].jail!.minDays!;
  const at = [[prison.place.x, prison.place.y], [w.city.interiors[county].place.x, w.city.interiors[county].place.y]];
  check(at.every(([x, y]) => nearestJail(w, x, y, min) === k && nearestJail(w, x, y, 14) === k), `a sentence of ${min} days or more goes to the prison, wherever they're caught`);
  check(at.every(([x, y]) => nearestJail(w, x, y, min - 1) === county && nearestJail(w, x, y, 1) === county), 'a shorter one to the county jail, even caught by the prison');

  // Its people: residents in the jail's trades, on shifts; its inmates there around the clock.
  const roster = w.services!, posts = [...roster.posts.values()].filter((p) => p.lot === prison.place.lot);
  const post = (title: string) => posts.filter((p) => p.title.startsWith(title));
  check(post('Desk sergeant').length === 1 && post('Corrections officer').length === 3 && post('Warden').length === 1, 'a desk sergeant, three officers and the warden');
  const held = post('Inmate');
  check(held.length === 10 && held.every((p) => p.staff.length === 1 && p.staff[0]!.job!.duration === 1440), 'ten inmates, each a resident there around the clock');
  room.stop();
  rmSync(dir, { recursive: true, force: true });
}

{
  // Adding the prison moved nothing (saves keep indexes: camps' households their lots, cars their
  // parking spots): the town generated without it is, array by array, the start of the one with it.
  // The one change is the plot's own lot, kept for it before: it's the cellhouse's lot now. Services
  // added after the prison (the schools and children's home) are left out of both towns: this is
  // about what came before it.
  const i = SERVICES.findIndex((s) => s.walled);
  const later = SERVICES.splice(i + 1);
  const [spec] = SERVICES.splice(i, 1);
  const before = generateCity(seed) as unknown as Record<string, unknown>;
  SERVICES.push(spec);
  const withIt = later.length ? generateCity(seed) : city;
  SERVICES.push(...later);
  const after = withIt as unknown as Record<string, unknown>;
  const plot = (before.lots as Lot[]).find((l) => l.reserve !== undefined && RESERVES[l.reserve].id === spec.walled!.reserve);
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
  check(!!plot && !before.walled && (before.services as unknown[]).length === withIt.services.length - 1 && !moved.length, `every lot, parking spot, building, prop, camp and place there was keeps its index (${kept} the same${moved.length ? `; moved: ${moved.join(' ')}` : ''})`);
  check(!!plot && site.lot === plot.id && withIt.lots[plot.id].campus === i && JSON.stringify(ab!.lots.slice(0, pb!.lots.length)) === JSON.stringify(pb!.lots),
    'the plot\'s own lot is the cellhouse\'s now; the prison\'s other lots come after every other');
}

console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
