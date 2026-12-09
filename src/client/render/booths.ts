// Gang payphones: an architectural brushed-aluminum hooded phone kiosk on a flanged curb pedestal,
// with tinted glazed privacy wings, backlit blue PHONE canopy signage (and crisp top-down handset
// sign), stainless keypad faceplate, sculpted handset + cord, and gang turf stripe. A phone ringing
// for you blinks its beacon lamp, shakes its handset, and lights the sidewalk. Redrock keeps its
// Western timber WANTED job post with swinging brass bell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RULES } from '../../shared/packs';
import { type Booth, gangColor } from '../../shared/world/gangSpots';
import { groundAt } from '../../shared/world/terrain';
import { phoneFasciaTexture, phoneTopTexture, phoneUnitTexture } from './kioskArt';
import type { TileBatches } from './tileBatches';
import type { ParticleLayer } from './particles';
import { tinted } from './roadSigns';

const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
/** Seconds from one ring to the next. */
const RING_CYCLE = 6;

const tBox = (w: number, h: number, d: number, x: number, y: number, z: number, col: string) =>
  tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);

/** A WANTED bill for a Redrock job post's board: the header, a likeness, the reward. */
function posterTexture(reward: string): THREE.Texture {
  if (typeof HTMLCanvasElement === 'undefined') return new THREE.DataTexture(new Uint8Array([230, 220, 192, 255]), 1, 1);
  const c = document.createElement('canvas');
  c.width = 96; c.height = 136;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e6dcc0'; g.fillRect(0, 0, 96, 136);
  g.fillStyle = 'rgba(120,90,50,0.25)'; g.fillRect(0, 0, 96, 6); g.fillRect(0, 130, 96, 6);
  g.fillStyle = '#2a1e14'; g.textAlign = 'center';
  g.font = '700 22px Rockwell, Georgia, serif'; g.fillText('WANTED', 48, 26);
  g.fillStyle = '#8a7a62'; g.fillRect(24, 34, 48, 52);
  g.fillStyle = '#3e2c1a';
  g.beginPath(); g.arc(48, 56, 13, 0, Math.PI * 2); g.fill();
  g.fillRect(30, 70, 36, 16);
  g.fillStyle = '#2a1e14'; g.font = '700 13px Georgia, serif'; g.fillText('DEAD OR ALIVE', 48, 104);
  g.font = '700 18px Rockwell, Georgia, serif'; g.fillText(reward, 48, 124);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface ModernBoothKit {
  body: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  handsetGeo: THREE.BufferGeometry;
  lampGeo: THREE.BufferGeometry;
  topSign: THREE.BufferGeometry;
  fascia: THREE.BufferGeometry;
  faceplate: THREE.BufferGeometry;
  soffit: THREE.BufferGeometry;
}

let modernKitCache: ModernBoothKit | undefined;

/** Builds shared static geometries for Bayhaven's modern brushed-aluminum curbside payphone kiosk. */
function modernBoothKit(): ModernBoothKit {
  if (modernKitCache) return modernKitCache;
  const STEEL = '#3a4148', ALUM = '#a4abb3', ALUM_DK = '#666e77', BLUE = '#1a4c96';
  const DARK = '#24282e', CHROME = '#c4cbd2', YELLOW = '#d8a62a';

  // Local +X points toward the street curb; the phone faces -X (sidewalk) where the player stands.
  const body = mergeGeometries([
    // Bolted curb anchor flange, tapered base sleeve, structural support pole & cable conduit.
    tBox(0.30, 0.04, 0.30, 0.28, 0.02, 0, STEEL),
    tBox(0.20, 0.18, 0.20, 0.28, 0.13, 0, ALUM_DK),
    tBox(0.13, 2.34, 0.13, 0.28, 1.24, 0, ALUM_DK),
    tBox(0.036, 2.26, 0.036, 0.22, 1.18, -0.09, STEEL),
    // Brushed-aluminum acoustic rear wall + top/bottom perimeter frame rails + front wing mullions.
    tBox(0.06, 1.38, 0.96, 0.20, 1.56, 0, ALUM),
    tBox(0.03, 1.28, 0.86, 0.165, 1.56, 0, ALUM_DK),
    forWing(-0.46), forWing(0.46),
    // Writing/directory shelf below phone + tucked yellow Bayhaven Phone Directory binder!
    tBox(0.36, 0.045, 0.88, 0.01, 0.90, 0, ALUM),
    tBox(0.24, 0.075, 0.30, 0.04, 0.835, -0.18, YELLOW),
    tBox(0.22, 0.065, 0.28, 0.04, 0.835, -0.18, '#e8e2d2'),
    // Main stainless steel payphone vault box + chrome cradle hook + armored handset cord loop.
    tBox(0.16, 0.62, 0.38, 0.10, 1.44, -0.02, DARK),
    tBox(0.14, 0.58, 0.34, 0.08, 1.44, -0.02, ALUM),
    tBox(0.06, 0.05, 0.06, 0.01, 1.58, 0.21, CHROME),
    tBox(0.028, 0.32, 0.028, 0.03, 1.16, 0.20, CHROME),
    tBox(0.035, 0.035, 0.14, 0.04, 1.02, 0.13, CHROME),
    // Stepped overhanging canopy frame (Payphone Blue fascia housing + aluminum crown).
    tBox(1.00, 0.05, 1.38, -0.10, 2.26, 0, ALUM_DK),
    tBox(0.96, 0.22, 1.34, -0.10, 2.39, 0, BLUE),
    tBox(1.02, 0.035, 1.40, -0.10, 2.51, 0, ALUM),
    // Ring beacon base collar atop canopy edge.
    tBox(0.26, 0.04, 0.18, -0.10, 2.54, -0.58, STEEL),
  ].flat())!;

  function forWing(z: number): THREE.BufferGeometry[] {
    return [
      tBox(0.54, 0.055, 0.055, -0.08, 0.90, z, ALUM),
      tBox(0.54, 0.055, 0.055, -0.08, 2.22, z, ALUM),
      tBox(0.055, 1.36, 0.055, -0.34, 1.56, z, ALUM),
      tBox(0.48, 0.04, 0.03, -0.08, 1.46, z, BLUE), // subtle blue etched safety band
    ];
  }

  // Translucent tinted glass/acrylic privacy side wings.
  const glass = mergeGeometries([
    new THREE.BoxGeometry(0.46, 1.24, 0.018).translate(-0.08, 1.56, -0.46),
    new THREE.BoxGeometry(0.46, 1.24, 0.018).translate(-0.08, 1.56, 0.46),
  ])!;

  // Sculpted 3-part contoured black handset (merged so it vibrates cleanly as one mesh!).
  const handsetGeo = mergeGeometries([
    new THREE.BoxGeometry(0.045, 0.26, 0.045),                          // grip bar
    new THREE.BoxGeometry(0.075, 0.075, 0.065).translate(0.02, 0.11, 0), // earpiece cup
    new THREE.BoxGeometry(0.075, 0.075, 0.065).translate(0.02, -0.11, 0), // mouthpiece cup
  ])!;

  // Domed status ring beacon lamp atop the canopy collar.
  const lampGeo = new THREE.BoxGeometry(0.22, 0.10, 0.14).translate(0, 0.05, 0);

  // Top-down Payphone Blue handset + PHONE canopy sign (readable from 44 m top-down camera).
  const topSign = new THREE.PlaneGeometry(0.88, 1.26).rotateX(-Math.PI / 2).translate(-0.12, 2.532, 0);

  // Illuminated vertical PHONE fascia strips on sidewalk front (-X) and both sides (±Z).
  const fascia = mergeGeometries([
    new THREE.PlaneGeometry(1.24, 0.19).rotateY(-Math.PI / 2).translate(-0.585, 2.39, 0),
    new THREE.PlaneGeometry(0.86, 0.19).translate(-0.10, 2.39, 0.675),
    new THREE.PlaneGeometry(0.86, 0.19).rotateY(Math.PI).translate(-0.10, 2.39, -0.675),
  ])!;

  // Brushed-steel payphone faceplate facing -X (keypad, rate card, coin slots & coin return).
  const faceplate = new THREE.PlaneGeometry(0.32, 0.54).rotateY(-Math.PI / 2).translate(0.008, 1.44, -0.02);

  // Warm overhead booth soffit light panel inside the canopy ceiling.
  const soffit = new THREE.PlaneGeometry(0.54, 0.82).rotateX(Math.PI / 2).translate(-0.08, 2.23, 0);

  return (modernKitCache = { body, glass, handsetGeo, lampGeo, topSign, fascia, faceplate, soffit });
}

// Static kiosk parts share the street batches, including the shadow and mirror passes.
export function addPhoneKiosks(batches: TileBatches, booths: Booth[]): void {
  if (!booths.length || RULES.jobPost === 'post') return;
  const kit = modernBoothKit(), pose = new THREE.Object3D();
  const stripe = new THREE.MeshLambertMaterial();
  const vMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#8ab8cf', transparent: true, opacity: 0.36, roughness: 0.14, metalness: 0.2, depthWrite: false });
  const topMat = new THREE.MeshBasicMaterial({ map: phoneTopTexture() });
  const fasciaTex = phoneFasciaTexture();
  const fasciaMat = new THREE.MeshStandardMaterial({ map: fasciaTex, emissive: '#ffffff', emissiveMap: fasciaTex, emissiveIntensity: 0.42, roughness: 0.32 });
  const unitMat = new THREE.MeshStandardMaterial({ map: phoneUnitTexture(), roughness: 0.42, metalness: 0.25 });
  const soffitMat = new THREE.MeshBasicMaterial({ color: '#f4ebd4' });

  const distant = mergeGeometries([
    tBox(0.15, 2.34, 0.15, 0.28, 1.17, 0, '#656e75'),
    tBox(0.24, 1.38, 0.96, 0.14, 1.56, 0, '#879299'),
    tBox(1.05, 0.27, 1.38, -0.10, 2.4, 0, '#215493'),
  ])!;
  for (const b of booths) {
    const slots = [
      batches.add(b.x, b.y, 'solid', kit.body, vMat),
      batches.add(b.x, b.y, 'glow', kit.glass, glassMat),
      batches.add(b.x, b.y, 'glow', kit.topSign, topMat),
      batches.add(b.x, b.y, 'glow', kit.fascia, fasciaMat),
      batches.add(b.x, b.y, 'glow', kit.faceplate, unitMat),
      batches.add(b.x, b.y, 'glow', kit.soffit, soffitMat),
    ];
    const far = batches.add(b.x, b.y, 'solid', distant);
    batches.lod(b.x, b.y, slots, [far]);
    slots.push(far);
    const band = batches.add(b.x, b.y, 'solid', box, stripe);
    batches.afterBuild(() => {
      pose.position.set(b.x, groundAt(b.x, b.y), b.y);
      pose.rotation.y = -b.angle;
      pose.updateMatrix();
      for (const slot of slots) slot.setMatrix(pose.matrix);
      band.setColor(new THREE.Color(gangColor(b.gang)));
      band.setMatrix(pose.matrix.clone().multiply(new THREE.Matrix4().makeScale(0.08, 0.22, 1.38).setPosition(0.37, 2.28, 0)));
    });
  }
}

interface Phone { booth: Booth; lamp: THREE.Mesh; handset: THREE.Mesh; on: THREE.MeshBasicMaterial; color: THREE.Color; baseY: number }

export class Booths {
  private phones: Phone[] = [];
  private t = 0;

  constructor(scene: THREE.Scene, readonly booths: Booth[]) {
    const post = RULES.jobPost === 'post';
    const wood = new THREE.MeshLambertMaterial({ color: '#6b4a2e' });
    const posters = post ? ['$500', '$250', '$1000', '$100'].map((r) => new THREE.MeshLambertMaterial({ map: posterTexture(r) })) : [];
    const brass = new THREE.MeshLambertMaterial({ color: '#b58a3a' });

    const kit = post ? undefined : modernBoothKit();
    const handsetMat = new THREE.MeshStandardMaterial({ color: '#1e2126', roughness: 0.45, metalness: 0.15 });
    const offMat = new THREE.MeshLambertMaterial({ color: '#3b4046' });

    for (const b of booths) {
      const color = gangColor(b.gang);
      const g = new THREE.Group();
      const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.scale.set(sx, sy, sz);
        m.castShadow = geo === box || geo === kit?.body;
        g.add(m);
        return m;
      };
      if (post) {
        // Redrock job post: timber post with notice board, gang flag & swinging bell (untouched).
        part(box, wood, 0.3, 0, 0, 0.18, 2.8, 0.18);
        const board = new THREE.Group();
        board.position.set(0.22, 0.9, 0);
        board.rotation.z = -0.85;
        g.add(board);
        const onBoard = (mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
          const m = new THREE.Mesh(box, mat);
          m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; board.add(m);
        };
        onBoard(wood, 0, 0, 0, 0.08, 1.0, 1.1);
        for (const z of [-0.26, 0.26]) onBoard(posters[(Math.round(b.x + b.y + z * 10) % posters.length + posters.length) % posters.length], -0.05, 0.22, z, 0.02, 0.62, 0.44);
        part(box, wood, 0.1, 2.6, 0, 0.7, 0.08, 0.08);
        part(box, new THREE.MeshLambertMaterial({ color }), 0.32, 2.2, 0.35, 0.03, 0.5, 0.6);
        const bell = part(box, brass, -0.15, 2.25, 0, 0.22, 0.3, 0.22);
        const on = new THREE.MeshBasicMaterial({ color });
        g.position.set(b.x, groundAt(b.x, b.y), b.y);
        g.rotation.y = -b.angle;
        scene.add(g);
        bell.userData.off = brass;
        this.phones.push({ booth: b, lamp: bell, handset: bell, on, color: new THREE.Color(color), baseY: 2.25 });
        continue;
      }
      // Only the animated handset and blinking beacon need individual meshes.
      const hs = part(kit!.handsetGeo, handsetMat, -0.02, 1.48, 0.21);
      const on = new THREE.MeshBasicMaterial({ color });
      const lamp = part(kit!.lampGeo, offMat, -0.10, 2.55, -0.58);
      g.position.set(b.x, groundAt(b.x, b.y), b.y);
      g.rotation.y = -b.angle;
      scene.add(g);
      lamp.userData.off = offMat;
      this.phones.push({ booth: b, lamp, handset: hs, on, color: new THREE.Color(color), baseY: 1.48 });
    }
  }

  /** True on the frame a new ring begins: the moment for the ring sound. */
  newRing = false;

  /** Blinks and shakes the phones ringing for the local player. */
  update(dt: number, ringing: (b: Booth) => boolean, glow: ParticleLayer, night: number, me?: { x: number; y: number } | null): void {
    this.newRing = (this.t + dt) % RING_CYCLE < this.t % RING_CYCLE;
    this.t += dt;
    // An American phone's cadence: a 2 s ring, then 4 s quiet.
    const burst = this.t % RING_CYCLE < 2;
    for (const p of this.phones) {
      const calling = ringing(p.booth);
      if (p.lamp !== p.handset) {
        const near = !me || (me.x - p.booth.x) ** 2 + (me.y - p.booth.y) ** 2 < 112 ** 2;
        p.handset.visible = near;
        p.lamp.visible = near || calling;
        if (!near && !calling) continue;
      }
      const ring = calling && burst;
      if (p.lamp === p.handset) {
        p.lamp.rotation.x = ring ? Math.sin(this.t * 14) * 0.5 : 0;
        p.lamp.material = ringing(p.booth) ? p.on : p.lamp.userData.off;
      } else {
        p.lamp.material = ring ? p.on : p.lamp.userData.off;
        p.handset.position.y = p.baseY + (ring ? Math.sin(this.t * 90) * 0.015 : 0);
      }
      if (ringing(p.booth)) glow.put(p.booth.x, p.booth.y, 0.08, 3 + night * 3, 1, 0, p.color.r, p.color.g, p.color.b, (ring ? 0.4 : 0.18) + night * 0.25);
    }
  }
}
