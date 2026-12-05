// The street props' meshes (render/breakables.ts, signalHeads.ts): one three.js InstancedMesh for
// the city per shape, holding only the instances in the map tiles near enough to draw, the near
// tiles' instances packed at its front and drawn as one (`count`). A tile's lamp posts, hydrants,
// trash cans, mailboxes, box-built posts and its traffic lights' heads come and go with the tile.
// Not a BatchedMesh per tile: Chrome on Windows (ANGLE over Direct3D 11) draws a multi-draw one
// instance at a time, ~6,000 draws in each pass downtown; instancing is one draw per shape.
// Things ask for a place first (`add`); `build` makes the meshes to fit, then they're placed and
// colored, and `flush` packs them again after a tile or an instance comes or goes.
import * as THREE from 'three';
import { lampHeadMaterial } from './lampLight';
import { tileKey } from './instancing';

/** How a part is drawn: lit, its vertex colors times its own (`solid`); a lamp's lens, glowing at
 *  night like lampLight.ts's (`lamp`); a signal's lit lens, never shaded (`glow`). One material
 *  draws all three, told apart by a value in each vertex. */
export type Look = 'solid' | 'lamp' | 'glow';
const GLOW: Record<Look, number> = { solid: 0, lamp: 1, glow: 2 };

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

/** A map tile: drawn while near enough (breakables.ts switches `visible`). */
class Tile {
  private on = true;
  constructor(readonly x: number, readonly y: number, readonly index: number, private owner: TileBatches) {}
  get visible(): boolean { return this.on; }
  set visible(v: boolean) { if (v !== this.on) { this.on = v; this.owner.dirty = true; } }
}

/** One shape's instances across the city: each one's matrix and color kept here, copied into the
 *  mesh while its tile is drawn and it isn't hidden. */
class Group {
  mesh!: THREE.InstancedMesh;
  readonly tiles: Tile[] = [];
  private matrices!: Float32Array;
  private colors!: Float32Array;
  private hidden!: Uint8Array;
  /** Each instance's place in the mesh (-1: not drawn). */
  private packed!: Int32Array;
  /** The instances by tile (`order`, from `start[t]` to `start[t + 1]` for tile t). */
  private order!: Int32Array;
  private start!: Int32Array;
  dirty = true;
  /** The instances changed since the last `flush` (from `lo` up to `hi`), in the mesh. */
  private lo = Infinity;
  private hi = -1;

  constructor(readonly geo: THREE.BufferGeometry, readonly mat: THREE.Material, readonly shadow: boolean) {}

  build(scene: THREE.Scene, tileCount: number): void {
    const n = this.tiles.length;
    this.matrices = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) this.matrices[i * 16] = this.matrices[i * 16 + 5] = this.matrices[i * 16 + 10] = this.matrices[i * 16 + 15] = 1;
    this.colors = new Float32Array(n * 3).fill(1);
    this.hidden = new Uint8Array(n);
    this.packed = new Int32Array(n).fill(-1);
    this.start = new Int32Array(tileCount + 1);
    for (const t of this.tiles) this.start[t.index + 1]++;
    for (let t = 0; t < tileCount; t++) this.start[t + 1] += this.start[t];
    const next = this.start.slice(0, tileCount);
    this.order = new Int32Array(n);
    this.tiles.forEach((t, i) => { this.order[next[t.index]++] = i; });
    const mesh = (this.mesh = new THREE.InstancedMesh(this.geo, this.mat, n));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    // Spread over the city: the camera's frustum always holds some of it.
    mesh.frustumCulled = false;
    mesh.castShadow = this.shadow; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.userData.tileBatch = true;
    scene.add(mesh);
  }

  setMatrix(i: number, m: THREE.Matrix4): void {
    m.toArray(this.matrices, i * 16);
    const p = this.packed[i];
    if (p >= 0) { m.toArray(this.mesh.instanceMatrix.array, p * 16); this.touch(p); }
  }

  setColor(i: number, c: THREE.Color): void {
    c.toArray(this.colors, i * 3);
    const p = this.packed[i];
    if (p >= 0) { c.toArray(this.mesh.instanceColor!.array, p * 3); this.touch(p); }
  }

  private touch(p: number): void { if (p < this.lo) this.lo = p; if (p > this.hi) this.hi = p; }

  /** Sends what changed to the GPU: packed again, or the instances changed in place. */
  flush(tiles: Tile[], all: boolean): void {
    if (all || this.dirty) { this.pack(tiles); return; }
    if (this.hi < 0) return;
    const n = this.hi - this.lo + 1, am = this.mesh.instanceMatrix, ac = this.mesh.instanceColor!;
    am.addUpdateRange(this.lo * 16, n * 16); ac.addUpdateRange(this.lo * 3, n * 3);
    am.needsUpdate = ac.needsUpdate = true;
    this.lo = Infinity; this.hi = -1;
  }

  setHidden(i: number, hide: boolean): void {
    if (!!this.hidden[i] !== hide) { this.hidden[i] = hide ? 1 : 0; this.dirty = true; }
  }

  /** Copies the drawn instances to the front of the mesh. */
  private pack(tiles: Tile[]): void {
    this.dirty = false;
    this.lo = Infinity; this.hi = -1;
    this.packed.fill(-1);
    const am = this.mesh.instanceMatrix, ac = this.mesh.instanceColor!;
    const ma = am.array as Float32Array, ca = ac.array as Float32Array;
    let c = 0;
    for (let t = 0; t < tiles.length; t++) {
      if (!tiles[t].visible) continue;
      for (let k = this.start[t]; k < this.start[t + 1]; k++) {
        const i = this.order[k];
        if (this.hidden[i]) continue;
        ma.set(this.matrices.subarray(i * 16, i * 16 + 16), c * 16);
        ca.set(this.colors.subarray(i * 3, i * 3 + 3), c * 3);
        this.packed[i] = c++;
      }
    }
    this.mesh.count = c;
    this.mesh.visible = c > 0;
    am.clearUpdateRanges(); ac.clearUpdateRanges();
    if (c) { am.addUpdateRange(0, c * 16); ac.addUpdateRange(0, c * 3); am.needsUpdate = ac.needsUpdate = true; }
  }
}

