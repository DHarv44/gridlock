// December street-level & downtown overhead holiday decorations (wired into HolidayView):
// 1. District-themed illuminated street-lamp pole motifs (gold snowflakes + burgundy banners,
//    icy-blue scrolls, glowing pole trees, pine wreaths + red bows + spiral fairy-light pole wraps).
// 2. Traffic-light mast-arm evergreen garland swags, twinkling fairy lights & pole holiday wreaths.
// 3. Downtown over-street bridging canopies in 3 distinct corridor designs (evergreen garland +
//    hanging snowflakes, red/green/ice catenary + starburst, retro "MERRY XMAS" + glowing bells).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STREET_PROPS, ZONES } from '../../shared/packs';
import { type Breakables, signalPosts } from '../../shared/world/breakables';
import { CityMap } from '../../shared/world/city';
import type { City } from '../../shared/world/cityTypes';
import { groundAt } from '../../shared/world/terrain';
import { WORLD } from '../../shared/world/worldSpec';
import type { Bulb } from './holidayLights';
import { type HolidayMotifId, holidayMotifAtlas } from './holidayStreetArt';
import { byTile, TILE } from './instancing';
import { tinted } from './roadSigns';

const PATCH = TILE * 2;
const BRACKET = '#2c3036';
const GARLAND = '#1b4a28';
const BOW_RED = '#b81d18';

interface MotifQuad { x: number; y: number; z: number; angle: number; w: number; h: number; id: HolidayMotifId }
interface HwPiece { x: number; y: number; z: number; angle: number; sx: number; kind: 'poleWrap' | 'bracket' | 'armGarland' | 'bridgeSwag' }

function motifMaterial(map: THREE.Texture): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.05,
    emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.15,
  });
  mat.customProgramCacheKey = () => 'holiday-street-motif';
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

function buildHwGeos(): Record<HwPiece['kind'], THREE.BufferGeometry> {
  const b = (w: number, h: number, d: number, x: number, y: number, z: number, col: string) =>
    tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);
  // Lush evergreen garland wrap around a lamp pole + bright red ribbon bow accent.
  const poleWrap = mergeGeometries([
    tinted(new THREE.CylinderGeometry(0.145, 0.17, 2.05, 8).translate(0, 2.55, 0), GARLAND),
    b(0.28, 0.16, 0.08, 0, 3.38, 0.16, BOW_RED),
    b(0.28, 0.16, 0.08, 0, 3.38, -0.16, BOW_RED),
  ])!;
  // Twin dark steel pole mounting brackets for cantilevered motifs/banners.
  const bracket = mergeGeometries([
    b(0.85, 0.04, 0.04, 0.42, 0.56, 0, BRACKET),
    b(0.85, 0.04, 0.04, 0.42, -0.56, 0, BRACKET),
  ])!;
  // Evergreen garland scallops draped along a unit-length traffic-light mast arm (scaled in X by reach).
  const armParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const t0 = 0.06 + (i / 6) * 0.9, t1 = 0.06 + ((i + 1) / 6) * 0.9, tm = (t0 + t1) / 2;
    const dip = (i % 2 === 0 ? -0.1 : -0.14);
    armParts.push(b(t1 - t0 + 0.02, 0.11, 0.13, tm, 6.42 + dip * 0.3, 0, GARLAND));
  }
  const armGarland = mergeGeometries(armParts)!;
  // Scalloped 3-arch evergreen pine garland spanning a unit-width downtown street (scaled in X by span).
  const bridgeParts: THREE.BufferGeometry[] = [];
  const segs = 18;
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs, arch = (t * 3) % 1;
    const sag = 0.72 * 4 * arch * (1 - arch);
    bridgeParts.push(b(1 / segs + 0.015, 0.24, 0.24, t - 0.5, -sag, 0, GARLAND));
  }
  const bridgeSwag = mergeGeometries(bridgeParts)!;
  return { poleWrap, bracket, armGarland, bridgeSwag };
}

/** Appends December street-lamp motifs, traffic-light garlands & downtown overhead light bridges
 *  into `into`, pushing fairy bulbs & cables into `halos`/`wire`. Returns an updater for `lit`. */
