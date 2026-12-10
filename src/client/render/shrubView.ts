// Deterministic Bayhaven coastal accent shrubs & foundation plantings (Phase 2 Batch 2C):
// places low-poly sculpted boxwoods, Cape Cod hydrangeas, spreading azaleas, and arching coastal
// ornamental grasses (art/shrubs.py -> trees.glb) in parks, town squares, and suburban/countryside
// house front beds. Zero randomness divergence; ~8 instanced draw calls across the entire city.
import * as THREE from 'three';
import { rectContains, type Rect } from '../../shared/math';
import { ZONES } from '../../shared/packs';
import { Rng } from '../../shared/rng';
import { DIR_VEC, LAND0, LAND_X1, LAND_Y1, type City, type Lot } from '../../shared/world/cityTypes';
import { frontPath } from '../../shared/world/frontDoor';
import { yardHedges } from '../../shared/world/hedges';
import { PATH_HALF, parkPieces, parkPlan, type Walk } from '../../shared/world/parkLayout';
import { yardDrive } from '../../shared/world/pavement';
import { rinkClear } from '../../shared/world/rinks';
import { groundAt } from '../../shared/world/terrain';
import { WORLD } from '../../shared/world/worldSpec';
import { Batch, lambert } from './instancing';
import { treeModel, type Model } from './models';
import { withSnow } from './seasonLook';
import { withOrnamentalGrass, withShrubBlooms, withShrubFoliage } from './shrubLook';

type ShrubId = 'shrub_boxwood' | 'shrub_hydrangea' | 'shrub_azalea' | 'shrub_grass';

const FOLIAGE_GREENS: Record<ShrubId, string[]> = {
  shrub_boxwood: ['#3f6a33', '#49743a', '#39602f', '#527c3d'],
  shrub_hydrangea: ['#3d6b34', '#48763c', '#416d36'],
  shrub_azalea: ['#3b6633', '#457039', '#3f6a34'],
  shrub_grass: ['#577d48', '#628650', '#4f7444', '#6b8c52'],
};

const HYDRANGEA_BLOOMS = ['#688fd4', '#7e9ee0', '#c880a4', '#9e84cc', '#dcdad0'];
const AZALEA_BLOOMS = ['#d66b88', '#e0859c', '#c9506e', '#e5e0d8', '#de7868'];
const BARK_COLOR = '#4e3e32';

const COAST_BAND = 180;
const isCoastal = (city: City, x: number, y: number) =>
  city.edge === 'sea' && (x < LAND0 + COAST_BAND || x > LAND_X1 - COAST_BAND || y < LAND0 + COAST_BAND || y > LAND_Y1 - COAST_BAND);

/** Point-to-segment distance squared (for checking town square diagonal walks). */
function distSegSq(px: number, py: number, w: Walk): number {
  const vx = w.x1 - w.x0, vy = w.y1 - w.y0, l2 = vx * vx + vy * vy;
  if (l2 < 1e-6) return (px - w.x0) ** 2 + (py - w.y0) ** 2;
  const t = Math.max(0, Math.min(1, ((px - w.x0) * vx + (py - w.y0) * vy) / l2));
  return (px - (w.x0 + t * vx)) ** 2 + (py - (w.y0 + t * vy)) ** 2;
}

interface ShrubBatches {
  add(id: ShrubId, x: number, y: number, scale: number, rot: number, green: string, bloom?: string): void;
  build(scene: THREE.Scene): void;
}

function makeBatches(): ShrubBatches | null {
  const ids: ShrubId[] = ['shrub_boxwood', 'shrub_hydrangea', 'shrub_azalea', 'shrub_grass'];
  const map = new Map<ShrubId, { role: string; batch: Batch }[]>();
  for (const id of ids) {
    const m = treeModel(id) as Model | undefined;
    if (!m) continue;
    const parts = m.parts.map((p) => {
      let mat: THREE.Material;
      if (p.role === 'bloom') {
        mat = withShrubBlooms(lambert(), id === 'shrub_azalea' ? 'azalea' : 'hydrangea');
      } else if (p.role === 'leaf') {
        mat = id === 'shrub_grass' ? withOrnamentalGrass(lambert())
          : withShrubFoliage(lambert(), id === 'shrub_boxwood' ? 'evergreen' : 'deciduous');
      } else {
        mat = withSnow(lambert(), 0.04, 0.45);
      }
      return { role: p.role, batch: new Batch(p.geometry, mat, { cast: false, receive: true }) };
    });
    map.set(id, parts);
  }
  if (!map.size) return null;
  return {
    add(id, x, y, scale, rot, green, bloom = '#dcdad0') {
      const parts = map.get(id);
      if (!parts) return;
      const gy = groundAt(x, y);
      for (const p of parts) {
        const col = p.role === 'bloom' ? bloom : p.role === 'leaf' ? green : BARK_COLOR;
        p.batch.add(x, gy, y, scale, scale, scale, col, rot);
      }
    },
    build(scene) {
      for (const parts of map.values()) for (const p of parts) p.batch.build(scene);
    },
  };
}

