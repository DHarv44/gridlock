// A broadleaf's fine twigs, the haze of them at the crown's edge in winter that its modeled limbs
// (art/trees.py) are too few to make: a handful of crossed cards in the crown, alpha-tested, in
// with the tree's wood in one instanced mesh (no extra draws). Three upright cards show a crown of
// twigs rising off the limbs from the street; two flat ones show the fan of them from above, and
// take the snow on top (they face up: seasonLook.ts withSnow). In full leaf they're hidden under
// the canopy and cut out besides; through the fall they show as the crown thins.
//   One atlas drawn here (deterministic): the top-down fan on the left, the upright crown on the
// right, solid below for the wood itself. Its smaller sizes keep the twigs' coverage (alpha boosted
// as it halves), so from the top-down camera the crown stays a lacy disc instead of fading out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../../shared/rng';
import { outOfCrown } from './crownCover';
import { budSeason, leafSeason } from './seasonLook';

const SIZE = 512, HALF = SIZE / 2;
/** Where the wood's texels are (u, v): the solid part of the atlas. */
const WOOD_UV = [0.5, 0.2];

function twigs(g: CanvasRenderingContext2D, rng: Rng, x: number, y: number, a: number, len: number, w: number, depth: number, up: boolean): void {
  const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
  g.lineWidth = w;
  g.beginPath(); g.moveTo(x, y);
  g.quadraticCurveTo((x + x1) / 2 + rng.range(-0.08, 0.08) * len, (y + y1) / 2 + rng.range(-0.08, 0.08) * len, x1, y1);
  g.stroke();
  if (depth <= 0) return;
  const n = depth > 2 ? 2 : 3;
  for (let k = 0; k < n; k++) {
    // Upright, the twigs turn up toward the light.
    let b = a + rng.range(-0.55, 0.55) + (k === 0 ? 0 : (k % 2 ? 0.3 : -0.3));
    if (up) b += (-Math.PI / 2 - b) * 0.18;
    const t = k === 0 ? 1 : rng.range(0.45, 0.9);
    twigs(g, rng, x + (x1 - x) * t, y + (y1 - y) * t, b, len * rng.range(0.55, 0.72), Math.max(0.8, w * 0.68), depth - 1, up);
  }
}

let atlas: THREE.Texture | null = null;

/** The twig atlas (made once): white with alpha, tinted by each tree's bark color. */
export function twigAtlas(): THREE.Texture {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d')!;
  const rng = new Rng(4219);
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  // From above: a fan from the middle out to the rim.
  for (let k = 0; k < 9; k++) {
    const a = (k + rng.range(0, 0.6)) / 9 * Math.PI * 2;
    twigs(g, rng, HALF / 2 + Math.cos(a) * 22, HALF / 2 + Math.sin(a) * 22, a, 46, 3.2, 4, false);
  }
  // From the side: rising from the limbs' fork (its foot) into a dome.
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k / 6 - 0.5) * 2.3 + rng.range(-0.1, 0.1);
    twigs(g, rng, HALF * 1.5 + (k / 6 - 0.5) * 50, HALF - 30 - rng.range(0, 30), a, 54, 3.4, 4, true);
  }
  // The wood: solid, well clear of the twigs (so their smaller sizes don't run together).
  g.fillStyle = '#fff';
  g.fillRect(0, HALF + 48, SIZE, SIZE - HALF - 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Each smaller size: halved, its coverage kept (alpha boosted).
  const levels: HTMLCanvasElement[] = [c];
  for (let s = SIZE / 2; s >= 1; s /= 2) {
    const m = document.createElement('canvas');
    m.width = m.height = s;
    const mg = m.getContext('2d')!;
    mg.drawImage(levels[levels.length - 1], 0, 0, s, s);
    const d = mg.getImageData(0, 0, s, s);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.min(255, d.data[i] * 1.7);
    mg.putImageData(d, 0, 0);
    levels.push(m);
  }
  tex.mipmaps = levels as unknown as THREE.Texture['mipmaps'];
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  atlas = tex;
  return tex;
}

