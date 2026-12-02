// West Dallas and downtown, about 1930, hand-made (shared/world/mapTypes.ts). Not a survey: the
// places in the right relation for the story. North is up; the map is 1.6 km a side.
//   - The Trinity runs down the middle from north-northwest to south-southeast, wide, in its bottoms.
//   - Downtown, east of the river: brick and stone on a street grid turned about 37 degrees, as
//     downtown Dallas's grid is. Commerce Street runs out west over the long bridge.
//   - Over the bridge it becomes Eagle Ford Road, paved, running west through West Dallas to
//     Cement City's works. A filling station on it, as the Barrows had.
//   - West Dallas: shacks along dirt lanes at odd angles, north of Eagle Ford Road; a wooden bridge
//     back over the river in the north, the levee road down the east bank.
//   - South of the road: the bottoms, fields and trees, a track that dead-ends by the river.
import { Rng } from '../../shared/rng';
import { type AuthoredMap, inObb, inPoly, type MapBuilding, type MapNode, type MapObstacle, type MapRoad, type Pt, unit } from '../../shared/world/mapTypes';
import { add, block, len, ribbon, right, row, type Style, sub } from './mapKit';

const rng = new Rng(1930);
const nodes: MapNode[] = [];
const roads: MapRoad[] = [];
const buildings: MapBuilding[] = [];
const obstacles: MapObstacle[] = [];
const at = new Map<string, Pt>();
const node = (id: string, x: number, y: number, lights = false) => { nodes.push({ id, x, y, lights }); at.set(id, { x, y }); };
const road = (a: string, b: string, r: Omit<MapRoad, 'a' | 'b'>) => { roads.push({ a, b, ...r }); return { a: at.get(a)!, b: at.get(b)! }; };

// ── The Trinity ────────────────────────────────────────────────────────────────────────────────
const course: Pt[] = [{ x: 760, y: 30 }, { x: 800, y: 220 }, { x: 860, y: 430 }, { x: 930, y: 650 }, { x: 985, y: 860 },
  { x: 1045, y: 1060 }, { x: 1100, y: 1260 }, { x: 1145, y: 1460 }, { x: 1160, y: 1570 }];
const river = ribbon(course, (i) => 42 + (i % 3) * 4);

// ── Downtown: a grid turned to run northeast–southwest ─────────────────────────────────────────
const U: Pt = { x: 0.8, y: -0.6 }, V = right(U); // along the main streets; across them
const O: Pt = { x: 1170, y: 540 }, SU = 75, SV = 70, NI = 4, NJ = 3;
const dId = (i: number, j: number) => `d${i}_${j}`;
for (let i = 0; i <= NI; i++) for (let j = 0; j <= NJ; j++) {
  const p = add(add(O, U, i * SU), V, j * SV);
  node(dId(i, j), p.x, p.y, (i === 1 || i === 3) && j > 0 && j < NJ);
}
const STREET = ['Elm Street', 'Main Street', 'Commerce Street', 'Jackson Street'];
const downtownStreet = { width: 12, lanes: 1, sidewalk: 3 };
for (let j = 0; j <= NJ; j++) for (let i = 0; i < NI; i++) {
  road(dId(i, j), dId(i + 1, j), { ...downtownStreet, surface: j === 1 ? 'brick' : 'paved', name: STREET[j] });
}
for (let i = 0; i <= NI; i++) for (let j = 0; j < NJ; j++) road(dId(i, j), dId(i, j + 1), { ...downtownStreet, surface: 'paved' });

