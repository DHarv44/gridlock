// Headless checks of the raised pavement (world/pavement.ts) and the street props a car runs into
// (world/breakables.ts): the pavement stands a kerb's height on the strip along the streets, the road
// stays at 0, crossings drop flush, the height is quick to ask; a car too slow to knock a hydrant over
// is stopped by it and says so (the client's thunk), one fast enough knocks it flat.
// `npx tsx scripts/pavement.ts [seed]`
import { STREET_PROPS } from '../src/shared/packs';
import { Breakables } from '../src/shared/world/breakables';
import { CityMap, generateCity } from '../src/shared/world/city';
import { KERB_H, pavementEdges, pavementLift, RAMP, raisedPavements } from '../src/shared/world/pavement';
import { newBody } from '../src/shared/sim/physics';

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

console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
