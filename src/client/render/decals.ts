// A car's decal (packs CarPart.decal, in its look code: shown to everyone). The pattern is drawn on a
// canvas in meters along the car, from above (hood, roof, trunk) and on each side, and laid over the
// body: each face takes the view it faces. A placeholder till the garage's own decal art lands: a
// texture over the body's shape, not a wrap, and a badly dented car loses it (render/vehicleMesh.ts).
import * as THREE from 'three';
import type { CarPart, DecalPattern } from '../../shared/packs';

type Decal = NonNullable<CarPart['decal']>;
/** The car's size (m): length, height, width. */
interface Size { L: number; H: number; W: number }
/** Draws one view in meters: x rear (0) to front (L); y down from the top edge (the roof for a
 *  side, the left side from above). `side`: a side view (else from above). `text`: lettering at a
 *  spot (m), kept readable on either side. */
type Draw = (g: CanvasRenderingContext2D, d: Decal, s: Size, side: boolean, text: (t: string, x: number, y: number, size: number) => void) => void;

const PX = 512;
/** The canvas's rows (0..1 from the top): from above, the right side, the left side; a clear strip
 *  at the bottom for faces that take none (front, back, underneath). */
const TOP = [0, 0.5], RIGHT = [0.5, 0.74], LEFT = [0.74, 0.98], CLEAR = 0.995;
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

/** A tongue of flame from (x0, y) back to its tip at x1, `h` tall. */
function tongue(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, h: number): void {
  g.moveTo(x0, y - h / 2);
  g.quadraticCurveTo((x0 + x1) / 2, y - h * 0.7, x1, y - h * 0.1);
  g.quadraticCurveTo((x0 + x1) / 2 + h * 0.4, y + h * 0.1, x0 + (x1 - x0) * 0.35, y + h * 0.05);
  g.quadraticCurveTo((x0 + x1) / 2, y + h * 0.5, x0, y + h / 2);
}

const PATTERNS: Record<DecalPattern, Draw> = {
  stripes(g, d, s, side) {
    if (side) return;
    g.fillStyle = hex(d.colors[0]);
    for (const c of [0.42, 0.58]) g.fillRect(0, s.W * c - s.W * 0.05, s.L, s.W * 0.1);
  },
  flames(g, d, s, side) {
    if (!side) return;
    const front = s.L * 0.88, y = s.H * 0.62;
    d.colors.forEach((c, i) => {
      const k = 1 - i * 0.28;
      g.fillStyle = hex(c);
      g.beginPath();
      for (let j = 0; j < 4; j++) {
        const at = y + (j - 1.5) * s.H * 0.09 * k;
        tongue(g, front, front - s.L * (0.3 + 0.12 * ((j * 7) % 3)) * k, at, s.H * 0.16 * k);
      }
      g.rect(front, y - s.H * 0.2 * k, s.L * 0.06, s.H * 0.4 * k);
      g.fill();
    });
  },
  checker(g, d, s, side) {
    if (!side) return;
    const q = s.H * 0.09, y0 = s.H * 0.55;
    for (let x = 0, i = 0; x < s.L; x += q, i++) {
      for (let r = 0; r < 2; r++) { g.fillStyle = hex(d.colors[(i + r) % 2]); g.fillRect(x, y0 + r * q, q + 0.002, q); }
    }
  },
  bolt(g, d, s, side) {
    if (!side) return;
    const pts: [number, number][] = [[0.85, 0.35], [0.55, 0.5], [0.6, 0.55], [0.2, 0.8], [0.45, 0.6], [0.4, 0.56], [0.72, 0.38]];
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x * s.L, y * s.H) : g.moveTo(x * s.L, y * s.H)));
    g.closePath();
    g.fillStyle = hex(d.colors[0]);
    g.fill();
    g.lineWidth = s.H * 0.02;
    g.strokeStyle = hex(d.colors[1] ?? 0);
    g.stroke();
  },
  roundel(g, d, s, side, text) {
    if (!side) return;
    const x = s.L * 0.52, y = s.H * 0.55, r = s.H * 0.2;
    g.fillStyle = hex(d.colors[0]);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = hex(d.colors[1] ?? 0);
    if (d.text) text(d.text, x, y, r * 1.2);
  },
};