function treeGrid(city: City): (x: number, y: number, r: number) => boolean {
  const CELL = 16, grid = new Map<number, { x: number; y: number }[]>();
  for (const t of city.trees) {
    const k = Math.floor(t.y / CELL) * 4096 + Math.floor(t.x / CELL);
    let a = grid.get(k);
    if (!a) grid.set(k, (a = []));
    a.push(t);
  }
  return (x, y, r) => {
    const r2 = r * r;
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((y - r) / CELL), j1 = Math.floor((y + r) / CELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      for (const t of grid.get(j * 4096 + i) ?? []) if ((t.x - x) ** 2 + (t.y - y) ** 2 < r2) return true;
    }
    return false;
  };
}

/** Places foundation shrubs cleanly along suburban & countryside house front facades. */
function placeYardShrubs(city: City, batches: ShrubBatches, nearTree: (x: number, y: number, r: number) => boolean): void {
  if (!WORLD.modern) return;
  for (const lot of city.lots) {
    if (lot.use !== 'yard' || lot.building?.kind !== 'house' || lot.front < 0) continue;
    // Skip trailer parks (tight lots with decks/blocks) and rotated buildings.
    if (ZONES[lot.zone]?.lot.models?.length || lot.building.obb) continue;
    const b = lot.building.rect, r = lot.rect;
    const [nx, ny] = DIR_VEC[lot.front as 0 | 1 | 2 | 3];
    const tx = -ny, ty = nx; // tangent along front wall
    const wallLen = nx !== 0 ? b.y1 - b.y0 : b.x1 - b.x0;
    if (wallLen < 5.2) continue;

    const rng = new Rng(lot.id * 4999 + 71);
    const { path, step } = frontPath(lot);
    const drive = yardDrive(lot);
    const hedges = yardHedges(lot);
    const blocked: Rect[] = [path, step, ...hedges];
    if (drive) blocked.push(drive);

    // Front wall center point
    const wx = nx > 0 ? b.x1 : nx < 0 ? b.x0 : (b.x0 + b.x1) / 2;
    const wy = ny > 0 ? b.y1 : ny < 0 ? b.y0 : (b.y0 + b.y1) / 2;
    const frontClear = nx > 0 ? r.x1 - b.x1 : nx < 0 ? b.x0 - r.x0 : ny > 0 ? r.y1 - b.y1 : b.y0 - r.y0;
    if (frontClear < 1.9) continue;

    // Pick a cohesive coastal foundation-planting theme per house
    const theme = lot.id % 5;
    const houseHyd = rng.pick(HYDRANGEA_BLOOMS);
    const houseAz = rng.pick(AZALEA_BLOOMS);
    const placed: { x: number; y: number }[] = [];
    const half = wallLen / 2 - 0.7;

    for (const side of [-1, 1]) {
      const slots = wallLen >= 9.5 ? [1.75, Math.min(half, 3.35)] : [Math.min(half, 1.95)];
      slots.forEach((along, idx) => {
        const out = 0.62 + rng.range(-0.05, 0.08);
        const sx = wx + nx * out + tx * side * along;
        const sy = wy + ny * out + ty * side * along;
        if (!rectContains(r, sx, sy, -0.75)) return;
        if (blocked.some((q) => rectContains(q, sx, sy, 0.58))) return;
        if (nearTree(sx, sy, 1.55)) return;
        if (placed.some((p) => Math.hypot(p.x - sx, p.y - sy) < 1.15)) return;

        let id: ShrubId = 'shrub_boxwood';
        if (theme === 0) id = idx === 0 ? 'shrub_hydrangea' : 'shrub_boxwood';
        else if (theme === 1) id = idx === 0 ? 'shrub_azalea' : 'shrub_boxwood';
        else if (theme === 2) id = idx === 0 ? 'shrub_boxwood' : 'shrub_grass';
        else if (theme === 3) id = idx === 0 ? 'shrub_hydrangea' : 'shrub_grass';
        else id = rng.chance(0.55) ? 'shrub_boxwood' : 'shrub_azalea';

        const scale = (id === 'shrub_boxwood' ? 0.92 : id === 'shrub_grass' ? 0.88 : 0.96) * rng.range(0.88, 1.12);
        const bloom = id === 'shrub_azalea' ? houseAz : houseHyd;
        batches.add(id, sx, sy, scale, rng.next() * Math.PI * 2, rng.pick(FOLIAGE_GREENS[id]), bloom);
        placed.push({ x: sx, y: sy });
      });
    }
  }
}