const brick: Style = { walls: ['#8a4a3a', '#7a4034', '#9a5a44', '#a8836a', '#c9b89a', '#b8a888'], roofs: ['#3e3a36', '#4a4540'], kind: 'block', h: [10, 30], windows: 0.85 };
const blockCentre = (i: number, j: number) => add(add(add(O, U, i * SU), V, j * SV), add({ x: U.x * SU / 2, y: U.y * SU / 2 }, V, SV / 2));
const inner = { su: SU - 12 - 6, sv: SV - 12 - 6 };
/** Businesses downtown: the first building of the block (i, j). */
const downtownServices: [number, number, string, string, Partial<MapBuilding>][] = [
  [3, 0, 'hospital', 'Parkland Hospital', { wall: '#d8d2c4', h: 18, windows: 1 }],
  [0, 2, 'precinct', 'Police Station', { wall: '#8a8478', h: 14 }],
  [1, 2, 'ammu', 'Hardware & Guns', { wall: '#9a5a44', h: 8 }],
  [2, 2, 'dealer', 'Motor Car Company', { wall: '#c9b89a', h: 9 }],
  [1, 0, 'respray', 'Body & Paint Garage', { wall: '#7a766c', h: 7 }],
  [2, 0, 'mechanic', 'Auto Repair Garage', { wall: '#8a8478', h: 7 }],
];
for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) {
  const bs = block(rng, blockCentre(i, j), U, V, inner.su, inner.sv, brick, [14, 26]);
  const svc = downtownServices.find(([si, sj]) => si === i && sj === j);
  if (svc) Object.assign(bs[0], { service: { id: svc[2], name: svc[3] }, sign: svc[3] }, svc[4]);
  buildings.push(...bs);
}

// ── Commerce Street west, over the river: the long bridge ──────────────────────────────────────
node('cw', 1094, 772);           // the bridge's east end
node('b', 880, 810);             // its west end
road(dId(0, 2), 'cw', { width: 12, lanes: 1, sidewalk: 2, surface: 'paved', name: 'Commerce Street' });
road('cw', 'b', { width: 11, lanes: 1, surface: 'paved', bridge: true, name: 'Commerce Street Bridge' });

// The levee road down the east bank, Main Street out to it, and the wooden bridge in the north.
node('n1', 930, 312); node('l1', 1060, 430); node('l2', 1080, 600);
node('n2', 722, 334);
road(dId(0, 1), 'l2', { width: 10, lanes: 1, sidewalk: 2, surface: 'brick', name: 'Main Street' });
road('l2', 'cw', { width: 7, lanes: 1, surface: 'dirt', name: 'Levee Road' });
road('l1', 'l2', { width: 7, lanes: 1, surface: 'dirt', name: 'Levee Road' });
road('n1', 'l1', { width: 7, lanes: 1, surface: 'dirt', name: 'Levee Road' });
road('l1', dId(0, 0), { width: 8, lanes: 1, surface: 'dirt' });
road('n1', 'n2', { width: 7, lanes: 1, surface: 'dirt', bridge: true, name: 'Wooden bridge' });

// ── Eagle Ford Road, west through West Dallas to Cement City ───────────────────────────────────
node('e1', 700, 822, true); node('e2', 530, 860); node('e3', 372, 902); node('c1', 192, 952);
const eagleFord = { width: 9, lanes: 1, surface: 'paved' as const, name: 'Eagle Ford Road' };
const eagle = [road('b', 'e1', eagleFord), road('e1', 'e2', eagleFord), road('e2', 'e3', eagleFord), road('e3', 'c1', eagleFord)];

