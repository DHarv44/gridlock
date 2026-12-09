// Sidewalk ATMs mounted flush on shop walls: architectural brushed-stainless Bayhaven Trust enclosure,
// overhanging privacy sun-hood, glowing backlit banking screen, angled stainless PIN pad with colored
// function keys, glowing emerald card reader bezel, recessed cash dispenser, and illuminated green ATM
// topper canopy (both eye-level front fascia and upright top-down "ATM" roof header).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TileBatches } from './tileBatches';
import type { Atm } from '../../shared/world/atms';
import { DIR_VEC } from '../../shared/world/cityTypes';
import { groundAt } from '../../shared/world/terrain';
import { atmFasciaTexture, atmKeypadTexture, atmScreenTexture, atmTopTexture } from './kioskArt';
import { tinted } from './roadSigns';

const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const tBox = (w: number, h: number, d: number, x: number, y: number, z: number, col: string) =>
  tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);

interface AtmKit {
  body: THREE.BufferGeometry;
  screen: THREE.BufferGeometry;
  keypad: THREE.BufferGeometry;
  fascia: THREE.BufferGeometry;
  led: THREE.BufferGeometry;
}

let atmKitCache: AtmKit | undefined;

/** Builds shared static geometries for wall-mounted Bayhaven Trust ATMs (+X faces sidewalk). */
function atmKit(): AtmKit {
  if (atmKitCache) return atmKitCache;
  const STEEL = '#a2a9b0', STEEL_LT = '#c0c6cc', SLATE = '#2b3036', TRIM = '#495058', GREEN = '#197349';

  const body = mergeGeometries([
    // Architectural dark-slate wall surround bezel (flush against shop wall at x = -0.22) & kick-plinth.
    tBox(0.08, 2.18, 1.06, -0.21, 1.09, 0, SLATE),
    tBox(0.46, 0.16, 0.86, 0.0, 0.08, 0, SLATE),
    // Brushed stainless main ATM cabinet + upper recessed fascia surround (x = -0.22 .. +0.20).
    tBox(0.42, 1.78, 0.82, -0.01, 1.05, 0, STEEL),
    tBox(0.04, 1.18, 0.74, 0.19, 1.32, 0, TRIM),
    // Overhanging anti-glare privacy sun-hood framing the backlit monitor (y = 1.14..1.66).
    tBox(0.24, 0.045, 0.74, 0.27, 1.65, 0, SLATE),
    tBox(0.22, 0.50, 0.04, 0.26, 1.40, -0.35, SLATE),
    tBox(0.22, 0.50, 0.04, 0.26, 1.40, 0.35, SLATE),
    // Screen inner bezel + glowing card-reader & receipt-slot modules on the right side (z = +0.22).
    tBox(0.04, 0.38, 0.44, 0.21, 1.37, -0.09, SLATE),
    tBox(0.06, 0.13, 0.14, 0.22, 1.44, 0.22, SLATE),  // card reader block
    tBox(0.05, 0.07, 0.14, 0.215, 1.26, 0.22, SLATE), // receipt printer bezel
    tBox(0.02, 0.015, 0.10, 0.235, 1.26, 0.22, STEEL_LT),
    // Angled stainless PIN-pad console deck + protective privacy side shields (y = 0.88..1.04).
    tinted(new THREE.BoxGeometry(0.26, 0.055, 0.68).rotateZ(-0.26).translate(0.27, 0.98, 0), STEEL),
    tBox(0.24, 0.09, 0.03, 0.27, 1.03, -0.33, STEEL_LT),
    tBox(0.24, 0.09, 0.03, 0.27, 1.03, 0.33, STEEL_LT),
    // Recessed cash-dispenser shutter (y = 0.68) with stainless rim.
    tBox(0.05, 0.12, 0.34, 0.21, 0.68, -0.04, SLATE),
    tBox(0.025, 0.045, 0.28, 0.23, 0.68, -0.04, STEEL_LT),
    // Emerald-green ATM topper canopy (flush to wall at x = -0.22 .. +0.58) with charcoal crown & soffit.
    tBox(0.82, 0.045, 1.32, 0.17, 2.04, 0, SLATE),
    tBox(0.78, 0.22, 1.28, 0.17, 2.17, 0, GREEN),
    tBox(0.82, 0.035, 1.32, 0.17, 2.30, 0, SLATE),
  ])!;

  // Backlit monitor screen facing +X inside the privacy hood.
  const screen = new THREE.PlaneGeometry(0.38, 0.31).rotateY(Math.PI / 2).translate(0.235, 1.37, -0.09);

  // Tactile PIN pad graphic lying flush on the angled stainless console deck.
  const keypad = new THREE.PlaneGeometry(0.56, 0.20).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).rotateZ(-0.26).translate(0.278, 1.014, 0);

  // Illuminated front emerald-green "BAYHAVEN TRUST • ATM" canopy fascia facing +X.
  const fascia = new THREE.PlaneGeometry(1.20, 0.19).rotateY(Math.PI / 2).translate(0.566, 2.17, 0);

  // Glowing emerald card-reader entry lip + warm overhead task light bar under canopy.
  const led = mergeGeometries([
    new THREE.BoxGeometry(0.035, 0.024, 0.10).translate(0.252, 1.44, 0.22),
    new THREE.BoxGeometry(0.20, 0.02, 0.72).translate(0.22, 2.01, 0),
  ])!;

  return (atmKitCache = { body, screen, keypad, fascia, led });
}

