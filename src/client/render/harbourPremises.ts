// The fishing harbour's premises (ZoneSpec.premises, world/harbourLots.ts) as the pack dresses them.
// Their names, where a premises isn't a property (Storefronts names those): on an awning over the door
// of a shop, an office or a shack (shopAwnings.ts), and on a hall or a shed painted big across its roof,
// reading from the road for the camera overhead, and along a board high on its front for the street.
// Their kit (art/fishing.py, PremisesSpec.dress): the market's canopy along its front, roof extractors,
// the cannery's flue, the cold store's condensers down its side, the harbourmaster's flagpole, picnic
// tables out front, nets drying by the lofts. And each harbour's boatyard: boats hauled out on the
// hardstand either side of the slipway, the winch at its head (world/harbour.ts boatyard).
import * as THREE from 'three';
import type { Rect } from '../../shared/math';
import { ZONES } from '../../shared/packs';
import type { PremisesSpec } from '../../shared/packs/types';
import { type City, DIR_VEC, type Lot } from '../../shared/world/cityTypes';
import { boatyard, harbourPoint, wharfStacks } from '../../shared/world/harbour';
import { ownInstance } from './hideable';
import { Kit } from './industrialKit';
import { fishingModel } from './models';
import { playerFade } from './playerFade';
import { type ShopAwnings, shopSign } from './shopAwnings';

/** A premises' front: `P(a, o)` is the map point `a` along the frontage and `o` out from its wall. */
interface Front {
  /** `bi`: the building's index (what the walk-in cutaway hides by). */
  lot: Lot; spec: PremisesSpec; b: Rect; bi: number; h: number; dx: number; dy: number;
  lo: number; hi: number; deep: number; room: number; out: number; side: number;
  P(a: number, o: number): [number, number];
}

function fronts(city: City): Front[] {
  const out: Front[] = [];
  for (const lot of city.lots) {
    if (lot.premises === undefined || !lot.building || lot.front < 0) continue;
    const spec = ZONES[lot.zone]?.premises?.[lot.premises];
    if (!spec) continue;
    const b = lot.building.rect, [dx, dy] = DIR_VEC[lot.front], along = dy !== 0;
    const wall = dx > 0 ? b.x1 : dx < 0 ? b.x0 : dy > 0 ? b.y1 : b.y0;
    const edge = dx > 0 ? lot.rect.x1 : dx < 0 ? lot.rect.x0 : dy > 0 ? lot.rect.y1 : lot.rect.y0;
    out.push({
      lot, spec, b, bi: city.buildings.indexOf(lot.building), h: lot.building.h, dx, dy,
      lo: along ? b.x0 : b.y0, hi: along ? b.x1 : b.y1, deep: along ? b.y1 - b.y0 : b.x1 - b.x0,
      room: Math.abs(edge - wall), out: Math.atan2(dy, dx), side: along ? 0 : Math.PI / 2,
      P: (a, o) => along ? [a, wall + dy * o] : [wall + dx * o, a],
    });
  }
  return out;
}

const paintCache = new Map<string, THREE.CanvasTexture>();
/** The name in white capitals on a band of the premises' colour, bordered. */
function paint(text: string, bg: string): THREE.CanvasTexture {
  const hit = paintCache.get(text + bg);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = Math.max(256, text.length * 60);
  c.height = 104;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 5;
  g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.font = '700 64px Bahnschrift, "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f4f1ea';
  g.fillText(text, c.width / 2, c.height / 2 + 3, c.width - 40);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  paintCache.set(text + bg, t);
  return t;
}

const plane = new THREE.PlaneGeometry(1, 1), slab = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
/** The roof board's height over the roof (m): over the rooflights (render/rooftops.ts). */
const ROOF_BOARD = 0.55;

/** Every premises' name that no storefront carries. */
export function premisesSigns(scene: THREE.Scene, city: City, awnings: ShopAwnings): void {
  for (const f of fronts(city)) {
    const { spec, lot } = f;
    if (!spec.sign || shopSign(lot)) continue;
    const color = spec.signColor ?? '#3a3f44';
    if (spec.form === 'hall' || spec.form === 'shed') { painted(scene, f, spec.sign, color); continue; }
    const curb = city.blocks[lot.block]?.rect ?? lot.rect;
    awnings.add({ b: f.b, curb, dx: f.dx, dy: f.dy, door: (f.lo + f.hi) / 2, doorH: spec.form === 'shack' ? 2.2 : 2.6, text: spec.sign, color, seed: lot.id });
  }
}