// ── West Dallas: dirt lanes at odd angles, shacks along them ───────────────────────────────────
node('w1', 600, 362); node('w2', 462, 432); node('w3', 330, 500);
node('x1', 640, 592); node('x2', 500, 652); node('x3', 362, 702);
node('t1', 822, 560);
const lane = { width: 7, lanes: 1, surface: 'dirt' as const };
const lanes = [
  road('n2', 'w1', lane), road('w1', 'w2', lane), road('w2', 'w3', lane),
  road('w1', 'x1', lane), road('x1', 'e1', lane), road('w2', 'x2', lane), road('x2', 'e2', lane), road('w3', 'x3', lane), road('x3', 'e3', lane),
  road('x1', 'x2', lane), road('x2', 'x3', lane),
  road('b', 't1', lane), road('t1', 'n2', lane), road('t1', 'x1', lane),
];
const shack: Style = { walls: ['#a8a090', '#8a7e6a', '#c4b8a0', '#9a9080', '#b4aa94'], roofs: ['#4a4038', '#5a5048', '#6a5e50'], kind: 'house', h: [3.4, 4.4], windows: 0.2 };
const houses = { width: [6, 9] as [number, number], depth: [6, 8] as [number, number], gap: [5, 14] as [number, number], setback: 4, clear: 16, skip: 0.2 };
for (const l of lanes) for (const side of [1, -1] as const) buildings.push(...row(rng, l.a, l.b, lane, side, shack, houses));
const store: Style = { ...shack, kind: 'block', h: [4.5, 6], walls: ['#c4b8a0', '#a89a7a', '#8a5a44'], windows: 0.4 };
for (const e of eagle.slice(1)) for (const side of [1, -1] as const) {
  buildings.push(...row(rng, e.a, e.b, eagleFord, side, rng.chance(0.5) ? store : shack, { ...houses, width: [7, 12], setback: 3, skip: 0.15 }));
}
// The filling station on Eagle Ford Road, between e1 and e2 on the north side.
{
  const a = at.get('e1')!, b = at.get('e2')!, u = unit(b.x - a.x, b.y - a.y), n = right(u);
  const c = add(add(a, u, len(sub(b, a)) * 0.45), n, -(eagleFord.width / 2 + 9));
  buildings.push({ at: c, along: u, len: 10, depth: 7, h: 4.2, kind: 'block', wall: '#e4dcc4', roof: '#7a2e2a', windows: 0.6, sign: 'STAR SERVICE', front: n });
  obstacles.push({ at: add(c, n, 7), along: u, len: 1.2, depth: 0.6, h: 2.2, color: '#c43a2a', kind: 'wall' });
}

// ── Cement City: kiln sheds, silos and stacks in white dust ────────────────────────────────────
node('k1', 330, 1090); node('c2', 150, 1230);
road('c1', 'k1', { width: 8, lanes: 1, surface: 'dirt' });
road('c1', 'c2', { width: 7, lanes: 1, surface: 'dirt' });
{
  const k = unit(1, 0.28);
  const plant = (x: number, y: number, l: number, d: number, h: number, wall: string) =>
    buildings.push({ at: { x, y }, along: k, len: l, depth: d, h, kind: 'warehouse', wall, roof: '#8a867c', windows: 0.05 });
  plant(300, 1170, 110, 20, 11, '#b4b0a4');
  plant(360, 1000, 70, 24, 14, '#a8a498');
  plant(220, 1060, 40, 16, 9, '#9a968c');
  for (const [x, y] of [[410, 1120], [424, 1144], [438, 1168]]) obstacles.push({ at: { x, y }, along: k, len: 8, depth: 8, h: 24, color: '#c8c4b8', kind: 'container' });
  for (const [x, y] of [[250, 1130], [330, 1215]]) obstacles.push({ at: { x, y }, along: k, len: 3.2, depth: 3.2, h: 42, color: '#8a7a6a', kind: 'wall' });
}

// ── The bottoms: a track south to a dead end by the river ──────────────────────────────────────
node('s1', 622, 1092); node('s2', 880, 1180);
const track = [road('e2', 's1', lane), road('s1', 's2', lane)];
for (const t of track) buildings.push(...row(rng, t.a, t.b, lane, -1, shack, { ...houses, gap: [30, 60], skip: 0.4 }));

