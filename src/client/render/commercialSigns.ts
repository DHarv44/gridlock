// 3D hardware builders for Batch 1A commercial & transit signs:
// - Colonial hanging-arm Realtor FOR SALE posts (StorefrontBatch)
// - Architectural Gas & Go illuminated price pylons (GasStations)
// - Framed Bayhaven L station entrance, side fascia & roof signs (RailwayView)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Railway, Station } from '../../shared/world/railgen';
import { stationSignTexture } from './commercialSignArt';
import type { RailFade } from './railFade';

/** Linear-light calibrated hardware palette (docs/ART.md: sRGB 0.12-0.85). */
const POST_CREAM = '#dcd7cc';
const POST_TRIM = '#c6c0b4';
const IRON = '#32363b';
const BOARD_FRAME = '#1b3552';
const STEEL_DARK = '#2c3138';
const STEEL_TRIM = '#586068';
const TRANSIT_TEAL = '#1a6e70';
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

/** Stamps linear vertex colors onto a non-indexed BufferGeometry for single-batch merging. */
function tinted(src: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  g.deleteAttribute('uv');
  const count = g.getAttribute('position').count;
  const c = new THREE.Color(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Colonial hanging-arm realty post + diagonal brace + wrought-iron chains + solid framed board.
 *  Local +Z faces the street, +X runs parallel to the sidewalk; base sits at y = 0.
 *  Sign board and chains are centered symmetrically between the corner brace and arm end cap. */
export function buildForSaleHardware(): THREE.BufferGeometry {
  const px = -0.58; // upright post at x = -0.63..-0.53
  // Diagonal brace connects post right face (-0.53, 1.82) to arm underside (-0.29, 2.06).
  const brace = new THREE.BoxGeometry(0.05, 0.34, 0.05).rotateZ(-Math.PI / 4).translate(-0.41, 1.94, 0);
  // Open arm span from brace end (-0.29) to arm end cap (+0.84) = 1.13 m, centered at x = +0.275.
  const cx = 0.275;
  const parts: THREE.BufferGeometry[] = [
    // Cast base collar + painted wooden post + pyramidal finial cap.
    tinted(new THREE.BoxGeometry(0.16, 0.05, 0.16).translate(px, 0.025, 0), IRON),
    tinted(new THREE.BoxGeometry(0.125, 0.1, 0.125).translate(px, 0.1, 0), POST_TRIM),
    tinted(new THREE.BoxGeometry(0.1, 2.24, 0.1).translate(px, 1.12, 0), POST_CREAM),
    tinted(new THREE.BoxGeometry(0.14, 0.045, 0.14).translate(px, 2.26, 0), POST_TRIM),
    tinted(new THREE.BoxGeometry(0.09, 0.055, 0.09).translate(px, 2.31, 0), POST_CREAM),
    // Horizontal cross-arm with left colonial tail (-0.68) out to +0.84 + end caps.
    tinted(new THREE.BoxGeometry(1.52, 0.085, 0.085).translate(0.08, 2.1, 0), POST_CREAM),
    tinted(new THREE.BoxGeometry(0.04, 0.11, 0.11).translate(-0.7, 2.1, 0), POST_TRIM),
    tinted(new THREE.BoxGeometry(0.04, 0.11, 0.11).translate(0.86, 2.1, 0), POST_TRIM),
    tinted(brace, POST_TRIM),
    // Twin dark-iron hanging rods symmetrically centered on the plaque, well clear of the brace.
    tinted(new THREE.BoxGeometry(0.024, 0.18, 0.024).translate(cx - 0.3, 1.98, 0), IRON),
    tinted(new THREE.BoxGeometry(0.024, 0.18, 0.024).translate(cx + 0.3, 1.98, 0), IRON),
    // Solid framed hanging sign board (0.94 x 0.70 x 0.036 m) centered at x = +0.275, y = 1.54.
    tinted(new THREE.BoxGeometry(0.94, 0.7, 0.036).translate(cx, 1.54, 0), BOARD_FRAME),
  ];
  return mergeGeometries(parts)!;
}

/** Front and back sign faces merged into one double-sided geometry (no mirrored back text). */
export function buildForSaleFaces(): THREE.BufferGeometry {
  const cx = 0.275;
  const front = new THREE.PlaneGeometry(0.89, 0.66).translate(cx, 1.54, 0.02);
  const back = new THREE.PlaneGeometry(0.89, 0.66).rotateY(Math.PI).translate(cx, 1.54, -0.02);
  return mergeGeometries([front, back])!;
}

/** Top-down FOR SALE backing slab so the overhead badge has real frame thickness. */
export function buildForSaleTopBacking(): THREE.BufferGeometry {
  return tinted(new THREE.BoxGeometry(2.68, 0.08, 1.02).translate(0, 2.36, 0), BOARD_FRAME);
}

/** Places framed entrance marquee, street-facing side fascia, doorway trim & roof sign on an L station tower. */
export function addStationTowerSigns(
  scene: THREE.Scene,
  r: Railway,
  s: Station,
  t: Station['towers'][number],
  z0: number,
  fade: RailFade | undefined,
  litMats: THREE.MeshStandardMaterial[],
): void {
  const wrap = <M extends THREE.Material>(m: M): M => (fade ? (fade.material(m) as M) : m);
  const steelMat = wrap(new THREE.MeshLambertMaterial({ color: STEEL_DARK }));
  const trimMat = wrap(new THREE.MeshLambertMaterial({ color: STEEL_TRIM }));
  const tealMat = wrap(new THREE.MeshLambertMaterial({ color: TRANSIT_TEAL }));

  const cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2;
  const wX = t.x1 - t.x0, wY = t.y1 - t.y0;

  const addBox = (mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const m = new THREE.Mesh(UNIT_BOX, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    scene.add(m);
  };

  const lightboxMat = (variant: 'entry' | 'fascia' | 'roof') => {
    const map = stationSignTexture(s.name, variant);
    const mat = new THREE.MeshStandardMaterial({
      map,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.14,
      roughness: 0.45,
      metalness: 0.06,
      envMapIntensity: 0.35,
    });
    litMats.push(mat);
    return wrap(mat);
  };

  // 1. Framed top-down roof sign housing + face (readable at 44 m overhead).
  const roofH = 0.12, roofY = z0 + 2.25;
  const roofW = r.axis === 'v' ? 0.94 : 4.06, roofD = r.axis === 'v' ? 4.06 : 0.94;
  addBox(steelMat, cx, roofY + roofH / 2, cy, roofW, roofH, roofD);
  const roofFace = new THREE.Mesh(new THREE.PlaneGeometry(3.92, 0.84), lightboxMat('roof'));
  roofFace.rotation.x = -Math.PI / 2;
  if (r.axis === 'v') roofFace.rotation.z = Math.PI / 2;
  roofFace.position.set(cx, roofY + roofH + 0.008, cy);
  roofFace.matrixAutoUpdate = false;
  roofFace.updateMatrix();
  scene.add(roofFace);

  // 2. Entrance doorway portal trim + illuminated entrance marquee on the exit end of the tower.
  const entryMat = lightboxMat('entry');
  const fasciaMat = lightboxMat('fascia');
  const outSign = r.axis === 'v' ? (cx > r.pos ? 1 : -1) : (cy > r.pos ? 1 : -1);

  if (r.axis === 'v') {
    // Exit is at south face (y = t.y1); street-facing long side is at x = outSign > 0 ? t.x1 : t.x0.
    const ey = t.y1;
    // Recessed dark doorway surround + coastal-teal transom stripe.
    addBox(steelMat, cx - 0.72, 1.35, ey + 0.04, 0.14, 2.7, 0.1);
    addBox(steelMat, cx + 0.72, 1.35, ey + 0.04, 0.14, 2.7, 0.1);
    addBox(steelMat, cx, 2.72, ey + 0.06, 1.62, 0.14, 0.14);
    addBox(tealMat, cx, 2.61, ey + 0.05, 1.36, 0.08, 0.08);
    // Entrance marquee cabinet + drip hood at y = 3.24 m.
    addBox(steelMat, cx, 3.24, ey + 0.08, wX - 0.06, 0.72, 0.16);
    addBox(trimMat, cx, 3.62, ey + 0.1, wX + 0.02, 0.06, 0.22);
    const entryFace = new THREE.Mesh(new THREE.PlaneGeometry(wX - 0.14, 0.64), entryMat);
    entryFace.position.set(cx, 3.24, ey + 0.165);
    entryFace.matrixAutoUpdate = false;
    entryFace.updateMatrix();
    scene.add(entryFace);

    // Street-facing long side fascia sign at y = 4.25 m.
    const sx = outSign > 0 ? t.x1 : t.x0;
    addBox(steelMat, sx + outSign * 0.07, 4.25, cy, 0.14, 0.78, wY - 0.56);
    addBox(trimMat, sx + outSign * 0.09, 4.66, cy, 0.18, 0.055, wY - 0.48);
    const sideFace = new THREE.Mesh(new THREE.PlaneGeometry(wY - 0.66, 0.7), fasciaMat);
    sideFace.position.set(sx + outSign * 0.145, 4.25, cy);
    sideFace.rotation.y = outSign > 0 ? Math.PI / 2 : -Math.PI / 2;
    sideFace.matrixAutoUpdate = false;
    sideFace.updateMatrix();
    scene.add(sideFace);
  } else {
    // Horizontal L: exit is at east face (x = t.x1); street-facing long side is at y = outSign > 0 ? t.y1 : t.y0.
    const ex = t.x1;
    addBox(steelMat, ex + 0.04, 1.35, cy - 0.72, 0.1, 2.7, 0.14);
    addBox(steelMat, ex + 0.04, 1.35, cy + 0.72, 0.1, 2.7, 0.14);
    addBox(steelMat, ex + 0.06, 2.72, cy, 0.14, 0.14, 1.62);
    addBox(tealMat, ex + 0.05, 2.61, cy, 0.08, 0.08, 1.36);
    addBox(steelMat, ex + 0.08, 3.24, cy, 0.16, 0.72, wY - 0.06);
    addBox(trimMat, ex + 0.1, 3.62, cy, 0.22, 0.06, wY + 0.02);
    const entryFace = new THREE.Mesh(new THREE.PlaneGeometry(wY - 0.14, 0.64), entryMat);
    entryFace.position.set(ex + 0.165, 3.24, cy);
    entryFace.rotation.y = Math.PI / 2;
    entryFace.matrixAutoUpdate = false;
    entryFace.updateMatrix();
    scene.add(entryFace);

    const sy = outSign > 0 ? t.y1 : t.y0;
    addBox(steelMat, cx, 4.25, sy + outSign * 0.07, wX - 0.56, 0.78, 0.14);
    addBox(trimMat, cx, 4.66, sy + outSign * 0.09, wX - 0.48, 0.055, 0.18);
    const sideFace = new THREE.Mesh(new THREE.PlaneGeometry(wX - 0.66, 0.7), fasciaMat);
    sideFace.position.set(cx, 4.25, sy + outSign * 0.145);
    sideFace.rotation.y = outSign > 0 ? 0 : Math.PI;
    sideFace.matrixAutoUpdate = false;
    sideFace.updateMatrix();
    scene.add(sideFace);
  }
}