/** A hall's or a shed's name across its roof (the letters' feet to the road) and on a board high on its front. */
function painted(scene: THREE.Scene, f: Front, text: string, color: string): void {
  const tex = paint(text, color), img = tex.image as HTMLCanvasElement, aspect = img.width / img.height;
  const mat = new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const F = f.hi - f.lo, mid = (f.lo + f.hi) / 2, turn = Math.atan2(f.dx, f.dy);
  // Each piece is an instance the building owns, so it goes with the walk-in cutaway (hideable.ts).
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, flat: boolean, shadow = false) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.rotation.set(flat ? -Math.PI / 2 : 0, turn, 0, 'YXZ');
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    const mesh = new THREE.InstancedMesh(geo, m, 1);
    mesh.setMatrixAt(0, o.matrix);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    if (f.bi >= 0) ownInstance(f.bi, mesh, 0, o.matrix);
  };
  // Across the roof, toward its front, painted on a low board that stands clear of the rooflights.
  let w = Math.min(F * 0.85, f.deep * 0.4 * aspect), h = w / aspect;
  const [rx, ry] = f.P(mid, -Math.max(h / 2 + 1.5, f.deep * 0.3));
  put(slab, new THREE.MeshLambertMaterial({ color: '#2b2e31' }), rx, f.h, ry, w + 0.3, ROOF_BOARD, h + 0.3, false, true);
  put(plane, mat, rx, f.h + ROOF_BOARD + 0.01, ry, w, h, 1, true);
  // The board on the front, under the eaves (it opens up over the player, as awnings do).
  w = Math.min(F * 0.7, 1.6 * aspect); h = w / aspect;
  const [bx, by] = f.P(mid, 0.08);
  put(plane, playerFade.wrap(new THREE.MeshLambertMaterial({ map: tex })), bx, Math.max(3.4, f.h - h / 2 - 0.7), by, w, h, 1, false);
}

type Dress = NonNullable<PremisesSpec['dress']>[number];
const ON_ROOF = new Set<Dress>(['vents', 'stack']);
/** How each kit of the pack's is laid out about a premises. */
const DRESS: Record<Dress, (kit: Kit, f: Front) => void> = {
  canopy: (kit, f) => {
    if (f.room < 1.5) return;
    const n = Math.max(1, Math.round((f.hi - f.lo - 2) / 4)), l = (f.hi - f.lo - 2) / n;
    for (let k = 0; k < n; k++) kit.add('canopy_bay', ...f.P(f.lo + 1 + (k + 0.5) * l, 0), f.out, l / 4);
  },
  vents: (kit, f) => {
    const n = Math.max(1, Math.round((f.hi - f.lo) / 18));
    for (let k = 0; k < n; k++) kit.add('vent', ...f.P(f.lo + (f.hi - f.lo) * (k + 0.5) / n, -f.deep * 0.7), 0, 1, 1, f.h);
  },
  stack: (kit, f) => kit.add('stack', ...f.P(f.hi - 2.2, -f.deep + 2.2), 0, 1, 1, f.h),
  condensers: (kit, f) => {
    // Down the side away from the door's end, out from the side wall.
    const sx = f.dy !== 0 ? 1 : 0, sy = f.dx !== 0 ? 1 : 0;
    for (let o = -3; o > -f.deep + 2; o -= 3.2) kit.add('condenser', ...f.P(f.hi, o), Math.atan2(sy, sx));
  },
  flagpole: (kit, f) => kit.add('flagpole', ...f.P(f.lo + 1.2, Math.min(1.2, f.room * 0.6)), f.out),
  tables: (kit, f) => {
    if (f.room < 2.4) return;
    const door = (f.lo + f.hi) / 2;
    for (let a = f.lo + 1.4; a < f.hi - 1.2; a += 2.8) if (Math.abs(a - door) > 1.6) kit.add('picnic', ...f.P(a, f.room / 2 + 0.2), f.side);
  },
  nets: (kit, f) => {
    if (f.room < 2.4) return;
    kit.add('net_rack', ...f.P(f.lo + 3, f.room * 0.55), f.out);
    kit.add('net_pile', ...f.P(f.hi - 1.8, f.room * 0.5), 0);
  },
};

/** The premises' kits and the boatyards. */
export function buildPremises(scene: THREE.Scene, city: City): void {
  if (!fishingModel('vent')) return;
  const kit = new Kit(fishingModel);
  for (const f of fronts(city)) {
    for (const d of f.spec.dress ?? []) {
      // What stands on its roof goes with the building when it's cut away.
      kit.owner = ON_ROOF.has(d) ? f.bi : -1;
      DRESS[d]?.(kit, f);
    }
  }
  kit.owner = -1;
  for (const h of city.harbours ?? []) {
    const sea = h.shore === 'n' || h.shore === 'w' ? -1 : 1, across = h.shore === 'n' || h.shore === 's';
    const out = Math.atan2(across ? sea : 0, across ? 0 : sea);
    const y = boatyard(h);
    for (const b of y.hulls) kit.add('hull', ...harbourPoint(h, b.t, b.d), out);
    kit.add('winch', ...harbourPoint(h, y.winch.t, y.winch.d), out);
    // The wharf's stacks: a pallet of fish boxes at each end of the footprint, or a row of pots.
    const along = across ? 0 : Math.PI / 2, ux = across ? 1 : 0, uy = across ? 0 : 1;
    for (const s of wharfStacks(h)) {
      const [x, y] = harbourPoint(h, s.t, s.d);
      if (s.pots) kit.add('pot_stack', x, y, along + s.turn);
      else for (const e of [-0.65, 0.65]) kit.add('fish_boxes', x + ux * e, y + uy * e, along + s.turn * (e > 0 ? 1 : -1));
    }
  }
  kit.build(scene);
}
