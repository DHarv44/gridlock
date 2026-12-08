// Architectural Gas & Go storefront facade: dark basalt pilasters, cantilevered walkway canopy
// with glowing crimson LED accent & tension tie-rods, storefront bollards, and the signature
// subtle Barad-dûr twin-spire entrance parapet cradling a glowing Eye-of-Oil medallion.
import * as THREE from 'three';
import type { Lot } from '../../shared/world/cityTypes';
import type { GasLayout } from '../../shared/world/gas';
import { groundAt } from '../../shared/world/terrain';
import { gasEyeMedallionTexture, gasStoreFasciaTexture } from './gasStationArt';
import { playerFade } from './playerFade';

const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const PLANE = new THREE.PlaneGeometry(1, 1);

export interface StorefrontMats {
  basalt: THREE.Material;
  slate: THREE.Material;
  trim: THREE.Material;
  ivory: THREE.Material;
  red: THREE.Material;
  gold: THREE.Material;
  ledRed: THREE.MeshStandardMaterial;
  ledWhite: THREE.MeshStandardMaterial;
  fascia: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
}

/** Shared materials for the Gas & Go architectural storefront + Barad-dûr entrance crown. */
export function makeStorefrontMats(): StorefrontMats {
  const fTex = gasStoreFasciaTexture();
  const eTex = gasEyeMedallionTexture();
  const fade = <M extends THREE.Material>(m: M): M => playerFade.wrap(m);
  return {
    basalt: fade(new THREE.MeshLambertMaterial({ color: '#272b31' })),
    slate: fade(new THREE.MeshLambertMaterial({ color: '#393f47' })),
    trim: fade(new THREE.MeshLambertMaterial({ color: '#58606a' })),
    ivory: fade(new THREE.MeshLambertMaterial({ color: '#d4cec2' })),
    red: fade(new THREE.MeshLambertMaterial({ color: '#be3024' })),
    gold: fade(new THREE.MeshLambertMaterial({ color: '#c98f26' })),
    ledRed: fade(new THREE.MeshStandardMaterial({ color: '#cf2d20', emissive: '#ff3b22', emissiveIntensity: 0.25, roughness: 0.35 })),
    ledWhite: fade(new THREE.MeshStandardMaterial({ color: '#ece6d8', emissive: '#fff2d8', emissiveIntensity: 0.35, roughness: 0.3 })),
    fascia: fade(new THREE.MeshStandardMaterial({
      map: fTex, emissive: '#ffffff', emissiveMap: fTex, emissiveIntensity: 0.16, roughness: 0.42, metalness: 0.06,
    })),
    eye: fade(new THREE.MeshStandardMaterial({
      map: eTex, emissive: '#ff9a2e', emissiveMap: eTex, emissiveIntensity: 0.42, transparent: true, alphaTest: 0.15, roughness: 0.3,
    })),
  };
}

