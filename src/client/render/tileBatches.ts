// The street props' meshes, one set per map tile (render/breakables.ts, signalHeads.ts): every
// shape drawn the same way in a tile goes in one three.js BatchedMesh, so a tile's lamp posts,
// hydrants, trash cans, mailboxes, box-built posts and its traffic lights' heads are one draw, not
// one per shape (PERF-BASELINE: draws, not triangles, bound the street view). Things ask for a
// place first (`add`); `build` makes each tile's meshes to fit, then they're placed and colored.
import * as THREE from 'three';
import { lampHeadMaterial } from './lampLight';
import { tileKey } from './instancing';

/** How a part is drawn: lit, its vertex colors times its own (`solid`); a lamp's lens, glowing at
 *  night (lampLight.ts); a signal's lit lens, never shaded (`glow`). */
export type Look = 'solid' | 'lamp' | 'glow';
/** One instance's place: its tile's mesh and its id there, once built. */
export interface BatchSlot { mesh: THREE.BatchedMesh; id: number }

const MATERIAL: Record<Look, THREE.Material> = {
  solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
  lamp: lampHeadMaterial,
  glow: new THREE.MeshBasicMaterial({ toneMapped: false }),
};
const SHADOW: Record<Look, boolean> = { solid: true, lamp: true, glow: false };

interface Want { geo: THREE.BufferGeometry; slot: BatchSlot }
interface Tile { x: number; y: number; wants: Partial<Record<Look, Want[]>> }

export class TileBatches {
  private tiles = new Map<number, Tile>();
  private ready: (() => void)[] = [];
  /** Each tile's meshes, built: where it is (a point in it) and what's in it. */
  readonly built: { x: number; y: number; meshes: THREE.BatchedMesh[] }[] = [];

  /** A place for one `geo` drawn as `look` in the tile holding (`x`, `y`); filled in by `build`. */
  add(x: number, y: number, look: Look, geo: THREE.BufferGeometry): BatchSlot {
    const k = tileKey(x, y);
    let t = this.tiles.get(k);
    if (!t) this.tiles.set(k, (t = { x, y, wants: {} }));
    const slot = { mesh: null as unknown as THREE.BatchedMesh, id: -1 };
    (t.wants[look] ??= []).push({ geo: prepared(geo), slot });
    return slot;
  }

  /** Runs `fn` once the meshes are built (to place and color what it asked for). */
  afterBuild(fn: () => void): void { this.ready.push(fn); }

  build(scene: THREE.Scene): void {
    for (const t of this.tiles.values()) {
      const meshes: THREE.BatchedMesh[] = [];
      for (const [look, wants] of Object.entries(t.wants) as [Look, Want[]][]) {
        const shapes = [...new Set(wants.map((w) => w.geo))];
        const verts = shapes.reduce((n, g) => n + g.getAttribute('position').count, 0);
        const mesh = new THREE.BatchedMesh(wants.length, verts, 0, MATERIAL[look]);
        // Nothing to sort, and the tile is culled whole: skip the per-instance pass every frame.
        mesh.perObjectFrustumCulled = false;
        mesh.sortObjects = false;
        mesh.castShadow = SHADOW[look];
        mesh.receiveShadow = look === 'solid';
        const ids = new Map(shapes.map((g) => [g, mesh.addGeometry(g)]));
        for (const w of wants) { w.slot.mesh = mesh; w.slot.id = mesh.addInstance(ids.get(w.geo)!); }
        scene.add(mesh);
        meshes.push(mesh);
      }
      this.built.push({ x: t.x, y: t.y, meshes });
    }
    this.tiles.clear();
    for (const fn of this.ready) fn();
    this.ready = [];
  }
}

const cache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/** A shape as every one in a batch must be: unindexed, with a position, a normal and a color (white
 *  where it has none, so its instance's color shows). */
function prepared(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  let out = cache.get(geo);
  if (out) return out;
  const src = geo.index ? geo.toNonIndexed() : geo;
  out = new THREE.BufferGeometry();
  out.setAttribute('position', src.getAttribute('position'));
  out.setAttribute('normal', src.getAttribute('normal'));
  const n = src.getAttribute('position').count;
  out.setAttribute('color', src.getAttribute('color')?.itemSize === 3 ? src.getAttribute('color') : new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  cache.set(geo, out);
  return out;
}

/** `geo` seen from both sides (its faces doubled, turned round), for a batch drawn front side only. */
export function bothSides(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const p = src.getAttribute('position'), nr = src.getAttribute('normal'), n = p.count;
  const pos = new Float32Array(n * 6), nor = new Float32Array(n * 6);
  pos.set(p.array as Float32Array); nor.set(nr.array as Float32Array);
  // Each triangle again with two corners swapped, its normals flipped.
  for (let t = 0; t < n; t += 3) {
    for (const [to, from] of [[0, 0], [1, 2], [2, 1]]) {
      const i = (n + t + to) * 3, j = (t + from) * 3;
      for (let c = 0; c < 3; c++) { pos[i + c] = p.array[j + c]; nor[i + c] = -nr.array[j + c]; }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
