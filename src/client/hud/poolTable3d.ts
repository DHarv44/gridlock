// The pool table in 3D under the table screen's overlays (hud/poolScene.ts renders it from straight
// overhead): the cloth with the pockets cut out of it, the cushions with their jaws at the pockets,
// the lacquered rails with their diamonds, the dark down the pockets, the boards round the table, and
// three lamps over it. Metres: the table's middle at the origin, the cloth's top at y = 0, the
// table's x along world x and its y along world z (games/pool.ts).
import * as THREE from 'three';
import { CORNER_MOUTH, L, POCKETS, SIDE_MOUTH, W } from '../../shared/games/pool';

/** The cushions' width (nose to rail) and height, the rails' width and height, the floor. */
const CUSH = 0.05, CUSH_H = 0.037, RAIL = 0.12, RAIL_H = 0.044, FLOOR_Y = -0.76;
type P = [number, number];

/** A canvas texture, drawn once (`colour`: it holds colours, not data). */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number], colour = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

/** Felt: a fine weave of light and dark specks over the cloth's green. */
const clothTex = () => canvasTex(256, 256, (g) => {
  g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 22 + ((i / 4) % 2 ? 3 : -3);
    d[i] += n * 0.5; d[i + 1] += n; d[i + 2] += n * 0.6;
  }
  g.putImageData(img, 0, 0);
}, [12, 12]);

/** Mahogany: long wavering grain along the rails. */
const woodTex = () => canvasTex(1024, 256, (g) => {
  g.fillStyle = '#4a1f0e'; g.fillRect(0, 0, 1024, 256);
  for (let k = 0; k < 140; k++) {
    const y0 = Math.random() * 256, amp = 2 + Math.random() * 6, f = 0.004 + Math.random() * 0.01, ph = Math.random() * 6;
    g.strokeStyle = Math.random() < 0.5 ? `rgba(20,6,2,${0.15 + Math.random() * 0.3})` : `rgba(150,70,35,${0.06 + Math.random() * 0.12})`;
    g.lineWidth = 0.6 + Math.random() * 2.2;
    g.beginPath();
    for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y0 + Math.sin(x * f + ph) * amp);
    g.stroke();
  }
}, [1.2, 4]);