/** A card: corners (x, y, z) a, b, c, d with uv rect [u0, v0, u1, v1] (a at u0 v0, c at u1 v1). */
function card(a: number[], b: number[], c: number[], d: number[], uv: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

/** Only what the merge needs (`aOut`: the wood out past the crown, crownCover.ts; none on a card). */
function bare(g: THREE.BufferGeometry, uv?: number[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const src = g.index ? g.toNonIndexed() : g;
  out.setAttribute('position', src.getAttribute('position'));
  if (!src.getAttribute('normal')) src.computeVertexNormals();
  out.setAttribute('normal', src.getAttribute('normal'));
  const n = src.getAttribute('position').count;
  out.setAttribute('uv', uv ? new THREE.Float32BufferAttribute(new Array(n).fill(0).flatMap(() => uv), 2) : src.getAttribute('uv'));
  out.setAttribute('aOut', src.getAttribute('aOut') ?? new THREE.Float32BufferAttribute(new Float32Array(n), 1));
  return out;
}

/** The wood (model space, y up) with twig cards in the crown (`leaves`: the canopy), its tips out
 *  past the canopy marked (hidden in full leaf). */
export function withTwigs(wood: THREE.BufferGeometry, leaves: THREE.BufferGeometry): THREE.BufferGeometry {
  wood = wood.clone();
  wood.setAttribute('aOut', new THREE.Float32BufferAttribute(outOfCrown(wood, leaves), 1));
  leaves.computeBoundingBox();
  const crown = leaves.boundingBox!;
  const ctr = crown.getCenter(new THREE.Vector3()), h = crown.getSize(new THREE.Vector3()).multiplyScalar(0.5 * 0.88);
  const cards: THREE.BufferGeometry[] = [];
  // Upright, through the middle, a third of a turn apart: from the crown's foot to its top.
  const y0 = crown.min.y + (crown.max.y - crown.min.y) * 0.05, y1 = crown.max.y - (crown.max.y - crown.min.y) * 0.04;
  const r = Math.max(h.x, h.z);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    cards.push(card([ctr.x - cx, y0, ctr.z - cz], [ctr.x + cx, y0, ctr.z + cz], [ctr.x + cx, y1, ctr.z + cz], [ctr.x - cx, y1, ctr.z - cz], [0.5, 0.5, 1, 1]));
  }
  // Flat, two layers turned against each other, the upper one smaller.
  for (const [y, s, a] of [[ctr.y + h.y * 0.35, 0.8, 0.5], [ctr.y - h.y * 0.15, 1, 0]]) {
    const c = Math.cos(a) * s, sn = Math.sin(a) * s;
    const p = (u: number, v: number) => [ctr.x + (u * c - v * sn) * h.x, y, ctr.z + (u * sn + v * c) * h.z];
    cards.push(card(p(-1, 1), p(1, 1), p(1, -1), p(-1, -1), [0, 0.5, 0.5, 1]));
  }
  return mergeGeometries([bare(wood, WOOD_UV), ...cards.map((g) => bare(g))])!;
}

/** GLSL: the twigs are cut out in full leaf (the canopy's there) and drawn as it thins; so are the
 *  branch tips out past the canopy (crownCover.ts; cut near the crown's side of the branch, so no
 *  stub shows), each tree's at a fullness of its own (in spring they go as its leaves fill in, in
 *  the fall they're back as its leaves drop). */
const HIDE = `if (vMapUv.y > 0.48 && uLeafSeason.x > 0.92) discard;
  if (vOut > 0.2 && uLeafSeason.x > 0.55 + 0.3 * fract(sin(dot(vTwigTree, vec2(12.9898, 78.233))) * 43758.5453)) discard;`;
/** GLSL: in early spring the twigs' buds break, a haze of young green in clumps over the crown. */
const BUDS = `if (vMapUv.y > 0.48 && uBuds > 0.0) {
    float b = smoothstep(0.38, 0.62, snNoise(vSnowW.xz * 2.3 + vec2(0.83, -0.57) * vSnowW.y * 2.3));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.17, 0.012), uBuds * (0.35 + 0.5 * b));
  }`;
/** GLSL: a card seen edge-on would squash its twigs into a dark streak, so it thins out instead. */
const EDGE = `if (vMapUv.y > 0.48) diffuseColor.a *= smoothstep(0.12, 0.42, abs(dot(normalize(vNormal), normalize(vViewPosition))));`;

/** Each vertex's mark (out past the crown) and its tree (instanced, a tree an instance). */
const VARYINGS = 'varying float vOut;\nvarying vec2 vTwigTree;';
const VERTEX = `vOut = aOut;
  #ifdef USE_INSTANCING
    vTwigTree = instanceMatrix[3].xz;
  #else
    vTwigTree = vec2(0.0);
  #endif`;

/** The season, and the out-past-the-crown marks, on a twig shader (its color's or its shadow's). */
function seasoned(sh: THREE.WebGLProgramParametersWithUniforms, frag: string): void {
  sh.uniforms.uLeafSeason = leafSeason;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\nattribute float aOut;\n${VARYINGS}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX}`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform vec4 uLeafSeason;\n${VARYINGS}`)
    .replace('#include <alphatest_fragment>', frag);
}

/** The wood's material, twigs and all (`mat`: its seasonal base, withSnow): the atlas, cut out. */
export function twigWood<M extends THREE.MeshLambertMaterial>(mat: M): M {
  mat.map = twigAtlas();
  mat.alphaTest = 0.5;
  mat.side = THREE.DoubleSide;
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, renderer) => {
    prev(sh, renderer);
    sh.uniforms.uBuds = budSeason;
    seasoned(sh, `${EDGE}\n#include <alphatest_fragment>\n${HIDE}\n${BUDS}`);
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec4 uLeafSeason;', 'uniform vec4 uLeafSeason;\nuniform float uBuds;');
  };
  mat.customProgramCacheKey = () => `${prevKey()}|twigs`;
  return mat;
}

/** The wood's shadow, twigs (and the tips past the crown) cut out the same way. */
export function twigDepth(): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: twigAtlas(), alphaTest: 0.5, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => seasoned(sh, `#include <alphatest_fragment>\n${HIDE}`);
  mat.customProgramCacheKey = () => 'twig-depth';
  return mat;
}