export function addAtms(batches: TileBatches, atms: Atm[]): void {
  if (!atms.length) return;
  const kit = atmKit();
  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const screenTex = atmScreenTexture();
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const keypadMat = new THREE.MeshStandardMaterial({ map: atmKeypadTexture(), roughness: 0.42, metalness: 0.25 });
  const fasciaTex = atmFasciaTexture();
  const fasciaMat = new THREE.MeshStandardMaterial({ map: fasciaTex, emissive: '#ffffff', emissiveMap: fasciaTex, emissiveIntensity: 0.42, roughness: 0.32 });
  const ledMat = new THREE.MeshBasicMaterial({ color: '#4af0a0' });
  const topMat = new THREE.MeshBasicMaterial({ map: atmTopTexture() });

  const distant = mergeGeometries([
    tBox(0.46, 2.04, 0.91, 0, 1.02, 0, '#939ca4'),
    tBox(0.82, 0.28, 1.32, 0.17, 2.17, 0, '#197349'),
    tBox(0.05, 0.52, 0.65, 0.24, 1.35, 0, '#28363d'),
  ])!;
  const pose = new THREE.Object3D();
  for (const a of atms) {
    const slots = [
      batches.add(a.wx, a.wy, 'solid', kit.body, bodyMat),
      batches.add(a.wx, a.wy, 'glow', kit.screen, screenMat),
      batches.add(a.wx, a.wy, 'glow', kit.keypad, keypadMat),
      batches.add(a.wx, a.wy, 'glow', kit.fascia, fasciaMat),
      batches.add(a.wx, a.wy, 'glow', kit.led, ledMat),
    ];
    const top = batches.add(a.wx, a.wy, 'glow', flat, topMat);
    const far = batches.add(a.wx, a.wy, 'solid', distant);
    batches.lod(a.wx, a.wy, [...slots, top], [far]);
    slots.push(far);
    batches.afterBuild(() => {
      const [dx, dy] = DIR_VEC[a.dir], ground = groundAt(a.wx, a.wy);
      pose.position.set(a.wx, ground, a.wy);
      pose.rotation.y = -Math.atan2(dy, dx);
      pose.scale.setScalar(1);
      pose.updateMatrix();
      for (const slot of slots) slot.setMatrix(pose.matrix);
      pose.position.set(a.wx + dx * 0.17, ground + 2.322, a.wy + dy * 0.17);
      pose.scale.set(1.22, 1, 0.74);
      pose.rotation.y = dx * Math.PI / 2;
      pose.updateMatrix();
      top.setMatrix(pose.matrix);
    });
  }
}