/** Dark floorboards round the table. */
const floorTex = () => canvasTex(512, 512, (g) => {
  for (let k = 0; k < 8; k++) {
    const shade = 30 + Math.random() * 14;
    g.fillStyle = `rgb(${shade + 10},${shade},${shade - 8})`; g.fillRect(0, k * 64, 512, 64);
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, k * 64, 512, 2);
    const cut = Math.random() * 512;
    g.fillRect(cut, k * 64, 2, 64);
    for (let s = 0; s < 18; s++) {
      g.strokeStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.2})`; g.lineWidth = 1;
      const y = k * 64 + 4 + Math.random() * 56;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + 3, 340, y - 3, 512, y + Math.random() * 2); g.stroke();
    }
  }
}, [3, 3]);

/** How much wider the cut through the cloth and rails is than where a ball's gone (games/pool.ts). */
const CUT = 1.12;
const HOLES = POCKETS.map((p) => ({ x: p.x, y: p.y, r: p.r * CUT }));

/** The rectangle (±a, ±b) with the pockets' circles bitten out of it (`inward`) or added onto it. */
function outline(a: number, b: number, inward: boolean): P[] {
  const pts: P[] = [], step = 0.004;
  const inside = (x: number, y: number) => Math.abs(x) <= a + 1e-9 && Math.abs(y) <= b + 1e-9;
  const which = (x: number, y: number) => HOLES.findIndex((p) => Math.hypot(x - p.x, y - p.y) < p.r);
  const arc = (k: number, from: P, to: P) => {
    const p = HOLES[k], a0 = Math.atan2(from[1] - p.y, from[0] - p.x);
    let a1 = Math.atan2(to[1] - p.y, to[0] - p.x);
    while (a1 < a0) a1 += Math.PI * 2;
    // Two ways round: the one through the rectangle (bitten out) or round outside it (added on).
    const mid = (a0 + a1) / 2, through = inside(p.x + Math.cos(mid) * p.r, p.y + Math.sin(mid) * p.r);
    if (through !== inward) a1 -= Math.PI * 2;
    const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * 16));
    for (let i = 0; i <= n; i++) { const t = a0 + ((a1 - a0) * i) / n; pts.push([p.x + Math.cos(t) * p.r, p.y + Math.sin(t) * p.r]); }
  };
  // Round the rectangle from the top edge's left quarter (clear of every pocket), clockwise.
  const corners: P[] = [[a, -b], [a, b], [-a, b], [-a, -b], [-L / 4, -b]];
  let at: P = [-L / 4, -b], inK = -1, entered: P = at;
  for (const c of corners) {
    const len = Math.hypot(c[0] - at[0], c[1] - at[1]), n = Math.ceil(len / step);
    for (let i = 1; i <= n; i++) {
      const q: P = [at[0] + ((c[0] - at[0]) * i) / n, at[1] + ((c[1] - at[1]) * i) / n], k = which(q[0], q[1]);
      if (inK < 0 && k >= 0) { inK = k; entered = q; }
      else if (inK >= 0 && k !== inK) { arc(inK, entered, q); inK = k; entered = q; if (k < 0) pts.push(q); }
      else if (k < 0 && (i === n || i === 1)) pts.push(q);
    }
    at = c;
  }
  return pts;
}

const toShape = (pts: P[]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
/** A shape (table x, y) stood up as a slab from `bottom` to `top` (y). */
function slab(shape: THREE.Shape, bottom: number, top: number, bevel = 0): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: top - bottom, curveSegments: 8, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3,
  });
  // The shape's plane laid flat (its y along world z), the extrusion running down from the top.
  geo.rotateX(Math.PI / 2);
  geo.translate(0, top - (bevel > 0 ? bevel : 0), 0);
  return geo;
}

/** The cushions: two along each long rail, one at each end, cut back at the pockets' jaws. */
function cushions(mat: THREE.Material): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const piece = (nose: [P, P], back: [P, P]) => {
    const m = new THREE.Mesh(slab(toShape([nose[0], nose[1], back[1], back[0]]), 0, CUSH_H, 0.006), mat);
    m.castShadow = m.receiveShadow = true; out.push(m);
  };
  const a = L / 2, b = W / 2, cm = CORNER_MOUTH, sm = SIDE_MOUTH;
  for (const s of [-1, 1]) {
    // Long rails: the corner jaw angled in toward the corner, the side jaw opening away from the middle.
    piece([[-a + cm, s * b], [-sm, s * b]], [[-a + cm - CUSH * 0.8, s * (b + CUSH)], [-sm - CUSH * 0.35, s * (b + CUSH)]]);
    piece([[sm, s * b], [a - cm, s * b]], [[sm + CUSH * 0.35, s * (b + CUSH)], [a - cm + CUSH * 0.8, s * (b + CUSH)]]);
    // The ends.
    piece([[s * a, -b + cm], [s * a, b - cm]], [[s * (a + CUSH), -b + cm - CUSH * 0.8], [s * (a + CUSH), b - cm + CUSH * 0.8]]);
  }
  return out;
}

/** The rails' diamonds: mother-of-pearl, three to each half of a long rail and three on each end. */
function diamonds(mat: THREE.Material): THREE.Mesh {
  const d = 0.009, shape = toShape([[0, -d], [d * 0.6, 0], [0, d], [-d * 0.6, 0]]);
  const geo = slab(shape, RAIL_H - 0.002, RAIL_H + 0.0006);
  const mid = CUSH + RAIL * 0.5, spots: P[] = [];
  for (let k = 1; k < 8; k++) if (k !== 4) for (const y of [-W / 2 - mid, W / 2 + mid]) spots.push([-L / 2 + (L * k) / 8, y]);
  for (let k = 1; k < 4; k++) for (const x of [-L / 2 - mid, L / 2 + mid]) spots.push([x, -W / 2 + (W * k) / 4]);
  const all = new THREE.InstancedMesh(geo, mat, spots.length), m = new THREE.Matrix4();
  spots.forEach(([x, y], i) => all.setMatrixAt(i, m.makeTranslation(x, 0, y)));
  return all as unknown as THREE.Mesh;
}

/** The table, the floor round it and the lamps over it, into `scene`. */
export function buildTable(scene: THREE.Scene): void {
  const cloth = new THREE.MeshPhysicalMaterial({ map: clothTex(), roughness: 0.92, sheen: 0.6, sheenColor: new THREE.Color('#5fbf7f'), sheenRoughness: 0.7 });
  const cushion = new THREE.MeshPhysicalMaterial({ map: cloth.map, roughness: 0.9, sheen: 0.8, sheenColor: new THREE.Color('#6fd08f'), color: '#b4c8ba' });
  const wood = new THREE.MeshPhysicalMaterial({ map: woodTex(), color: '#c9b2a4', roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.08 });
  const hide = new THREE.MeshPhysicalMaterial({ color: '#1d120b', roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const pearl = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.25, metalness: 0.1, emissive: '#2a2620' });
  const dark = new THREE.MeshBasicMaterial({ color: '#030303' });

  // The bed: the cloth over the slate, a hole cut at each pocket.
  const bed = new THREE.Mesh(slab(toShape(outline(L / 2 + CUSH + 0.01, W / 2 + CUSH + 0.01, true)), -0.03, 0), cloth);
  bed.receiveShadow = true;
  // The rails: the outside rounded, the inside the cushions' backs with the pockets bitten into it.
  const ow = L / 2 + CUSH + RAIL, oh = W / 2 + CUSH + RAIL, r = 0.06;
  const outer = new THREE.Shape();
  outer.moveTo(-ow + r, -oh); outer.lineTo(ow - r, -oh); outer.quadraticCurveTo(ow, -oh, ow, -oh + r); outer.lineTo(ow, oh - r);
  outer.quadraticCurveTo(ow, oh, ow - r, oh); outer.lineTo(-ow + r, oh); outer.quadraticCurveTo(-ow, oh, -ow, oh - r);
  outer.lineTo(-ow, -oh + r); outer.quadraticCurveTo(-ow, -oh, -ow + r, -oh);
  outer.holes.push(new THREE.Path(outline(L / 2 + CUSH, W / 2 + CUSH, false).map(([x, y]) => new THREE.Vector2(x, y))));
  const rails = new THREE.Mesh(slab(outer, -0.24, RAIL_H, 0.007), wood);
  rails.castShadow = rails.receiveShadow = true;
  // Down the pockets: dark all the way (an open drop under the hole).
  const holes = HOLES.map((p) => {
    const h = new THREE.Mesh(new THREE.CircleGeometry(p.r * 1.03, 32), dark);
    h.rotation.x = -Math.PI / 2; h.position.set(p.x, -0.025, p.y);
    return h;
  });
  // The boards under and round it.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; floor.receiveShadow = true;
  // The cabinet under the rails, so it shadows the floor.
  const body = new THREE.Mesh(new THREE.BoxGeometry(L + 0.2, 0.5, W + 0.2), new THREE.MeshStandardMaterial({ color: '#1c0c05', roughness: 0.6 }));
  body.position.y = -0.5; body.castShadow = true;
  scene.add(bed, rails, diamonds(pearl), floor, body, ...holes, ...cushions(cushion), ...leather(hide));

  // Three shaded lamps hung low over the table: three soft shadows under every ball.
  for (const x of [-0.6, 0, 0.6]) {
    const lamp = new THREE.SpotLight('#ffe6bd', 3.2, 0, Math.PI / 4.2, 0.85, 2);
    lamp.position.set(x, 0.9, 0); lamp.target.position.set(x, 0, 0);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.002;
    lamp.shadow.camera.near = 0.3; lamp.shadow.camera.far = 2.2;
    scene.add(lamp, lamp.target);
  }
  scene.add(new THREE.HemisphereLight('#fff3dd', '#120a06', 0.06));
}

/** The leather round each pocket where it's cut through the rail (not over the cloth or cushions). */
function leather(mat: THREE.Material): THREE.Mesh[] {
  const a = L / 2 + CUSH, b = W / 2 + CUSH;
  return HOLES.map((p) => {
    // The stretch of the rim that's out past the cushions' backs, as one arc.
    const out = (t: number) => Math.abs(p.x + Math.cos(t) * p.r) > a || Math.abs(p.y + Math.sin(t) * p.r) > b;
    const n = 180, step = (Math.PI * 2) / n;
    let start = 0;
    while (start < n && !(out(start * step) && !out((start - 1) * step))) start++;
    let len = 0;
    while (len < n && out((start + len) * step)) len++;
    // The ring lies in its own plane: its angles run the other way round once it's laid flat.
    const ring = new THREE.RingGeometry(p.r - 0.001, p.r + 0.013, 40, 1, -(start + len) * step, len * step);
    ring.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(ring, mat);
    m.position.set(p.x, RAIL_H + 0.0008, p.y); m.receiveShadow = true;
    return m;
  });
}