const mats = new Map<string, THREE.Material>();
const geos = new WeakMap<THREE.BufferGeometry, { geo: THREE.BufferGeometry; size: Size }>();

/** The body's geometry with each face's spot on the decal canvas (its uv), and the car's size. */
function projected(body: THREE.BufferGeometry): { geo: THREE.BufferGeometry; size: Size } {
  let p = geos.get(body);
  if (p) return p;
  const geo = (body.index ? body.toNonIndexed() : body.clone());
  geo.deleteAttribute('color');
  geo.computeBoundingBox();
  const bb = geo.boundingBox!, size = { L: bb.max.x - bb.min.x, H: bb.max.y - bb.min.y, W: bb.max.z - bb.min.z };
  const pos = geo.attributes.position, nrm = geo.attributes.normal as THREE.BufferAttribute | undefined, uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    // Which way the face looks: its shading normals where it has them (the winding isn't to be trusted).
    if (nrm) n.fromBufferAttribute(nrm, i).add(e.fromBufferAttribute(nrm, i + 1)).add(e.fromBufferAttribute(nrm, i + 2)).normalize();
    else n.subVectors(b, a).cross(e.subVectors(c, a)).normalize();
    for (let k = 0; k < 3; k++) {
      const v = k === 0 ? a : k === 1 ? b : c, u = (v.x - bb.min.x) / size.L;
      // Rows from the top of the canvas (0) down; uv's v runs the other way.
      let row = CLEAR, col = u;
      if (n.y > 0.6) row = TOP[0] + (TOP[1] - TOP[0]) * ((v.z - bb.min.z) / size.W);
      else if (n.z > 0.5) row = RIGHT[0] + (RIGHT[1] - RIGHT[0]) * ((bb.max.y - v.y) / size.H);
      else if (n.z < -0.5) { row = LEFT[0] + (LEFT[1] - LEFT[0]) * ((bb.max.y - v.y) / size.H); col = 1 - u; }
      else col = 0.5;
      uv[(i + k) * 2] = col;
      uv[(i + k) * 2 + 1] = 1 - row;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  p = { geo, size };
  geos.set(body, p);
  return p;
}

/** The decal's canvas for a car this size. */
function canvasFor(d: Decal, s: Size): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = PX;
  const g = cv.getContext('2d')!;
  const view = (rows: number[], h: number, mirror: boolean, side: boolean) => {
    const y0 = rows[0] * PX, ph = (rows[1] - rows[0]) * PX;
    g.save();
    g.beginPath(); g.rect(0, y0, PX, ph); g.clip();
    // The left side's seen from the other way: front on the left, so it's drawn mirrored.
    g.setTransform(mirror ? -PX / s.L : PX / s.L, 0, 0, ph / h, mirror ? PX : 0, y0);
    const text = (t: string, x: number, y: number, size: number) => {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      const px = mirror ? PX - (x / s.L) * PX : (x / s.L) * PX, py = y0 + (y / h) * ph;
      g.font = `bold ${Math.round((size / h) * ph)}px sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t, px, py);
      g.restore();
    };
    PATTERNS[d.pattern](g, d, s, side, text);
    g.restore();
  };
  view(TOP, s.W, false, false);
  view(RIGHT, s.H, false, true);
  view(LEFT, s.H, true, true);
  return cv;
}

/** The decal laid over a body (null: none fitted). */
export function decalMesh(body: THREE.BufferGeometry, type: number, part: CarPart | undefined): THREE.Mesh | null {
  if (!part?.decal || typeof document === 'undefined') return null;
  const { geo, size } = projected(body);
  const key = `${type}:${part.id}`;
  let m = mats.get(key);
  if (!m) {
    const map = new THREE.CanvasTexture(canvasFor(part.decal, size));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.45, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mats.set(key, m);
  }
  const mesh = new THREE.Mesh(geo, m);
  mesh.receiveShadow = true;
  return mesh;
}
