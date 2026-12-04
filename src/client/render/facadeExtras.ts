// More on a modern building's outside walls, over what buildingFinish.ts makes them of (the building
// shader, render/buildingMaterial.ts). A stone string course at each floor on brick and render. In the
// windows: the frame painted white or bronze (bare aluminium on precast and steel), the glass catching
// the sky, a blind half down or curtains drawn in some (the same ones whose light is slatted or
// framed at night), a mullion down a wide pane, a box air-conditioner in the odd flat's. Up top: a
// stone coping on the parapet with dentils in the cornice's bed on brick, a house's painted eaves
// fascia, and stone quoins up the corners of some brick and render buildings. All on the walls: the
// roofs, which are what you see from above, aren't touched.

/** After the wall's finish, before the windows: the string courses. Declares `stoneC`. */
export const FACADE_COURSES = /* glsl */ `
  vec3 stoneC = vec3(0.57, 0.55, 0.5) * (0.92 + 0.12 * vnoise(vec2(u * 0.7, v * 2.0) + vSeed));
  if (fin < 1.5 && kind < 1.5 && v > 3.0 && v < vFace.y - 0.6 && h21(vec2(vSeed, 6.6)) < 0.7) {
    float fy = fract(v / floorH) * floorH;
    col = mix(col, stoneC, step(fy, 0.12) * 0.9);
    col *= 1.0 - 0.22 * step(floorH - 0.05, fy);
  }
`;

/** Before the glass goes in: changes `glass`, declares `frameC`, `shopGlass` and `dim` (what's left
 *  of a pane's light past the air-conditioner and the mullion). */
export const FACADE_GLASS = /* glsl */ `
  vec3 shopGlass = glass;
  bool alu = (fin > 1.5 && fin < 2.5) || fin > 3.5;
  vec3 frameC = alu ? vec3(0.55, 0.57, 0.6)
    : fin > 2.5 ? vec3(0.9, 0.89, 0.86)
    : mix(vec3(0.88, 0.88, 0.86), vec3(0.2, 0.18, 0.16), step(0.62, h21(vec2(vSeed, 8.8))));
  glass *= 0.8 + 0.45 * smoothstep(0.3, 0.84, f.y) * (0.7 + 0.3 * vnoise(vec2(u * 0.5, cell.y)));
  float style = h21(cell * 2.3 + vWin.y);
  float blind = step(style, 0.3) * step(mix(0.84, 0.42, h21(cell + vWin.y + 9.1)), f.y);
  float curtain = step(0.3, style) * step(style, 0.65) * step(0.3, abs(f.x - 0.5));
  float ac = step(0.95, h21(cell + vWin.y + 1.7)) * step(density, 0.75) * step(kind, 0.5)
           * step(0.3, f.y) * step(f.y, 0.46) * step(0.28, f.x) * step(f.x, 0.72);
  float mull = step(1.1, paneWidth) * step(abs(f.x - 0.5), 0.04 / paneWidth);
  vec3 cloth = mix(vec3(0.78, 0.74, 0.64), vec3(0.5, 0.26, 0.22), step(0.55, h21(cell + 2.2)));
  glass = mix(glass, vec3(0.8, 0.79, 0.74) * mix(0.95, 0.9 + 0.1 * step(0.5, fract(v / 0.05)), aaV), blind * 0.9);
  glass = mix(glass, cloth, curtain * 0.9);
  glass = mix(glass, vec3(0.62, 0.63, 0.62) * mix(0.92, 0.85 + 0.15 * step(0.5, fract(u / 0.04)), aaU), ac);
  glass = mix(glass, frameC, mull);
  float dim = clamp(1.0 - ac - mull, 0.0, 1.0);
`;

/** After the window trim: the parapet's coping and dentils, a house's eaves, quoins. */
export const FACADE_TOP = /* glsl */ `
  {
    float wallOnly = 1.0 - max(inWin * wins, store);
    float d = vFace.y - v;
    if (kind > 1.5) {
      // A house's eaves: a painted fascia board and the shadow under the overhang.
      col = mix(col, vec3(0.9, 0.89, 0.86), step(d, 0.2) * wallOnly);
      col *= 1.0 - 0.35 * step(0.2, d) * step(d, 0.34);
    } else if (fin < 2.5 && vFace.y - vFace.z > 3.0) {
      // The parapet's coping over the cornice, and dentils in the cornice's bed on brick.
      col = mix(col, stoneC * 1.15, step(d, 0.1) * wallOnly);
      col *= 1.0 - 0.3 * step(0.12, d) * step(d, 0.3) * step(0.5, fract(u / 0.26)) * aaU * step(fin, 0.5) * wallOnly;
    }
    // Quoins up the corners of some brick and render buildings, alternating long and short.
    float dc = min(vAcross, vFace.x - vAcross), qy = (v - 0.5) / 0.33;
    float qw = mod(floor(qy), 2.0) < 0.5 ? 0.48 : 0.3;
    float quoin = step(dc, qw) * step(0.5, v) * step(v, vFace.y - 0.45) * step(h21(vec2(vSeed, 3.3)), 0.45) * step(fin, 1.5);
    float qj = min(1.0, step(fract(qy), 0.07) + step(qw - 0.025, dc)) * aaV;
    col = mix(col, stoneC * (1.0 - 0.28 * qj), quoin * wallOnly);
  }
`;
