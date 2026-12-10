// Organic sculpted yard hedge geometry & 4-season foliage shader (Phase 2 Batch 2C).
// Replaces flat box slabs with softly crowned, undulating clipped-boxwood segments that still
// interlock seamlessly, rock on contact, and crush cleanly to brown twig stubble under cars.
// Per-instance seeds are computed strictly in the vertex shader (zero camera/wind shimmer).
import * as THREE from 'three';
import { leafSeason, windState, winterFrost, withSnow } from './seasonLook';

let cachedGeo: THREE.BufferGeometry | null = null;
let cachedMat: THREE.MeshLambertMaterial | null = null;

/** Unit organic clipped-boxwood hedge segment (x in [-0.5,0.5] along run, z in [-0.5,0.5] across,
 *  y in [0,1] standing on y = 0). Smooth-shaded with baked base-to-crown vertex AO. */
export function hedgeGeo(): THREE.BufferGeometry {
  if (cachedGeo) return cachedGeo;
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 3, 2);
  g.translate(0, 0.5, 0);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Organic boxwood growth undulations along the run (kept symmetrical at x = +/-0.5 so runs join)
    const endFade = Math.max(0, 1 - Math.pow(Math.abs(x) * 2, 4));
    const wave = Math.sin(x * 15.7 + 0.5) * 0.048 + Math.cos(x * 9.4 + z * 4.2) * 0.032;

    // Cross-section profile: tucked woody skirt at ground, pillowed leafy flanks, rounded crown top
    let zScale = 1.0;
    if (y < 0.05) {
      zScale = 0.78;
    } else if (y > 0.95) {
      zScale = 0.72;
      // Soft pillowed crown ridge down the spine + gentle organic mounds along the top
      const ridge = (1 - Math.min(1, Math.abs(z) * 2)) * 0.065;
      y = 0.96 + ridge + wave * 0.65 * endFade;
    } else if (y > 0.55) {
      zScale = 1.03 + wave * 0.55 * endFade;
      y += wave * 0.25 * endFade;
    } else {
      zScale = 1.05 + wave * 0.45 * endFade;
    }
    z *= zScale;
    // Slight inward taper at the very top end-edges only so cut ends feel trimmed, not razor-sharp
    if (y > 0.92 && Math.abs(x) > 0.48) x *= 0.975;

    pos.setXYZ(i, x, y, z);

    // Linear vertex AO: shadowed mulch/twig base -> lush mid flanks -> sunlit crown crest
    if (y < 0.08) col.setRGB(0.46, 0.44, 0.38);
    else if (y < 0.45) col.setRGB(0.76, 0.79, 0.72);
    else if (y < 0.85) col.setRGB(0.95, 0.97, 0.92);
    else {
      const hi = 1.04 + wave * 0.6 * endFade;
      col.setRGB(hi * 1.02, hi * 1.05, hi * 0.94);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return (cachedGeo = g);
}

/** Shared 4-season clipped-hedge material for TileBatches (1 draw call for all visible yard hedges).
 *  Preserves brown flattened twig stubble while tinting standing hedges through spring flush,
 *  summer dapple, autumn boxwood bronzing, winter frost & top-surface snow caps. */