// ── Ground, trees, parking, areas ──────────────────────────────────────────────────────────────
const corner = (i: number, j: number, pad: number) => add(add(add(O, U, i * SU), V, j * SV), add({ x: U.x * pad * (i ? 1 : -1), y: U.y * pad * (i ? 1 : -1) }, V, pad * (j ? 1 : -1)));
const downtownGround = [corner(0, 0, 12), corner(NI, 0, 12), corner(NI, NJ, 12), corner(0, NJ, 12)];
const dust: Pt[] = [{ x: 60, y: 980 }, { x: 470, y: 960 }, { x: 500, y: 1290 }, { x: 80, y: 1330 }];
const fields: Pt[][] = [
  [{ x: 560, y: 940 }, { x: 760, y: 920 }, { x: 800, y: 1050 }, { x: 600, y: 1060 }],
  [{ x: 520, y: 1140 }, { x: 760, y: 1170 }, { x: 720, y: 1330 }, { x: 500, y: 1300 }],
];
const nearRoad = (p: Pt, pad: number) => roads.some((r) => {
  const a = at.get(r.a)!, b = at.get(r.b)!, d = sub(b, a), L = len(d), u = unit(d.x, d.y), q = sub(p, a);
  const t = q.x * u.x + q.y * u.y;
  return t > -pad - r.width && t < L + pad + r.width && Math.abs(-q.x * u.y + q.y * u.x) < r.width / 2 + (r.sidewalk ?? 0) + pad;
});
const boxes = buildings.map((b) => { const u = unit(b.along.x, b.along.y); return { cx: b.at.x, cy: b.at.y, ux: u.x, uy: u.y, hl: b.len / 2, hw: b.depth / 2 }; });
const clearSpot = (p: Pt, pad: number) => !nearRoad(p, pad) && !inPoly(river, p.x, p.y) && !boxes.some((o) => inObb(o, p.x, p.y, -pad))
  && !inPoly(downtownGround, p.x, p.y) && !inPoly(dust, p.x, p.y);
const trees: (Pt & { r: number })[] = [];
for (let k = 0; k < 9000 && trees.length < 1800; k++) {
  const p = { x: rng.range(60, 1540), y: rng.range(60, 1540) };
  // Thick along the river and through the bottoms (cottonwoods and willows), plenty in West
  // Dallas's yards, thinner up on the downtown side.
  const toRiver = Math.min(...course.map((c) => len(sub(p, c))));
  if (toRiver > 320 && rng.chance(p.x > 1080 ? 0.7 : 0.35)) continue;
  if (clearSpot(p, 2.2)) trees.push({ ...p, r: rng.range(toRiver < 160 ? 3 : 2, toRiver < 160 ? 5.2 : 4) });
}
const parking: (Pt & { dir: Pt })[] = [];
for (const r of roads) {
  if (r.bridge || r.surface === 'dirt' && !rng.chance(0.35)) continue;
  const a = at.get(r.a)!, b = at.get(r.b)!, d = sub(b, a), L = len(d), u = unit(d.x, d.y), n = right(u);
  const every = r.surface === 'dirt' ? 40 : 11;
  for (const side of [1, -1]) for (let t = 18; t < L - 18; t += every) {
    if (!rng.chance(r.surface === 'dirt' ? 0.5 : 0.7)) continue;
    parking.push({ ...add(add(a, u, t), n, side * (r.width / 2 - 1.2)), dir: side > 0 ? u : { x: -u.x, y: -u.y } });
  }
}

export const WEST_DALLAS: AuthoredMap = {
  nodes, roads, buildings, obstacles, water: [river], trees, parking,
  ground: [
    { poly: downtownGround, color: '#8e877c' },
    { poly: dust, color: '#cfcabc' },
    ...fields.map((poly, i) => ({ poly, color: i ? '#8a8656' : '#7a7a4a' })),
  ],
  areas: [
    { poly: [{ x: 1040, y: 40 }, { x: 1560, y: 40 }, { x: 1560, y: 1560 }, { x: 1180, y: 1560 }, { x: 1110, y: 900 }], zone: 'downtown', district: 'Downtown Dallas' },
    { poly: [{ x: 40, y: 940 }, { x: 500, y: 920 }, { x: 520, y: 1560 }, { x: 40, y: 1560 }], zone: 'industrial', district: 'Cement City' },
    { poly: [{ x: 40, y: 40 }, { x: 790, y: 40 }, { x: 890, y: 880 }, { x: 500, y: 920 }, { x: 40, y: 940 }], zone: 'westdallas', district: 'West Dallas' },
  ],
  defaultArea: { zone: 'bottoms', district: 'Trinity Bottoms' },
};
