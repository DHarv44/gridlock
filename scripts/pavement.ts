// Headless checks of the raised pavement (world/pavement.ts) and the street props a car runs into
// (world/breakables.ts): the pavement stands a kerb's height on the strip along the streets, the road
// stays at 0, crossings drop flush, the height is quick to ask; a car too slow to knock a hydrant over
// is stopped by it and says so (the client's thunk), one fast enough knocks it flat; tyre marks lie
// on road and pavement both, cut at the kerb (render/groundSpans.ts).
// `npx tsx scripts/pavement.ts [seed]`
import { STREET_PROPS } from '../src/shared/packs';
import { Breakables } from '../src/shared/world/breakables';
import { CityMap, generateCity } from '../src/shared/world/city';
import { KERB_H, pavementEdges, pavementLift, RAMP, raisedPavements } from '../src/shared/world/pavement';
import { newBody } from '../src/shared/sim/physics';
import { groundAt, installGroundLift } from '../src/shared/world/terrain';
import { groundSpans } from '../src/client/render/groundSpans';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

const seed = Number(process.argv[2] ?? 1337);
const city = generateCity(seed);
const map = new CityMap(city);
check(raisedPavements(map), 'this town has raised pavements');

// Every raised run: its middle is a kerb's height a metre in, the road outside it is at 0.
let runs = 0, high = 0, roadLow = 0, edgeLen = 0, raisedLen = 0;
for (const b of city.blocks) for (const e of pavementEdges(map, b)) {
  edgeLen += e.len;
  for (const [from, to] of e.runs) {
    runs++; raisedLen += to - from;
    const a = (from + to) / 2, x = e.ox + e.ux * a, y = e.oy + e.uy * a;
    // A run shorter than its two ramps never reaches full height.
    if (to - from < RAMP * 2 || Math.abs(pavementLift(map, x + e.nx, y + e.ny) - KERB_H) < 1e-6) high++;
    if (pavementLift(map, x - e.nx * 0.5, y - e.ny * 0.5) === 0) roadLow++;
  }
}
console.log(`  ${runs} runs, ${raisedLen.toFixed(0)} m of ${edgeLen.toFixed(0)} m of block edge raised`);
check(runs > 100, 'there are kerbs');
check(high === runs, `every run is KERB_H high a metre in (${high}/${runs})`);
check(roadLow === runs, `the road beside every run is at 0 (${roadLow}/${runs})`);

// Junction crossings drop flush: a point on the pavement where a crossing meets it is lower.
let gaps = 0;
for (const b of city.blocks) for (const e of pavementEdges(map, b)) for (let k = 0; k + 1 < e.runs.length; k++) {
  const a = (e.runs[k][1] + e.runs[k + 1][0]) / 2;
  if (pavementLift(map, e.ox + e.ux * a + e.nx, e.oy + e.uy * a + e.ny) < KERB_H * 0.5) gaps++;
}
check(gaps > 0, `dropped kerbs between runs (${gaps})`);

// Asking is quick (everything drawn asks it, every frame).
const t0 = performance.now();
let sum = 0;
for (let k = 0; k < 200000; k++) sum += pavementLift(map, (k * 7.31) % 2000, (k * 3.17) % 2000);
const us = ((performance.now() - t0) / 200000) * 1000;
check(Number.isFinite(sum) && us < 5, `pavementLift ${us.toFixed(2)} µs a call`);

// A hydrant: slow, it stops the car and tells us how hard; fast, it's knocked flat.
const props = new Breakables(city);
const hi = props.list.findIndex((p) => STREET_PROPS[p.kind].id === 'hydrant');
check(hi >= 0, 'there are hydrants');
if (hi >= 0) {
  const p = props.list[hi], spec = STREET_PROPS[p.kind];
  const run = (speed: number) => {
    const b = newBody(p.x - 2.2, p.y);
    b.angle = 0; b.vx = speed; b.vy = 0;
    let knocked = false, into = 0;
    for (let t = 0; t < 30 && !knocked; t++) {
      b.x += b.vx / 30;
      props.meet(b, 2.2, 0.9, () => !knocked, () => { knocked = true; }, true, (_i, v) => { into = Math.max(into, v); });
    }
    return { knocked, into };
  };
  const slow = run(spec.knockSpeed * 0.5), fast = run(spec.knockSpeed * 1.5);
  check(!slow.knocked && slow.into > 0.5, `a slow car is stopped by it (into ${slow.into.toFixed(2)} m/s)`);
  check(fast.knocked, 'a fast car knocks it flat');
}

// Tyre marks across the kerb: up onto the pavement and back off it, every piece lies on the ground
// under it (never below its highest point: sunk under the kerb; nor 2 cm over its lowest end unless
// it's the step itself), and the pieces join end to end.
installGroundLift((x, y) => pavementLift(map, x, y));
let crossings = 0, bad = 0;
for (const b of city.blocks) for (const e of pavementEdges(map, b)) for (const [from, to] of e.runs) {
  if (to - from < RAMP * 2 + 1 || crossings >= 300) continue;
  const a = (from + to) / 2, x = e.ox + e.ux * a, y = e.oy + e.uy * a;
  for (const [sx, sy, tx, ty] of [[x - e.nx * 0.2, y - e.ny * 0.2, x + e.nx * 0.15, y + e.ny * 0.15],
    [x + e.nx * 0.15, y + e.ny * 0.15, x - e.nx * 0.2, y - e.ny * 0.2]]) {
    crossings++;
    const ps = groundSpans(sx, sy, tx, ty);
    let jx = sx, jy = sy;
    for (const s of ps) {
      if (Math.hypot(s.x0 - jx, s.y0 - jy) > 1e-9) bad++;
      jx = s.x1; jy = s.y1;
      const lo = Math.min(groundAt(s.x0, s.y0), groundAt(s.x1, s.y1)), top = Math.max(groundAt(s.x0, s.y0), groundAt(s.x1, s.y1), groundAt((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2));
      if (s.z < top - 1e-6 || (s.z - lo > 0.02 && Math.hypot(s.x1 - s.x0, s.y1 - s.y0) > 0.11)) bad++;
    }
    if (Math.hypot(jx - tx, jy - ty) > 1e-9 || ps.length < 2) bad++;
  }
}
// And along a dropped kerb's ramp, a metre in, down from the run's end onto the crossing.
let ramps = 0;
for (const b of city.blocks) for (const e of pavementEdges(map, b)) for (const [from, to] of e.runs) {
  if (to - from < RAMP * 2 + 1 || ramps >= 300) continue;
  ramps++;
  const at = (a: number) => [e.ox + e.ux * a + e.nx, e.oy + e.uy * a + e.ny];
  const [sx, sy] = at(to - RAMP - 0.2), [tx, ty] = at(to + 0.15);
  for (const s of groundSpans(sx, sy, tx, ty)) {
    const top = Math.max(groundAt(s.x0, s.y0), groundAt(s.x1, s.y1));
    if (s.z < top - 1e-6 || s.z - Math.min(groundAt(s.x0, s.y0), groundAt(s.x1, s.y1)) > 0.03) bad++;
  }
}
installGroundLift(null);
check(ramps > 0 && bad === 0, `tyre marks down a dropped kerb's ramp follow it (${ramps} ramps, ${bad} bad)`);
check(crossings > 0 && bad === 0, `tyre marks across the kerb lie on road and pavement (${crossings} crossings, ${bad} bad)`);
check(groundSpans(0, 0, 0.3, 0).length === 1, 'a mark on level ground is one piece');

console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
