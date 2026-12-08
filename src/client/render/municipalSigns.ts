// Batch 1B municipal road signs: street-name blades (mast-arm & corner dual-blade posts),
// speed limit signs, pedestrian crosswalk signs, and school zone signs with live twin amber
// flashing beacons synced to Bayhaven's real calendar & clock.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Breakables } from '../../shared/world/breakables';
import type { City } from '../../shared/world/cityTypes';
import { type MunicipalSignLayout, municipalSigns, schoolZoneActive } from '../../shared/world/municipalSigns';
import { groundAt } from '../../shared/world/terrain';
import { byTile } from './instancing';
import {
  buildStreetBladeAtlas, crosswalkArrowTexture, crosswalkSignTexture,
  schoolPentagonTexture, schoolSpeedTexture, speedLimitTexture,
} from './municipalSignArt';
import type { ParticleLayer } from './particles';
import { signMaterial } from './roadSignArt';
import { aluminumExtrusion, mountBracket, roundedRect, tinted, uChannelPost } from './roadSigns';
import { bothSides, type BatchSlot, type TileBatches } from './tileBatches';

const GALV = '#91989f', GALV_DARK = '#5b6269', COLLAR = '#4c5258', ALUM_RIM = '#b5bac0', BRACKET = '#697077';
const LIGHTBOX = '#2a2e33', LIGHTBOX_RIM = '#3b4048', CLAMP_DARK = '#444a51', HANGER = '#767e86', CAP_CAST = '#7a828a';
const BEACON_BODY = '#22252a', BEACON_LIT = new THREE.Color('#ffaa18'), BEACON_DARK = new THREE.Color('#3a2a10');

const clamp = (y: number, zBack: number) => mountBracket(y, zBack, -0.034);

function shapeFace(shape: THREE.Shape, w: number, h: number, yCenter: number, z: number): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(shape, 2), pos = g.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = (pos.getX(i) + w / 2) / w; uv[i * 2 + 1] = (pos.getY(i) + h / 2) / h; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g.translate(0, yCenter, z);
}

function diamondShape(d: number): THREE.Shape {
  const h = d / 2, s = new THREE.Shape();
  s.moveTo(0, h); s.lineTo(h, 0); s.lineTo(0, -h); s.lineTo(-h, 0); s.closePath();
  return s;
}

function pentagonShape(w: number, h: number): THREE.Shape {
  const hw = w / 2, hh = h / 2, s = new THREE.Shape();
  s.moveTo(0, hh); s.lineTo(hw, hh * 0.23); s.lineTo(hw * 0.78, -hh); s.lineTo(-hw * 0.78, -hh); s.lineTo(-hw, hh * 0.23);
  s.closePath();
  return s;
}

/** Instanced UV-atlas material for street-name blades (1 draw call/tile; optional backlit glow). */
function atlasBladeMaterial(map: THREE.CanvasTexture, backlit = false): THREE.MeshStandardMaterial {
  const mat = signMaterial(map);
  if (backlit) {
    mat.emissive = new THREE.Color('#e2f5e6');
    mat.emissiveMap = map;
    mat.emissiveIntensity = 0;
  }
  mat.customProgramCacheKey = () => (backlit ? 'street-blade-lit' : 'street-blade-flat');
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aUvRect;')
      .replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = uv * aUvRect.zw + aUvRect.xy;\n#endif\n#ifdef USE_EMISSIVEMAP\n  vEmissiveMapUv = uv * aUvRect.zw + aUvRect.xy;\n#endif',
      );
  };
  return mat;
}

function buildCornerPostGeo(): THREE.BufferGeometry {
  const c = (rt: number, rb: number, h: number, y: number, col: string, seg = 8) =>
    tinted(new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, y, 0), col);
  const b = (w: number, h: number, d: number, y: number, col: string) =>
    tinted(new THREE.BoxGeometry(w, h, d).translate(0, y, 0), col);
  return mergeGeometries([
    c(0.068, 0.086, 0.13, 0.065, COLLAR), c(0.036, 0.038, 2.46, 1.32, GALV),
    c(0.056, 0.054, 0.075, 2.56, CAP_CAST, 10), c(0.026, 0.044, 0.05, 2.62, CAP_CAST),
    b(0.24, 0.042, 0.048, 2.655, BRACKET), b(0.24, 0.038, 0.048, 2.88, BRACKET),
    c(0.028, 0.03, 0.055, 2.92, CAP_CAST), b(0.048, 0.042, 0.24, 2.96, BRACKET),
    b(0.048, 0.036, 0.2, 3.185, BRACKET), c(0.034, 0.022, 0.045, 3.22, CAP_CAST),
    tinted(new THREE.SphereGeometry(0.036, 8, 6).translate(0, 3.26, 0), CAP_CAST),
    tinted(new THREE.ConeGeometry(0.018, 0.04, 8).translate(0, 3.3, 0), CAP_CAST),
  ])!;
}