/** Adds the QuikTrip-meets-Dark-Tower architectural storefront onto a gas station kiosk's front wall. */
export function addGasStorefront(group: THREE.Group, lot: Lot, L: GasLayout, m: StorefrontMats): void {
  const b = lot.building!.rect;
  const [dx, dy] = L.dir;
  const fw = L.along ? b.x1 - b.x0 : b.y1 - b.y0;
  const wx = dx > 0 ? b.x1 : dx < 0 ? b.x0 : (b.x0 + b.x1) / 2;
  const wy = dy > 0 ? b.y1 : dy < 0 ? b.y0 : (b.y0 + b.y1) / 2;
  const gy = groundAt(wx, wy);

  // Local frame: origin on front wall center at ground; +Z faces the forecourt, +X runs along the front.
  const root = new THREE.Group();
  root.position.set(wx, gy, wy);
  root.rotation.y = Math.atan2(dx, dy);

  const box = (mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(BOX, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(rx, 0, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
  };

  const kh = 4.2; // kiosk wall height (world/placegen.ts)

  // 1. Dark basalt corner pilasters, split stone base wainscot (open across the walk-in door), and cornice.
  const wingW = Math.max(0.4, fw / 2 - 1.15);
  for (const s of [-1, 1]) {
    const wx2 = s * (1.15 + wingW / 2);
    box(m.basalt, wx2, 0, 0.08, wingW + 0.08, 0.85, 0.16);
    box(m.trim, wx2, 0.85, 0.1, wingW + 0.14, 0.08, 0.2);
  }
  box(m.slate, 0, kh - 0.12, 0.12, fw + 0.3, 0.24, 0.34);
  box(m.trim, 0, kh + 0.12, 0.14, fw + 0.38, 0.09, 0.4);
  for (const s of [-1, 1]) {
    box(m.slate, s * (fw / 2 - 0.28), 0, 0.14, 0.58, kh + 0.16, 0.28);
    // Bold entrance tower stone piers flanking the center doorway & tower crown.
    box(m.basalt, s * 1.82, 0, 0.22, 0.56, 5.45, 0.44);
    box(m.trim, s * 1.82, 5.45, 0.24, 0.66, 0.1, 0.52);
  }

  // 2. Cantilevered modern walkway canopy + ivory soffit LEDs + crimson LED accent strip + steel tie-rods.
  const cw = Math.max(4.6, fw - 0.24), cd = 1.75;
  box(m.ivory, 0, 2.86, cd / 2, cw - 0.12, 0.06, cd - 0.12);
  box(m.basalt, 0, 2.92, cd / 2, cw, 0.24, cd);
  box(m.trim, 0, 3.16, cd / 2, cw + 0.08, 0.06, cd + 0.08);
  // Glowing crimson accent band wrapping the walkway canopy rim.
  box(m.ledRed, 0, 2.93, cd + 0.015, cw + 0.04, 0.075, 0.04);
  for (const s of [-1, 1]) box(m.ledRed, s * (cw / 2 + 0.015), 2.93, cd / 2, 0.04, 0.075, cd + 0.04);
  // Recessed LED soffit downlights along the underside of the walkway canopy.
  const lights = Math.max(3, Math.floor(cw / 2.6));
  for (let i = 0; i < lights; i++) {
    const lx = -cw / 2 + ((i + 0.5) * cw) / lights;
    box(m.ledWhite, lx, 2.845, cd * 0.54, 0.48, 0.025, 0.26);
  }
  // Angled steel tension tie-rods supporting the cantilevered canopy (QuikTrip detail).
  const rods = fw >= 11 ? [-fw * 0.36, -1.65, 1.65, fw * 0.36] : [-1.65, 1.65];
  for (const rx of rods) {
    box(m.trim, rx, 3.16, cd * 0.8, 0.045, 1.62, 0.045, -Math.PI / 3.2, 0);
  }

  // 3. Protective black steel storefront bollards guarding the walkway (clear of the central doorway).
  for (let x = 2.05; x <= fw / 2 - 0.6; x += 1.65) {
    for (const s of [-1, 1]) {
      box(m.basalt, s * x, 0, cd + 0.25, 0.14, 0.88, 0.14);
      box(m.gold, s * x, 0.72, cd + 0.25, 0.155, 0.08, 0.155);
    }
  }

  // 4. Center Entrance Parapet & Subtle Barad-dûr Twin-Spire Crown cradling the glowing Eye of Oil.
  box(m.basalt, 0, 3.22, 0.18, 3.9, 2.18, 0.42);
  box(m.slate, 0, 5.4, 0.18, 3.4, 0.34, 0.46);
  box(m.trim, 0, 5.74, 0.2, 3.54, 0.08, 0.52);
  // Illuminated GAS & GO storefront fascia box mounted cleanly above the walkway canopy.
  box(m.basalt, 0, 3.55, 0.42, 3.44, 1.12, 0.16);
  const sign = new THREE.Mesh(PLANE, m.fascia);
  sign.position.set(0, 4.11, 0.51);
  sign.scale.set(3.32, 1.02, 1);
  sign.updateMatrix(); sign.matrixAutoUpdate = false;
  root.add(sign);

  // Subtle stepped dark-steel Barad-dûr twin spires curving upward on either side of the Eye.
  for (const s of [-1, 1]) {
    // Lower pedestal buttress -> mid tapered horn -> slender angled spire tip.
    box(m.basalt, s * 1.18, 5.78, 0.18, 0.42, 0.48, 0.34);
    box(m.slate, s * 1.12, 6.24, 0.18, 0.28, 0.52, 0.26, 0, s * 0.12);
    box(m.basalt, s * 1.04, 6.72, 0.18, 0.16, 0.46, 0.18, 0, s * 0.22);
    // Subtle ember-gold inner highlight trim facing the Eye.
    box(m.gold, s * 0.96, 5.84, 0.22, 0.045, 0.78, 0.08, 0, s * 0.12);
  }
  // Curved dark-iron lower cradle bridge between the twin horns.
  box(m.basalt, 0, 5.8, 0.18, 1.96, 0.16, 0.24);
  box(m.ledRed, 0, 5.95, 0.22, 1.56, 0.05, 0.08);

  // Double-sided glowing Eye-of-Oil medallion suspended cleanly inside the twin-spire crown.
  for (const side of [1, -1]) {
    const eye = new THREE.Mesh(PLANE, m.eye);
    eye.position.set(0, 6.46, 0.18 + side * 0.06);
    eye.scale.set(1.48, 1.02, 1);
    if (side < 0) eye.rotation.y = Math.PI;
    eye.updateMatrix(); eye.matrixAutoUpdate = false;
    root.add(eye);
  }
  // Compact dark steel core behind the medallion center so it reads solid edge-on without peeking corners.
  box(m.basalt, 0, 6.22, 0.18, 0.64, 0.46, 0.1);

  root.updateMatrix();
  root.matrixAutoUpdate = false;
  group.add(root);
}
