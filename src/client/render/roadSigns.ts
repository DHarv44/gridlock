// Municipal road signs: NO PARKING / TOW-AWAY ZONE, STOP, and BAYHAVEN TRANSIT bus stops.
// Built plumb to their galvanized U-channel posts with cast base sleeves, rear mounting brackets,
// and solid aluminum plates (never tilted off the pole or mirrored on the back).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundAt } from '../../shared/world/terrain';
import { busStopTexture, signMaterial, stopSignTexture, towSignTexture } from './roadSignArt';
import type { TileBatches } from './tileBatches';

/** Linear-light calibrated municipal hardware palette (docs/ART.md: sRGB 0.12-0.85). */
const GALV = '#91989f';
const GALV_DARK = '#5b6269';
const COLLAR = '#4c5258';
const ALUM_BACK = '#9ea4aa';
const ALUM_RIM = '#b5bac0';
const BRACKET = '#697077';
const BOLT = '#c6cbd0';
const TRANSIT_CAP = '#1d7274';

/** Stamps linear vertex colors onto a non-indexed geometry so merged metal parts share one batch. */
export function tinted(src: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  g.deleteAttribute('uv');
  const count = g.getAttribute('position').count;
  const c = new THREE.Color(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Rounded-rectangle 2D shape centered at (0, 0). */
export function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const x = w / 2, y = h / 2, s = new THREE.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

/** Normalized-UV front face for a rounded-rectangle sign plate. */
function roundedFace(w: number, h: number, r: number, yCenter: number, z: number): THREE.BufferGeometry {
  const geo = new THREE.ShapeGeometry(roundedRect(w, h, r), 3);
  const pos = geo.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + w / 2) / w;
    uv[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo.translate(0, yCenter, z);
}

/** Galvanized U-channel steel post with cast sidewalk anchor collar and top cap (base at y = 0). */
export function uChannelPost(height: number, capColor = GALV_DARK): THREE.BufferGeometry[] {
  const shaft = height - 0.1;
  return [
    tinted(new THREE.BoxGeometry(0.12, 0.025, 0.12).translate(0, 0.0125, 0), COLLAR),
    tinted(new THREE.BoxGeometry(0.088, 0.09, 0.088).translate(0, 0.065, 0), GALV_DARK),
    tinted(new THREE.BoxGeometry(0.064, shaft, 0.018).translate(0, 0.1 + shaft / 2, -0.017), GALV),
    tinted(new THREE.BoxGeometry(0.036, shaft, 0.028).translate(0, 0.1 + shaft / 2, 0.004), GALV_DARK),
    tinted(new THREE.BoxGeometry(0.014, shaft, 0.052).translate(-0.025, 0.1 + shaft / 2, 0), GALV),
    tinted(new THREE.BoxGeometry(0.014, shaft, 0.052).translate(0.025, 0.1 + shaft / 2, 0), GALV),
    tinted(new THREE.BoxGeometry(0.07, 0.018, 0.058).translate(0, height + 0.009, 0), capColor),
  ];
}

/** Rear clamp bracket + bolt head fastening a sign plate tightly to the front of a post. */
export function mountBracket(y: number, plateBackZ: number, postBackZ: number, strapW = 0.11): THREE.BufferGeometry[] {
  const depth = plateBackZ - postBackZ;
  return [
    tinted(new THREE.BoxGeometry(strapW, 0.036, depth).translate(0, y, postBackZ + depth / 2), BRACKET),
    tinted(new THREE.BoxGeometry(0.034, 0.034, 0.018).translate(0, y, postBackZ - 0.009), BOLT),
  ];
}

/** Vertex-colors an extruded aluminum sign blank with brushed aluminum back and brighter edge rim. */
export function aluminumExtrusion(shape: THREE.Shape, yCenter: number, z0: number, depth: number, curveSegments = 3): THREE.BufferGeometry {
  const plate = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
  plate.translate(0, yCenter, z0);
  const g = plate.index ? plate.toNonIndexed() : plate;
  g.deleteAttribute('uv');
  const nor = g.getAttribute('normal'), count = g.getAttribute('position').count;
  const back = new THREE.Color(ALUM_BACK), rim = new THREE.Color(ALUM_RIM);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const c = Math.abs(nor.getZ(i)) > 0.5 ? back : rim;
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Octagonal STOP face + solid extruded aluminum backing & rear post clamps (plumb, zero gap). */
export function buildStopSign() {
  const oct = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4;
    const x = 0.5 * Math.cos(a), y = 0.5 * Math.sin(a);
    if (i === 0) oct.moveTo(x, y); else oct.lineTo(x, y);
  }
  oct.closePath();
  // Mounted flush against the front of the 7.2 cm post (r = 0.036 m), solid 1.5 cm aluminum plate.
  const zBack = 0.036, depth = 0.015;
  const back = mergeGeometries([
    aluminumExtrusion(oct, 0.5, zBack, depth, 1),
    ...mountBracket(0.24, zBack, -0.042, 0.13),
    ...mountBracket(0.76, zBack, -0.042, 0.13),
  ])!;
  const face = new THREE.CircleGeometry(0.5, 8, Math.PI / 8).translate(0, 0.5, zBack + depth + 0.0015);
  return { face, back, material: signMaterial(stopSignTexture()), metal: new THREE.Color('#ffffff') };
}

/** Places all NO PARKING / TOW-AWAY ZONE signs into the tile-culled street prop batches. */
export function addTowSigns(batches: TileBatches, signs: { x: number; y: number; angle: number }[]): void {
  if (!signs.length) return;
  const w = 0.66, h = 0.84, r = 0.045, yCenter = 2.16, zBack = 0.027, depth = 0.014;
  const hardware = mergeGeometries([
    ...uChannelPost(2.48),
    aluminumExtrusion(roundedRect(w, h, r), yCenter, zBack, depth),
    ...mountBracket(1.88, zBack, -0.034),
    ...mountBracket(2.42, zBack, -0.034),
  ])!;
  const face = roundedFace(w - 0.008, h - 0.008, r * 0.9, yCenter, zBack + depth + 0.0015);
  const mat = signMaterial(towSignTexture());
  const slots = signs.map((s) => ({
    s,
    hw: batches.add(s.x, s.y, 'solid', hardware),
    face: batches.add(s.x, s.y, 'solid', face, mat),
  }));
  batches.afterBuild(() => {
    const pose = new THREE.Object3D();
    for (const { s, hw, face: f } of slots) {
      pose.position.set(s.x, groundAt(s.x, s.y), s.y);
      pose.rotation.set(0, s.angle, 0);
      pose.updateMatrix();
      hw.setMatrix(pose.matrix);
      f.setMatrix(pose.matrix);
    }
  });
}

/** Places double-sided BAYHAVEN TRANSIT bus stop signs into the tile-culled street prop batches. */
export function addBusStopSigns(batches: TileBatches, stops: { x: number; y: number; lane: { y: number } }[]): void {
  if (!stops.length) return;
  const w = 0.56, h = 0.72, r = 0.04, yCenter = 2.24, depth = 0.018, zBack = -depth / 2;
  const plateBottom = yCenter - h / 2;
  const postTop = plateBottom - 0.015;
  const hardware = mergeGeometries([
    ...uChannelPost(postTop, BRACKET),
    tinted(new THREE.BoxGeometry(0.15, 0.052, 0.046).translate(0, plateBottom - 0.008, 0), BRACKET),
    tinted(new THREE.BoxGeometry(0.024, 0.024, 0.054).translate(-0.042, plateBottom - 0.012, 0), BOLT),
    tinted(new THREE.BoxGeometry(0.024, 0.024, 0.054).translate(0.042, plateBottom - 0.012, 0), BOLT),
    tinted(new THREE.BoxGeometry(w, 0.036, 0.075).translate(0, yCenter + h / 2 + 0.018, 0), TRANSIT_CAP),
    aluminumExtrusion(roundedRect(w, h, r), yCenter, zBack, depth),
  ])!;
  const front = roundedFace(w - 0.008, h - 0.008, r * 0.9, yCenter, zBack + depth + 0.0015);
  const back = roundedFace(w - 0.008, h - 0.008, r * 0.9, yCenter, 0)
    .rotateY(Math.PI).translate(0, 0, zBack - 0.0015);
  const faces = mergeGeometries([front, back])!;
  const mat = signMaterial(busStopTexture());
  const slots = stops.map((st) => {
    const x = st.x + 1, y = st.y;
    const angle = st.y > st.lane.y ? Math.PI : 0;
    return {
      x, y, angle,
      hw: batches.add(x, y, 'solid', hardware),
      face: batches.add(x, y, 'solid', faces, mat),
    };
  });
  batches.afterBuild(() => {
    const pose = new THREE.Object3D();
    for (const { x, y, angle, hw, face: f } of slots) {
      pose.position.set(x, groundAt(x, y), y);
      pose.rotation.set(0, angle, 0);
      pose.updateMatrix();
      hw.setMatrix(pose.matrix);
      f.setMatrix(pose.matrix);
    }
  });
}