/** Places tasteful coastal shrub clusters in Bayhaven parks & town squares, clear of paths & props. */
function placeParkShrubs(city: City, batches: ShrubBatches, nearTree: (x: number, y: number, r: number) => boolean): void {
  if (!WORLD.modern) return;
  const zoos = (city.grounds ?? []).map((g) => g.rect);
  const pieces = parkPieces(city);
  const placed: { x: number; y: number }[] = [];

  const canPlace = (lot: Lot, x: number, y: number, minGap = 1.25): boolean => {
    if (!rectContains(lot.rect, x, y, -1.2)) return false;
    if (!rinkClear(lot, x, y)) return false;
    if (zoos.some((z) => rectContains(z, x, y, 2.0))) return false;
    if (nearTree(x, y, 1.75)) return false;
    if (pieces.some((p) => Math.hypot(p.x - x, p.y - y) < (p.r ?? 0.6) + 1.15)) return false;
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < minGap)) return false;
    const plan = parkPlan(lot);
    if (!plan) return true;
    if (plan.plaza) {
      const { x: cx, y: cy, r } = plan.plaza;
      if (Math.hypot(x - cx, y - cy) < r + 0.85) return false;
      if (Math.abs(x - cx) < PATH_HALF + 0.85 || Math.abs(y - cy) < PATH_HALF + 0.85) return false;
    }
    if (plan.walks?.some((w) => distSegSq(x, y, w) < (w.half + 0.95) ** 2)) return false;
    if (plan.rounds?.some((q) => Math.hypot(x - q.x, y - q.y) < q.r + 0.95)) return false;
    return true;
  };

  for (const lot of city.lots) {
    if (lot.use !== 'park') continue;
    const r = lot.rect, w = r.x1 - r.x0, h = r.y1 - r.y0;
    if (Math.min(w, h) < 22) continue;
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    const coastal = isCoastal(city, cx, cy);
    const rng = new Rng(lot.id * 7919 + 37);
    const plan = parkPlan(lot);

    const drop = (id: ShrubId, x: number, y: number, sc: number, bloom?: string) => {
      if (!canPlace(lot, x, y)) return;
      batches.add(id, x, y, sc, rng.next() * Math.PI * 2, rng.pick(FOLIAGE_GREENS[id]), bloom);
      placed.push({ x, y });
    };

    // 1. Standard parks: frame the 4 grass quadrants around the central round plaza + 4 path entries
    if (plan?.plaza) {
      const pr = plan.plaza.r;
      const ringR = pr + 1.55;
      for (let q = 0; q < 4; q++) {
        // Flanking the diagonal planters at +/- 0.28 rad along the plaza rim
        const a = Math.PI / 4 + (q * Math.PI) / 2;
        const hydCol = HYDRANGEA_BLOOMS[(lot.id + q) % HYDRANGEA_BLOOMS.length];
        for (const da of [-0.26, 0.26]) {
          const sx = cx + Math.cos(a + da) * ringR, sy = cy + Math.sin(a + da) * ringR;
          const id: ShrubId = coastal && da > 0 ? 'shrub_grass' : da < 0 ? 'shrub_hydrangea' : 'shrub_boxwood';
          drop(id, sx, sy, rng.range(1.02, 1.22), hydCol);
        }
        // Soft low accent behind each planter into the lawn
        const bx = cx + Math.cos(a) * (pr + 4.3), by = cy + Math.sin(a) * (pr + 4.3);
        drop(coastal ? 'shrub_grass' : 'shrub_azalea', bx, by, rng.range(1.0, 1.18), rng.pick(AZALEA_BLOOMS));
      }
      // Subtle entrance plantings set back off the 4 cross-path trailheads (clear of pet stations at 3.2 m)
      const off = PATH_HALF + 1.35;
      const entries: [number, number][] = [
        [cx - off, r.y0 + 5.8], [cx + off, r.y0 + 5.8],
        [cx - off, r.y1 - 5.8], [cx + off, r.y1 - 5.8],
        [r.x0 + 5.8, cy - off], [r.x0 + 5.8, cy + off],
        [r.x1 - 5.8, cy - off], [r.x1 - 5.8, cy + off],
      ];
      for (const [ex, ey] of entries) {
        const id: ShrubId = coastal ? (rng.chance(0.55) ? 'shrub_grass' : 'shrub_hydrangea') : (rng.chance(0.5) ? 'shrub_hydrangea' : 'shrub_boxwood');
        drop(id, ex, ey, rng.range(1.0, 1.22), rng.pick(HYDRANGEA_BLOOMS));
      }
    } else if (plan?.walks) {
      // 2. Town Squares: manicured boxwood & hydrangea clusters framing the four corner lawns
      const insetX = Math.min(9.5, w * 0.22), insetY = Math.min(9.5, h * 0.22);
      for (const [sx, sy] of [[r.x0 + insetX, r.y0 + insetY], [r.x1 - insetX, r.y0 + insetY], [r.x0 + insetX, r.y1 - insetY], [r.x1 - insetX, r.y1 - insetY]]) {
        const hydCol = rng.pick(HYDRANGEA_BLOOMS);
        drop('shrub_hydrangea', sx, sy, rng.range(1.12, 1.28), hydCol);
        drop('shrub_boxwood', sx + rng.range(-1.8, 1.8), sy + rng.range(-1.8, 1.8), rng.range(0.95, 1.12));
      }
    }
  }
}

/** Builds all deterministic park, square & suburban yard accent shrubs into the city scene. */
export function buildShrubs(scene: THREE.Scene, city: City): void {
  const batches = makeBatches();
  if (!batches) return;
  const nearTree = treeGrid(city);
  placeYardShrubs(city, batches, nearTree);
  placeParkShrubs(city, batches, nearTree);
  batches.build(scene);
}