export function buildHolidayStreets(
  city: City,
  props: Breakables | undefined,
  into: THREE.Group,
  halos: Bulb[],
  wire: Bulb[],
): (lit: number) => void {
  if (!WORLD.modern || city.authored) return () => {};
  const map = new CityMap(city);
  const motifs: MotifQuad[] = [];
  const hw: HwPiece[] = [];

  const pushStrand = (
    ax: number, ay: number, az: number, bx: number, by: number, bz: number,
    colors: number[], arches: number, dip: number, step = 0.55, withWire = true,
  ) => {
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = (t * arches) % 1;
      const sag = dip * 4 * s * (1 - s);
      const b: Bulb = {
        x: ax + (bx - ax) * t, y: ay + (by - ay) * t, z: az + (bz - az) * t - sag,
        color: colors[i % colors.length], set: i % 3 === 0 ? 1 + (i % 2) : 0, owner: -1,
      };
      halos.push(b);
      if (withWire && i > 0) wire.push(halos[halos.length - 2], b);
    }
  };

  const pushSpiral = (x: number, y: number, g: number, z0: number, z1: number, r: number, colors: number[]) => {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), a = t * Math.PI * 6;
      halos.push({
        x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: g + z0 + (z1 - z0) * t,
        color: colors[i % colors.length], set: i % 3 === 0 ? 1 + (i % 2) : 0, owner: -1,
      });
    }
  };

  // 1. Busy/downtown street-lamp holiday motifs + spiral pole fairy lights (4 district themes).
  if (props) {
    const lampKind = STREET_PROPS.findIndex((s) => s.id === 'lamp');
    for (const p of props.list) {
      if (p.kind !== lampKind) continue;
      const zi = map.zoneAt(p.x, p.y);
      const zone = ZONES[zi];
      if (!zone?.busy) continue;
      const g = groundAt(p.x, p.y);
      const turn = Math.atan2(-p.oy, p.ox); // +X points out over road; plane faces along street!
      const theme = (zi + (Math.abs(p.ox) > 0.5 ? 0 : 1)) % 4;
      if (theme === 0) {
        // Photo 1: Golden Snowflake over street + Burgundy Tree Banner over sidewalk.
        motifs.push(
          { x: p.x + p.ox * 0.92, y: p.y + p.oy * 0.92, z: g + 4.55, angle: turn, w: 1.5, h: 1.5, id: 0 },
          { x: p.x - p.ox * 0.55, y: p.y - p.oy * 0.55, z: g + 4.45, angle: turn, w: 0.96, h: 1.56, id: 1 },
        );
        hw.push({ x: p.x, y: p.y, z: g + 4.55, angle: turn, sx: 1, kind: 'bracket' });
        pushSpiral(p.x, p.y, g, 1.6, 3.6, 0.16, [0xffd27a, 0xfff0c4]);
      } else if (theme === 1) {
        // Photo 2: Modern Icy-Blue & Warm-Gold Scrolling Snowflake.
        motifs.push({ x: p.x + p.ox * 0.72, y: p.y + p.oy * 0.72, z: g + 4.65, angle: turn, w: 1.32, h: 2.05, id: 2 });
        hw.push({ x: p.x, y: p.y, z: g + 4.65, angle: turn, sx: 0.85, kind: 'bracket' });
        pushSpiral(p.x, p.y, g, 1.6, 3.6, 0.16, [0xc8ecff, 0x6ec2ff, 0xffe4a0]);
      } else if (theme === 2) {
        // Photo 3: Illuminated Red/Green Pole Tree & Flanking Snowflakes.
        motifs.push({ x: p.x + p.ox * 0.16, y: p.y + p.oy * 0.16, z: g + 4.65, angle: turn, w: 1.68, h: 2.05, id: 3 });
        pushSpiral(p.x, p.y, g, 1.6, 3.6, 0.16, [0xff3a2a, 0xffe07a, 0x36ee70]);
      } else {
        // Photo 7: Glowing Green Pine Wreath + Red Bow + Lush Evergreen Garland Pole Wrap.
        motifs.push({ x: p.x + p.ox * 0.86, y: p.y + p.oy * 0.86, z: g + 4.55, angle: turn, w: 1.46, h: 1.46, id: 4 });
        hw.push(
          { x: p.x, y: p.y, z: g + 4.55, angle: turn, sx: 1, kind: 'bracket' },
          { x: p.x, y: p.y, z: g, angle: turn, sx: 1, kind: 'poleWrap' },
        );
        pushSpiral(p.x, p.y, g, 1.55, 3.65, 0.19, [0xffdc8a, 0xfff2c8]);
      }
    }
  }

  // 2. Traffic-light holiday mast-arm garland swags, fairy lights & pole wreaths in busy districts.
  for (const s of signalPosts(city)) {
    const zi = map.zoneAt(s.x, s.y);
    if (!ZONES[zi]?.busy) continue;
    const g = groundAt(s.x, s.y);
    const ox = -s.rx, oy = -s.ry, turn = Math.atan2(-oy, ox);
    const reach = s.reach ?? 3;
    hw.push({ x: s.x, y: s.y, z: g, angle: turn, sx: reach, kind: 'armGarland' });
    // Twinkling warm-gold & festive red/green bulbs strung along the top of the mast-arm garland.
    const armCols = zi % 2 === 0 ? [0xffd878, 0xfff2c4, 0xff3b2b] : [0xffe08a, 0x34ee72, 0xff3b2b];
    pushStrand(
      s.x + ox * 0.25, s.y + oy * 0.25, g + 6.46,
      s.x + ox * (reach - 0.1), s.y + oy * (reach - 0.1), g + 6.46,
      armCols, Math.max(2, Math.round(reach / 2.4)), 0.12, 0.55, false,
    );
    // Illuminated wreath or starburst mounted on the traffic pole above the side head & ped signal.
    motifs.push({ x: s.x - ox * 0.72, y: s.y - oy * 0.72, z: g + 4.88, angle: turn, w: 1.28, h: 1.28, id: zi % 2 === 0 ? 4 : 5 });
    pushSpiral(s.x, s.y, g, 1.85, 3.55, 0.18, [0xffd87a, 0xfff0c0]);
  }

  // 3. Downtown over-street bridging holiday canopies (Photos 5, 6, 8) spanning busy avenues!
  for (const seg of city.segs) {
    if (seg.alley || seg.trail || seg.bridge) continue;
    const h = seg.axis === 'h';
    const mx = (seg.x0 + seg.x1) / 2, my = (seg.y0 + seg.y1) / 2;
    const zi = map.zoneAt(mx, my);
    if (!ZONES[zi]?.busy) continue;
    // Skip elevated railway corridors so canopies never touch L-train tracks.
    const lineList = h ? city.ys : city.xs;
    if (lineList.some((l) => l.rail && Math.abs(l.pos - (h ? seg.y0 : seg.x0)) < 18)) continue;
    const a = city.nodes[seg.a], b = city.nodes[seg.b];
    const lo = (h ? seg.x0 + a.wv / 2 : seg.y0 + a.wh / 2) + 13;
    const hi = (h ? seg.x1 - b.wv / 2 : seg.y1 - b.wh / 2) - 13;
    if (hi - lo < 12) continue;
    const count = Math.max(1, Math.min(3, Math.floor((hi - lo) / 28) + 1));
    const style = (zi + (h ? 0 : 1) + (seg.lanes > 1 ? 1 : 0)) % 3;
    const span = seg.width + 1.4;
    const angle = h ? Math.PI / 2 : 0; // faces along the road so drivers approach it head-on!

    for (let k = 0; k < count; k++) {
      const at = count === 1 ? (lo + hi) / 2 : lo + ((k + 0.5) / count) * (hi - lo);
      const cx = h ? at : seg.x0, cy = h ? seg.y0 : at;
      const g = groundAt(cx, cy), zTop = g + 7.15;
      const sx = h ? 0 : 1, sy = h ? 1 : 0; // perpendicular across the street
      const ax = cx - sx * (span / 2), ay = cy - sy * (span / 2);
      const bx = cx + sx * (span / 2), by = cy + sy * (span / 2);

      if (style === 0) {
        // Photo 5: Scalloped golden evergreen pine garland + hanging glowing golden snowflakes.
        hw.push({ x: cx, y: cy, z: zTop, angle, sx: span, kind: 'bridgeSwag' });
        pushStrand(ax, ay, zTop - 0.05, bx, by, zTop - 0.05, [0xffe088, 0xfff4cc], 3, 0.72, 0.48);
        for (const off of [-span * 0.22, span * 0.22]) {
          motifs.push({ x: cx + sx * off, y: cy + sy * off, z: zTop - 1.05, angle, w: 1.35, h: 1.35, id: 0 });
        }
      } else if (style === 1) {
        // Photo 6: Festive red/green/ice-blue catenary ribbons + glowing starburst center & snowflakes.
        pushStrand(ax, ay, zTop, bx, by, zTop, [0xff3224, 0x2ce86c, 0x8cd8ff], 2, 0.78, 0.46);
        pushStrand(ax, ay, zTop - 0.28, bx, by, zTop - 0.28, [0x2ce86c, 0xff3224, 0xffe07a], 1, 0.65, 0.55);
        motifs.push({ x: cx, y: cy, z: zTop - 0.92, angle, w: 1.42, h: 1.42, id: 5 });
        for (const off of [-span * 0.27, span * 0.27]) {
          motifs.push({ x: cx + sx * off, y: cy + sy * off, z: zTop - 0.88, angle, w: 1.15, h: 1.15, id: 0 });
        }
      } else {
        // Photo 8: Retro multicolor bulb spans + glowing "MERRY XMAS" marquee + crimson bells & stars.
        pushStrand(ax, ay, zTop + 0.12, bx, by, zTop + 0.12, [0xff3224, 0x2ce86c, 0xffb824, 0x4488ff], 1, 0.68, 0.5);
        motifs.push({ x: cx, y: cy, z: zTop - 0.78, angle, w: 2.45, h: 1.45, id: 7 });
        for (const off of [-span * 0.28, span * 0.28]) {
          motifs.push({ x: cx + sx * off, y: cy + sy * off, z: zTop - 0.92, angle, w: 1.05, h: 1.05, id: k % 2 === 0 ? 6 : 5 });
        }
      }
    }
  }

  // Batch-build all illuminated motif quads (1 InstancedMesh per 2×2 tile patch) & evergreen/bracket hardware.
  const atlas = holidayMotifAtlas();
  const mat = motifMaterial(atlas.texture);
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const pose = new THREE.Object3D();

  for (const group of byTile(motifs, (m) => [m.x, m.y], PATCH).values()) {
    const gq = quadGeo.clone(), uvRects = new Float32Array(group.length * 4);
    const mesh = new THREE.InstancedMesh(gq, mat, group.length);
    group.forEach((m, i) => {
      pose.position.set(m.x, m.z, m.y);
      pose.rotation.set(0, m.angle, 0);
      pose.scale.set(m.w, m.h, 1);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      uvRects.set(atlas.uvOf(m.id), i * 4);
    });
    gq.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRects, 4));
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.computeBoundingSphere(); mesh.matrixAutoUpdate = false;
    into.add(mesh);
  }

  const hwGeos = buildHwGeos();
  const hwMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const kind of ['poleWrap', 'bracket', 'armGarland', 'bridgeSwag'] as const) {
    const list = hw.filter((item) => item.kind === kind);
    for (const group of byTile(list, (h) => [h.x, h.y], PATCH).values()) {
      const mesh = new THREE.InstancedMesh(hwGeos[kind], hwMat, group.length);
      group.forEach((item, i) => {
        pose.position.set(item.x, item.z, item.y);
        pose.rotation.set(0, item.angle, 0);
        pose.scale.set(item.sx, 1, 1);
        pose.updateMatrix();
        mesh.setMatrixAt(i, pose.matrix);
      });
      mesh.castShadow = false; mesh.receiveShadow = true;
      mesh.computeBoundingSphere(); mesh.matrixAutoUpdate = false;
      into.add(mesh);
    }
  }

  let lastLit = -1;
  return (lit: number) => {
    if (Math.abs(lit - lastLit) <= 0.01) return;
    lastLit = lit;
    mat.emissiveIntensity = 0.18 + lit * 1.45;
  };
}
