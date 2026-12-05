// The ground out along the view at eye level (ground.ts): coarse chunks out to the fog, a pixel a
// meter, all drawn as ONE mesh (one scene object, one draw call) from a texture array, a layer a chunk.
// A far chunk goes once it's been out of the view a while, when there are too many (twice what the
// view wants), and when the full chunk is built in its place.
import * as THREE from 'three';
import type { CityMap } from '../../shared/world/city';
import { CHUNK, paintChunk } from './groundPaint';
import { terrainGeo } from './terrainMesh';

/** Pixels per meter of a far chunk, and its texture's side. */
const FAR_PX = 1;
const SIDE = CHUNK * FAR_PX;
/** Layers in the texture array: the most far chunks ever kept (64 KB each with mipmaps). */
const LAYERS = 128;
/** Frames out of the view before a far chunk's dropped. */
const UNUSED = 300;
/** Frames between rebuilds of the mesh for chunks that came in (one dropped rebuilds it at once, so
 *  it never shows through the full chunk built in its place). */
const REBUILD_EVERY = 8;

/** `geo`: its bent surface out in the hills (terrainMesh.ts), else the shared flat square. */
interface Far { layer: number; used: number; geo: THREE.BufferGeometry | null; x: number; z: number }

export class FarGround {
  private chunks = new Map<number, Far>();
  private free: number[] = [];
  private tex: THREE.DataArrayTexture;
  private mesh: THREE.Mesh;
  readonly material: THREE.MeshLambertMaterial;
  private canvas = document.createElement('canvas');
  private flat = new THREE.PlaneGeometry(CHUNK, CHUNK).rotateX(-Math.PI / 2);
  /** Chunks came in since the last rebuild; one went (rebuild now). */
  private dirty = false;
  private gone = false;
  private built = -REBUILD_EVERY;

  constructor(scene: THREE.Scene, private map: CityMap, renderer: THREE.WebGLRenderer) {
    for (let l = LAYERS - 1; l >= 0; l--) this.free.push(l);
    const tex = new THREE.DataArrayTexture(new Uint8Array(SIDE * SIDE * 4 * LAYERS), SIDE, SIDE, LAYERS);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tex.needsUpdate = true;
    this.tex = tex;
    // Lambert (lit and fogged like the near ground), its color from the chunk's layer. alphaTest: a
    // trench's cut-out (groundPaint.ts) shows through.
    const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.5 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.farMap = { value: tex };
      s.vertexShader = `attribute float farLayer;\nvarying vec3 vFar;\n${s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvFar = vec3(uv, farLayer);')}`;
      s.fragmentShader = `uniform highp sampler2DArray farMap;\nvarying vec3 vFar;\n${s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture(farMap, vFar);')}`;
    };
    mat.customProgramCacheKey = () => 'farGround';
    this.material = mat;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.mesh.frustumCulled = false; // (it's round the camera: always partly in view)
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  has(k: number): boolean { return this.chunks.has(k); }
  /** Wanted this frame (out along the view, or under the full chunk still being built). */
  touch(k: number, frame: number): void { const c = this.chunks.get(k); if (c) c.used = frame; }

  /** A far chunk built over frames (a job, ground.ts): its land's shape, then its paint. */
  *build(k: number, i: number, j: number, frame: number): Generator<void> {
    const hills = yield* terrainGeo(i * CHUNK, j * CHUNK, CHUNK);
    yield* paintChunk(this.map, i, j, this.canvas, FAR_PX);
    const layer = this.free.pop();
    if (layer === undefined) { hills?.dispose(); return; }
    // Into its layer, bottom row first (a canvas texture's flipped; layers can't be).
    const px = this.canvas.getContext('2d')!.getImageData(0, 0, SIDE, SIDE).data;
    const data = this.tex.image.data as Uint8Array, row = SIDE * 4, base = layer * SIDE * row;
    for (let r = 0; r < SIDE; r++) data.set(px.subarray((SIDE - 1 - r) * row, (SIDE - r) * row), base + r * row);
    this.tex.addLayerUpdate(layer);
    this.tex.needsUpdate = true;
    this.chunks.set(k, { layer, used: frame, geo: hills, x: (i + 0.5) * CHUNK, z: (j + 0.5) * CHUNK });
    this.dirty = true;
  }

  /** The full chunk's built here (or the far one isn't wanted): it goes. */
  drop(k: number): void {
    const c = this.chunks.get(k);
    if (!c) return;
    c.geo?.dispose();
    this.free.push(c.layer);
    this.chunks.delete(k);
    this.gone = true;
  }

  /** Once a frame, after the builds: drop what's not wanted (out of the view UNUSED frames, or the
   *  oldest over twice what the view wants), then rebuild the mesh if it changed. */
  update(frame: number, inView: number): void {
    for (const [k, c] of this.chunks) if (frame - c.used > UNUSED) this.drop(k);
    const cap = Math.min(LAYERS - 1, Math.max(24, inView * 2));
    if (this.chunks.size > cap) {
      const old = [...this.chunks.entries()].filter(([, c]) => c.used !== frame).sort((a, b) => a[1].used - b[1].used);
      for (const [k] of old.slice(0, this.chunks.size - cap)) this.drop(k);
    }
    if (this.gone || (this.dirty && frame - this.built >= REBUILD_EVERY)) this.rebuild(frame);
  }

  /** All the far chunks merged into the one mesh, each with its texture layer. */
  private rebuild(frame: number): void {
    this.gone = this.dirty = false;
    this.built = frame;
    let nv = 0, ni = 0;
    for (const c of this.chunks.values()) { const g = c.geo ?? this.flat; nv += g.attributes.position.count; ni += g.index!.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), lay = new Float32Array(nv);
    const idx = new Uint32Array(ni);
    let v = 0, n = 0;
    for (const c of this.chunks.values()) {
      const g = c.geo ?? this.flat, p = g.attributes.position.array, cnt = g.attributes.position.count, ix = g.index!.array;
      for (let q = 0; q < cnt; q++) {
        pos[(v + q) * 3] = p[q * 3] + c.x;
        pos[(v + q) * 3 + 1] = p[q * 3 + 1];
        pos[(v + q) * 3 + 2] = p[q * 3 + 2] + c.z;
      }
      nor.set(g.attributes.normal.array, v * 3);
      uv.set(g.attributes.uv.array, v * 2);
      lay.fill(c.layer, v, v + cnt);
      for (let q = 0; q < ix.length; q++) idx[n + q] = ix[q] + v;
      v += cnt;
      n += ix.length;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('farLayer', new THREE.BufferAttribute(lay, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh.geometry.dispose();
    this.mesh.geometry = geo;
    this.mesh.visible = nv > 0;
  }

  /** How many far chunks are kept (the perf checks read it). */
  get size(): number { return this.chunks.size; }
}
