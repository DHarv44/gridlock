// The street props' meshes, one to a map tile (render/breakables.ts, signalHeads.ts): everything in
// a tile goes in one three.js BatchedMesh, so a tile's lamp posts, hydrants, trash cans, mailboxes,
// box-built posts and its traffic lights' heads are one draw, not one per shape (PERF-BASELINE:
// draws and objects, not triangles, bound the street view). Things ask for a place first (`add`);
// `build` makes each tile's mesh to fit, then they're placed and colored.
import * as THREE from 'three';
import { lampHeadMaterial } from './lampLight';
import { tileKey } from './instancing';

/** How a part is drawn: lit, its vertex colors times its own (`solid`); a lamp's lens, glowing at
 *  night like lampLight.ts's (`lamp`); a signal's lit lens, never shaded (`glow`). One material
 *  draws all three, told apart by a value in each vertex. */
export type Look = 'solid' | 'lamp' | 'glow';
const GLOW: Record<Look, number> = { solid: 0, lamp: 1, glow: 2 };
/** One instance's place: its tile's mesh and its id there, once built. */
export interface BatchSlot { mesh: THREE.BatchedMesh; id: number }

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
material.onBeforeCompile = (shader) => {
  // The lamps' night glow, as the lamp lens material's (lampLight.ts sets it each frame).
  shader.uniforms.lampGlow = { value: lampHeadMaterial.emissive };
  shader.uniforms.lampLevel = { get value() { return lampHeadMaterial.emissiveIntensity; } };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform vec3 lampGlow;\nuniform float lampLevel;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vGlow > 0.5 && vGlow < 1.5) totalEmissiveRadiance += lampGlow * lampLevel;')
    // A signal's lens: its own color, as it is, unlit and not tone mapped.
    .replace('#include <tonemapping_fragment>', '#include <tonemapping_fragment>\nif (vGlow > 1.5) gl_FragColor.rgb = diffuseColor.rgb;');
};
material.customProgramCacheKey = () => 'tileBatch';

interface Want { geo: THREE.BufferGeometry; slot: BatchSlot }

export class TileBatches {
  private tiles = new Map<number, { x: number; y: number; wants: Want[] }>();
  private ready: (() => void)[] = [];
  /** Each tile's mesh, built, and where it is (a point in it). */
  readonly built: { x: number; y: number; mesh: THREE.BatchedMesh }[] = [];

  /** A place for one `geo` drawn as `look` in the tile holding (`x`, `y`); filled in by `build`. */
  add(x: number, y: number, look: Look, geo: THREE.BufferGeometry): BatchSlot {
    const k = tileKey(x, y);
    let t = this.tiles.get(k);
    if (!t) this.tiles.set(k, (t = { x, y, wants: [] }));
    const slot = { mesh: null as unknown as THREE.BatchedMesh, id: -1 };
    t.wants.push({ geo: prepared(geo, look), slot });
    return slot;
  }

  /** Runs `fn` once the meshes are built (to place and color what it asked for). */
  afterBuild(fn: () => void): void { this.ready.push(fn); }

  build(scene: THREE.Scene): void {
    for (const t of this.tiles.values()) {
      const shapes = [...new Set(t.wants.map((w) => w.geo))];
      const mesh = batch(shapes, t.wants.length, material);
      mesh.castShadow = mesh.receiveShadow = true;
      const ids = new Map(shapes.map((g) => [g, mesh.addGeometry(g)]));
      for (const w of t.wants) { w.slot.mesh = mesh; w.slot.id = mesh.addInstance(ids.get(w.geo)!); }
      scene.add(mesh);
      this.built.push({ x: t.x, y: t.y, mesh });
    }
    this.tiles.clear();
    for (const fn of this.ready) fn();
    this.ready = [];
  }
}

/** A BatchedMesh with room for `count` instances of `shapes`. Nothing to sort, and culled whole (by
 *  tile, or per instance by the caller): no pass over its instances every frame. */
export function batch(shapes: THREE.BufferGeometry[], count: number, mat: THREE.Material): THREE.BatchedMesh {
  const verts = shapes.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const mesh = new THREE.BatchedMesh(count, verts, 0, mat);
  mesh.perObjectFrustumCulled = false;
  mesh.sortObjects = false;
  return mesh;
}

const cache = new Map<Look, WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>>();

/** A shape as every one in the batch must be: unindexed, with a position, a normal, a color (white
 *  where it has none, so its instance's color shows) and its look. */
function prepared(geo: THREE.BufferGeometry, look: Look): THREE.BufferGeometry {
  let byGeo = cache.get(look);
  if (!byGeo) cache.set(look, (byGeo = new WeakMap()));
  let out = byGeo.get(geo);
  if (out) return out;
  const src = geo.index ? geo.toNonIndexed() : geo, n = src.getAttribute('position').count;
  out = new THREE.BufferGeometry();
  out.setAttribute('position', src.getAttribute('position'));
  out.setAttribute('normal', src.getAttribute('normal'));
  const color = src.getAttribute('color');
  out.setAttribute('color', color?.itemSize === 3 ? color : new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  out.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(n).fill(GLOW[look]), 1));
  byGeo.set(geo, out);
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