function buildMastBoxGeo(): THREE.BufferGeometry {
  const b = (w: number, h: number, d: number, x: number, y: number, col: string) =>
    tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, 0), col);
  return mergeGeometries([
    b(1, 0.36, 0.1, 0, 0, LIGHTBOX), b(1.01, 0.022, 0.108, 0, 0.172, LIGHTBOX_RIM), b(1.01, 0.022, 0.108, 0, -0.172, LIGHTBOX_RIM),
    ...[-0.34, 0.34].flatMap((hx) => [
      b(0.042, 0.036, 0.046, hx, 0.195, BRACKET), b(0.018, 0.21, 0.024, hx, 0.295, HANGER), b(0.048, 0.2, 0.205, hx, 0.445, CLAMP_DARK),
    ]),
  ])!;
}

interface BladeInstance { x: number; y: number; z: number; angle: number; sx: number; name: string; signal?: number }
interface BeaconPair { x: number; y: number; z: number; fx: number; fy: number; left: BatchSlot; right: BatchSlot }

export class MunicipalSignsView {
  private beacons: BeaconPair[] = [];
  private mastMat: THREE.MeshStandardMaterial | null = null;
  private mastHandles = new Map<number, { mesh: THREE.InstancedMesh; idx: number; matrix: THREE.Matrix4 }[]>();
  private mastBackSlots = new Map<number, BatchSlot[]>();
  private lastPhase = -2;
  private lastGlow = -1;
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(scene: THREE.Scene, city: City, existing: Breakables, batches: TileBatches) {
    const layout = municipalSigns(city, existing);
    this.buildStaticSigns(batches, layout);
    this.buildSchoolSigns(batches, layout);
    this.buildStreetBlades(scene, batches, layout);
  }

  /** Speed Limit (25/35/45) and Pedestrian Crosswalk signs inside shared TileBatches. */
  private buildStaticSigns(batches: TileBatches, layout: MunicipalSignLayout): void {
    const zB = 0.026, dp = 0.014;
    const todo: { x: number; y: number; angle: number; slots: BatchSlot[] }[] = [];
    if (layout.speedSigns.length) {
      const sh = roundedRect(0.64, 0.8, 0.042);
      const hw = mergeGeometries([...uChannelPost(2.48), aluminumExtrusion(sh, 2.12, zB, dp, 2), ...clamp(1.86, zB), ...clamp(2.38, zB)])!;
      const face = shapeFace(sh, 0.64, 0.8, 2.12, zB + dp + 0.0015);
      const mats = { 25: signMaterial(speedLimitTexture(25)), 35: signMaterial(speedLimitTexture(35)), 45: signMaterial(speedLimitTexture(45)) } as const;
      for (const s of layout.speedSigns) todo.push({ x: s.x, y: s.y, angle: s.angle, slots: [batches.add(s.x, s.y, 'solid', hw), batches.add(s.x, s.y, 'solid', face, mats[s.mph])] });
    }
    if (layout.crosswalkSigns.length) {
      const dm = diamondShape(0.76), pl = roundedRect(0.54, 0.27, 0.03);
      const hw = mergeGeometries([...uChannelPost(2.58), aluminumExtrusion(dm, 2.26, zB, dp, 1), aluminumExtrusion(pl, 1.72, zB, dp, 2), ...clamp(2.04, zB), ...clamp(2.44, zB), ...clamp(1.72, zB)])!;
      const fDm = shapeFace(dm, 0.76, 0.76, 2.26, zB + dp + 0.0015), fPl = shapeFace(pl, 0.54, 0.27, 1.72, zB + dp + 0.0015);
      const mDm = signMaterial(crosswalkSignTexture()), mPl = signMaterial(crosswalkArrowTexture());
      for (const s of layout.crosswalkSigns) todo.push({ x: s.x, y: s.y, angle: s.angle, slots: [batches.add(s.x, s.y, 'solid', hw), batches.add(s.x, s.y, 'solid', fDm, mDm), batches.add(s.x, s.y, 'solid', fPl, mPl)] });
    }
    if (!todo.length) return;
    batches.afterBuild(() => {
      const pose = new THREE.Object3D();
      for (const p of todo) {
        pose.position.set(p.x, groundAt(p.x, p.y), p.y); pose.rotation.set(0, p.angle, 0); pose.updateMatrix();
        for (const sl of p.slots) sl.setMatrix(pose.matrix);
      }
    });
  }