export function hedgeMaterial(): THREE.MeshLambertMaterial {
  if (cachedMat) return cachedMat;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  withSnow(mat, 0, 0.42);
  const prev = mat.onBeforeCompile.bind(mat);
  const prevKey = mat.customProgramCacheKey.bind(mat);

  mat.onBeforeCompile = (sh, renderer) => {
    prev(sh, renderer);
    sh.uniforms.uLeafSeason = leafSeason;
    sh.uniforms.uWinterFrost = winterFrost;
    sh.uniforms.uWind = windState;

    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform vec4 uWind;
        varying vec2 vHedgeSeeds;
        varying vec3 vHedgeP;
        varying vec3 vHedgeN;
        varying vec3 vRestW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec2 hp = vec2(0.0);
          #ifdef USE_INSTANCING
            hp = instanceMatrix[3].xz;
          #endif
          vec2 qhp = floor(hp * 2.0 + 0.5);
          float s1 = fract(sin(dot(qhp, vec2(12.9898, 78.233))) * 43758.5453);
          float s2 = fract(sin(dot(qhp + vec2(19.0, 43.0), vec2(41.1, 289.7))) * 31415.9265);
          vHedgeSeeds = vec2(s1, s2);
          vHedgeP = position;
          vHedgeN = normalize(normal);
          vec4 rw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            rw = instanceMatrix * rw;
          #endif
          vRestW = (modelMatrix * rw).xyz;
          // Gentle breeze rustle on the upper hedge tips (base stays bolted to the ground).
          float tip = max(0.0, position.y - 0.35);
          float phase = uWind.x * (1.8 + uWind.y * 1.4) + dot(qhp, vec2(0.29, 0.37)) + position.x * 3.1;
          float gust = sin(phase) * (0.010 + uWind.y * 0.032) * tip;
          transformed.z += gust;
        }`)
      .replace('vSnowW = (modelMatrix * sw).xyz;', 'vSnowW = vRestW;');

    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec4 uLeafSeason;
        uniform float uWinterFrost;
        varying vec2 vHedgeSeeds;
        varying vec3 vHedgeP;
        varying vec3 vHedgeN;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 c = diffuseColor.rgb;
          // Keep car-flattened brown twig stubble woody; apply lush seasonal shifts to living foliage.
          float greenness = smoothstep(0.005, 0.065, c.g - c.r);
          float s1 = vHedgeSeeds.x;
          float s2 = vHedgeSeeds.y;
          vec2 lp = vec2(vHedgeP.x * 5.2 + s1 * 13.0, vHedgeP.y * 3.6 + vHedgeP.z * 2.8 + s2 * 9.0);
          float leafTex = snNoise(lp * 1.6) * 0.6 + snNoise(lp * 4.1 + 5.3) * 0.4;
          float sunTop = smoothstep(-0.2, 0.85, vHedgeN.y);

          // Rest-pose leaf-cluster micro-dapple + sunlit crown warmth
          vec3 foliage = c * mix(vec3(0.84, 0.88, 0.86), vec3(1.14, 1.12, 0.90), sunTop * 0.65 + leafTex * 0.35);
          foliage *= 0.88 + 0.24 * leafTex;

          // Spring: bright chartreuse-emerald new shoots on sunlit crown + occasional white privet blossom flecks
          foliage = mix(foliage, foliage * vec3(1.12, 1.28, 0.72), uLeafSeason.z * (0.45 + 0.55 * sunTop));
          float privet = uLeafSeason.w * step(0.80, s2) * smoothstep(0.58, 0.78, leafTex) * sunTop * 0.52;
          foliage = mix(foliage, vec3(0.92, 0.91, 0.85), privet);

          // Fall: semi-evergreen privet/boxwood warm bronze-olive & amber tips (harmonizes with autumn maples!)
          float turn = smoothstep(0.15 + s1 * 0.30, 0.78 + s1 * 0.22, uLeafSeason.y);
          vec3 bronze = s1 < 0.5 ? vec3(0.36, 0.28, 0.07) : vec3(0.44, 0.22, 0.05);
          foliage = mix(foliage, bronze * (0.78 + 0.44 * leafTex), turn * (0.48 + 0.35 * sunTop));

          // Winter: deeper muted evergreen-olive + silvery hoarfrost rim on cold winter mornings
          float winterDark = (1.0 - uLeafSeason.x) * 0.34;
          foliage = mix(foliage, foliage * vec3(0.74, 0.78, 0.68), winterDark);
          float frost = uWinterFrost * smoothstep(0.25, 0.82, sunTop * 0.7 + leafTex * 0.3) * 0.32;
          foliage = mix(foliage, vec3(0.76, 0.80, 0.85), frost);

          diffuseColor.rgb = mix(c * (0.88 + 0.22 * leafTex), foliage, greenness);
        }`)
      .replace('#include <opaque_fragment>', `
        float under = max(0.0, -vHedgeN.y);
        outgoingLight += diffuseColor.rgb * vec3(0.10, 0.13, 0.12) * under;
        #include <opaque_fragment>`);
  };

  mat.customProgramCacheKey = () => `${prevKey()}|hedgeSeasonV1`;
  return (cachedMat = mat);
}

/** Current seasonal RGB tint for hedge leaf rustle / car break-through particles (hedgeView.ts). */
export function seasonalHedgeLeafRGB(): [number, number, number] {
  const full = leafSeason.value.x;
  const autumn = leafSeason.value.y;
  const fresh = leafSeason.value.z;
  // Summer base boxwood green
  let r = 0.20, g = 0.35, b = 0.12;
  // Spring bright shoots
  r += fresh * 0.07; g += fresh * 0.11; b -= fresh * 0.02;
  // Autumn warm bronze-amber
  r = THREE.MathUtils.lerp(r, 0.46, autumn * 0.75);
  g = THREE.MathUtils.lerp(g, 0.29, autumn * 0.75);
  b = THREE.MathUtils.lerp(b, 0.08, autumn * 0.75);
  // Winter muted dark olive
  const w = (1 - full) * 0.35;
  r *= 1 - w * 0.28; g *= 1 - w * 0.24; b *= 1 - w * 0.12;
  return [r, g, b];
}