/** One instance's place: its shape's group and its number there; its tile. */
export class BatchSlot {
  constructor(private group: Group, readonly id: number, private tile: Tile) {}
  setMatrix(m: THREE.Matrix4): void { this.group.setMatrix(this.id, m); }
  setColor(c: THREE.Color): void { this.group.setColor(this.id, c); }
  setVisible(v: boolean): void { this.group.setHidden(this.id, !v); }
  /** Its tile is near enough to draw. */
  get drawn(): boolean { return this.tile.visible; }
}

export class TileBatches {
  private tileOf = new Map<number, Tile>();
  private tiles: Tile[] = [];
  private groups = new Map<THREE.BufferGeometry, Map<THREE.Material, Group>>();
  private ready: (() => void)[] = [];
  /** A tile came or went since the last `flush`. */
  dirty = true;

  /** The map tiles with something in them (anything with a `visible` switch), and a point in each. */
  get built(): readonly { x: number; y: number; tile: { visible: boolean } }[] { return this.tiles.map((t) => ({ x: t.x, y: t.y, tile: t })); }

  /** A place for one `geo` drawn as `look` in the tile holding (`x`, `y`); placed once built. With
   *  its own `mat` (a picture: a stop sign's face), `look` is only whether it casts a shadow. */
  add(x: number, y: number, look: Look, geo: THREE.BufferGeometry, mat?: THREE.Material): BatchSlot {
    const k = tileKey(x, y);
    let t = this.tileOf.get(k);
    if (!t) { t = new Tile(x, y, this.tiles.length, this); this.tileOf.set(k, t); this.tiles.push(t); }
    const shape = mat ? geo : prepared(geo, look), m = mat ?? material;
    let byMat = this.groups.get(shape);
    if (!byMat) this.groups.set(shape, (byMat = new Map()));
    let g = byMat.get(m);
    // A signal's lens and cap are in its housing's shadow.
    if (!g) byMat.set(m, (g = new Group(shape, m, look !== 'glow')));
    g.tiles.push(t);
    return new BatchSlot(g, g.tiles.length - 1, t);
  }

  /** Runs `fn` once the meshes are built (to place and color what it asked for). */
  afterBuild(fn: () => void): void { this.ready.push(fn); }

  build(scene: THREE.Scene): void {
    for (const byMat of this.groups.values()) for (const g of byMat.values()) g.build(scene, this.tiles.length);
    for (const fn of this.ready) fn();
    this.ready = [];
    this.flush();
  }

  /** Packs the meshes again where a tile or an instance came or went, and sends the instances that
   *  moved or changed color (each frame, after the cull). */
  flush(): void {
    const all = this.dirty;
    this.dirty = false;
    for (const byMat of this.groups.values()) for (const g of byMat.values()) g.flush(this.tiles, all);
  }
}

const cache = new Map<Look, WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>>();

/** A shape as the shared material draws it: its position, normal and index, a color (white where it
 *  has none, so its instance's color shows) and its look. */
function prepared(geo: THREE.BufferGeometry, look: Look): THREE.BufferGeometry {
  let byGeo = cache.get(look);
  if (!byGeo) cache.set(look, (byGeo = new WeakMap()));
  let out = byGeo.get(geo);
  if (out) return out;
  const n = geo.getAttribute('position').count;
  out = new THREE.BufferGeometry();
  out.setAttribute('position', geo.getAttribute('position'));
  out.setAttribute('normal', geo.getAttribute('normal'));
  if (geo.index) out.setIndex(geo.index);
  const color = geo.getAttribute('color');
  out.setAttribute('color', color?.itemSize === 3 ? color : new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  out.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(n).fill(GLOW[look]), 1));
  byGeo.set(geo, out);
  return out;
}

/** `geo` seen from both sides (its faces doubled, turned round), for a shape drawn front side only. */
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