  /** School Crossing pentagons + School Speed Limit 15 signs with twin live hooded amber beacons. */
  private buildSchoolSigns(batches: TileBatches, layout: MunicipalSignLayout): void {
    if (!layout.schoolSigns.length) return;
    const zB = 0.026, dp = 0.015, pent = pentagonShape(0.74, 0.74), spRect = roundedRect(0.68, 1.12, 0.04);
    const crossHw = mergeGeometries([...uChannelPost(2.58), aluminumExtrusion(pent, 2.28, zB, dp, 1), ...clamp(2.04, zB), ...clamp(2.46, zB)])!;
    const crossFace = shapeFace(pent, 0.74, 0.74, 2.28, zB + dp + 0.0015), crossMat = signMaterial(schoolPentagonTexture());
    const visor = bothSides(new THREE.CylinderGeometry(0.115, 0.115, 0.14, 12, 1, true, Math.PI / 3, (4 * Math.PI) / 3).rotateX(Math.PI / 2));
    const speedHw = mergeGeometries([
      ...uChannelPost(2.96), aluminumExtrusion(spRect, 2.24, zB, dp, 2), ...clamp(1.82, zB), ...clamp(2.62, zB),
      tinted(new THREE.BoxGeometry(0.64, 0.05, 0.05).translate(0, 2.94, 0.02), GALV_DARK),
      ...[-0.24, 0.24].flatMap((bx) => [tinted(new THREE.BoxGeometry(0.24, 0.24, 0.14).translate(bx, 2.94, 0.06), BEACON_BODY), tinted(visor.clone().translate(bx, 2.94, 0.16), BEACON_BODY)]),
    ])!;
    const speedFace = shapeFace(spRect, 0.68, 1.12, 2.24, zB + dp + 0.0015), speedMat = signMaterial(schoolSpeedTexture());
    const lensL = new THREE.CircleGeometry(0.095, 14).translate(-0.24, 2.94, 0.135);
    const lensR = new THREE.CircleGeometry(0.095, 14).translate(0.24, 2.94, 0.135);
    const todo: { x: number; y: number; angle: number; slots: BatchSlot[]; beacon?: { left: BatchSlot; right: BatchSlot } }[] = [];
    for (const s of layout.schoolSigns) {
      if (s.kind === 'crossing') todo.push({ x: s.x, y: s.y, angle: s.angle, slots: [batches.add(s.x, s.y, 'solid', crossHw), batches.add(s.x, s.y, 'solid', crossFace, crossMat)] });
      else {
        const left = batches.add(s.x, s.y, 'glow', lensL), right = batches.add(s.x, s.y, 'glow', lensR);
        todo.push({ x: s.x, y: s.y, angle: s.angle, slots: [batches.add(s.x, s.y, 'solid', speedHw), batches.add(s.x, s.y, 'solid', speedFace, speedMat), left, right], beacon: { left, right } });
      }
    }
    batches.afterBuild(() => {
      const pose = new THREE.Object3D();
      for (const p of todo) {
        const g = groundAt(p.x, p.y);
        pose.position.set(p.x, g, p.y); pose.rotation.set(0, p.angle, 0); pose.updateMatrix();
        for (const sl of p.slots) sl.setMatrix(pose.matrix);
        if (p.beacon) {
          p.beacon.left.setColor(BEACON_DARK); p.beacon.right.setColor(BEACON_DARK);
          this.beacons.push({ x: p.x, y: p.y, z: g + 2.94, fx: Math.sin(p.angle), fy: Math.cos(p.angle), ...p.beacon });
        }
      }
    });
  }

  /** UV-atlas street-name blades: illuminated hang-down mast lightboxes + stacked corner posts. */
  private buildStreetBlades(scene: THREE.Scene, batches: TileBatches, layout: MunicipalSignLayout): void {
    const mastList: BladeInstance[] = [];
    const cornerList: BladeInstance[] = [];
    const cornerPosts: { x: number; y: number }[] = [];

    // Mast-arm lightboxes hang cleanly below the 6.25..6.42 m mast arm (center 5.89 m, top 6.07 m).
    for (const m of layout.mastBlades) {
      mastList.push({ x: m.x, y: m.y, z: groundAt(m.x, m.y) + 5.89, angle: m.angle, sx: m.w, name: m.name, signal: m.signal });
    }
    // Corner dual-blade posts stack both blades cleanly ABOVE the post (post stops at 2.55 m).
    for (const c of layout.cornerBlades) {
      const g = groundAt(c.x, c.y);
      cornerPosts.push({ x: c.x, y: c.y });
      cornerList.push({ x: c.x, y: c.y, z: g + 2.77, angle: 0, sx: 1, name: c.ewName });
      cornerList.push({ x: c.x, y: c.y, z: g + 3.075, angle: Math.PI / 2, sx: 1, name: c.nsName });
    }
    if (!mastList.length && !cornerList.length) return;

    if (cornerPosts.length) {
      const postHw = buildCornerPostGeo();
      const postSlots = cornerPosts.map((p) => ({ p, slot: batches.add(p.x, p.y, 'solid', postHw) }));
      batches.afterBuild(() => {
        const pose = new THREE.Object3D();
        for (const { p, slot } of postSlots) {
          pose.position.set(p.x, groundAt(p.x, p.y), p.y);
          pose.rotation.set(0, 0, 0); pose.updateMatrix(); slot.setMatrix(pose.matrix);
        }
      });
    }

    const atlas = buildStreetBladeAtlas([...mastList, ...cornerList].map((b) => b.name));
    const backTodo: { slot: BatchSlot; matrix: THREE.Matrix4 }[] = [];
    const pose = new THREE.Object3D();
    const doubleFace = (w: number, h: number, z: number) => mergeGeometries([
      new THREE.PlaneGeometry(w, h).translate(0, 0, z),
      new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, 0, -z),
    ])!;

    const addBlades = (items: BladeInstance[], faceGeo: THREE.BufferGeometry, backGeo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial) => {
      for (const group of byTile(items, (b) => [b.x, b.y]).values()) {
        const n = group.length, gFace = faceGeo.clone(), uvRects = new Float32Array(n * 4);
        const faceMesh = new THREE.InstancedMesh(gFace, mat, n);
        group.forEach((b, i) => {
          pose.position.set(b.x, b.z, b.y); pose.rotation.set(0, b.angle, 0); pose.scale.set(b.sx, 1, 1); pose.updateMatrix();
          faceMesh.setMatrixAt(i, pose.matrix);
          const backSlot = batches.add(b.x, b.y, 'solid', backGeo);
          backTodo.push({ slot: backSlot, matrix: pose.matrix.clone() });
          uvRects.set(atlas.uvOf(b.name), i * 4);
          if (b.signal !== undefined) {
            (this.mastHandles.get(b.signal) ?? this.mastHandles.set(b.signal, []).get(b.signal)!)
              .push({ mesh: faceMesh, idx: i, matrix: pose.matrix.clone() });
            (this.mastBackSlots.get(b.signal) ?? this.mastBackSlots.set(b.signal, []).get(b.signal)!).push(backSlot);
          }
        });
        gFace.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRects, 4));
        faceMesh.castShadow = false; faceMesh.receiveShadow = true;
        faceMesh.computeBoundingSphere(); faceMesh.matrixAutoUpdate = false;
        scene.add(faceMesh);
      }
    };

    if (mastList.length) {
      this.mastMat = atlasBladeMaterial(atlas.texture, true);
      addBlades(mastList, doubleFace(0.965, 0.315, 0.052), buildMastBoxGeo(), this.mastMat);
    }
    if (cornerList.length) {
      addBlades(cornerList, doubleFace(0.945, 0.188, 0.0125), tinted(new THREE.BoxGeometry(0.96, 0.2, 0.022), ALUM_RIM), atlasBladeMaterial(atlas.texture, false));
    }
    batches.afterBuild(() => { for (const t of backTodo) t.slot.setMatrix(t.matrix); });
  }

  /** Hides a traffic light's mast-arm street-name lightbox & hangers if that pole is knocked over. */
  setSignalDown(signal: number, down: boolean): void {
    for (const h of this.mastHandles.get(signal) ?? []) {
      h.mesh.setMatrixAt(h.idx, down ? this.zero : h.matrix);
      h.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const s of this.mastBackSlots.get(signal) ?? []) s.setVisible(!down);
  }

  /** Drives backlit mast-arm street-name lightboxes (night/storm) + alternating school-zone beacons. */
  update(serverSeconds: number, gameDay: number, calendarDay: number, gameMinutes: number, lit: number, glow: ParticleLayer): void {
    if (this.mastMat && Math.abs(lit - this.lastGlow) > 0.01) {
      this.lastGlow = lit;
      this.mastMat.emissiveIntensity = lit * 0.92;
    }
    if (!this.beacons.length) return;
    const active = schoolZoneActive(gameDay, calendarDay, gameMinutes);
    const phase = active ? (Math.floor(serverSeconds * 2.4) % 2) : -1;
    if (phase !== this.lastPhase) {
      this.lastPhase = phase;
      for (const b of this.beacons) {
        b.left.setColor(phase === 0 ? BEACON_LIT : BEACON_DARK);
        b.right.setColor(phase === 1 ? BEACON_LIT : BEACON_DARK);
      }
    }
    if (!active) return;
    // Soft amber halo around whichever school-zone beacon lens is currently lit.
    const a = 0.28 + lit * 0.45;
    for (const b of this.beacons) {
      const side = phase === 0 ? -0.24 : 0.24;
      const rx = b.fy * side, ry = -b.fx * side;
      glow.put(b.x + rx + b.fx * 0.2, b.y + ry + b.fy * 0.2, b.z, 1.8 + lit * 1.4, 1, 0, 1, 0.66, 0.1, a);
    }
  }
}
