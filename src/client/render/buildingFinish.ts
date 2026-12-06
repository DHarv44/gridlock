// What a modern building's outside walls are made of, and the trim round their windows (the building
// shader, render/buildingMaterial.ts). The finish follows the wall's color: warm, dark walls are brick
// in running bond, pale ones stucco, cool grays precast panels jointed between the windows, houses lap
// siding, sheds ribbed steel over a block plinth. Windows get a stone sill with a drip shadow under it,
// a lintel over them (a soldier course in brick), a recess you can see the reveal of, and a streak of
// dirt washed down from the sill. Walls weather toward their tops and a cornice runs under the parapet.
// The fine work (mortar, boards, ribs) fades out as it gets smaller than a pixel or two, so the
// overhead camera sees the walls' color and nothing that shimmers.
import { FLOOR_H } from '../../shared/world/levels';

/** GLSL functions, in the fragment shader's common block (after vnoise). */
export const FINISH_FNS = /* glsl */ `
  // 0 brick, 1 render, 2 precast panels, 3 lap siding, 4 ribbed steel.
  float finishOf(vec3 wc, float seed, float kind) {
    float s = h21(vec2(seed, 4.7));
    float lum = dot(wc, vec3(0.3, 0.55, 0.15));
    float warm = (wc.r - wc.b) / max(wc.r, 0.01);
    bool brickish = warm > 0.5 && lum < 0.3 && s < 0.85;
    if (kind > 0.5 && kind < 1.5) return 4.0;
    if (kind > 1.5) return brickish && s < 0.5 ? 0.0 : (s < 0.75 ? 3.0 : 1.0);
    if (brickish) return 0.0;
    return (wc.b >= wc.r * 0.9 || lum < 0.12) && s < 0.7 ? 2.0 : 1.0;
  }

  vec3 wallFinish(vec3 c, float fin, float u, float v, float across, float seed, float top, float aaU, float aaV) {
    float aa = aaU * aaV;
    if (fin < 0.5) {
      // Running bond: 75 mm courses, 225 mm bricks, each a little different, in pale mortar.
      float course = floor(v / 0.075);
      float run = u + mod(course, 2.0) * 0.1125;
      float bi = floor(run / 0.225);
      float bed = step(fract(v / 0.075), 0.14), head = step(fract(run / 0.225), 0.045);
      vec3 mortar = vec3(0.2, 0.19, 0.17);
      vec3 near = c * (0.8 + 0.34 * h21(vec2(bi, course) + seed));
      near = mix(near, mortar, max(bed * aaV, head * aa) * 0.8);
      c = mix(mix(c, mortar, 0.1), near, aaV);
    } else if (fin < 1.5) {
      // Render: a fine float-finish grain and broad patches where it was made good.
      c *= 0.9 + 0.16 * vnoise(vec2(u * 0.3, v * 0.45) + seed);
      c *= mix(1.0, 0.94 + 0.1 * vnoise(vec2(u, v) * 9.0), aa);
    } else if (fin < 2.5) {
      // Precast: each panel cast a shade apart (the joints come with the windows).
      c *= 0.92 + 0.12 * h21(vec2(floor(across / 1.5), floor(v / ${FLOOR_H})) + seed);
      c *= mix(1.0, 0.96 + 0.06 * vnoise(vec2(u, v) * 14.0), aa);
    } else if (fin < 3.5) {
      // Lap siding: 200 mm boards, the shadow line under each one's lap.
      float b = fract(v / 0.2);
      c *= mix(0.97, 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.14, b)) + 0.05 * smoothstep(0.14, 1.0, b), aaV);
    } else {
      // Trapezoidal steel ribs every 200 mm, over a plinth of concrete block.
      float r = fract(across / 0.2);
      float rib = smoothstep(0.0, 0.08, r) - smoothstep(0.42, 0.5, r);
      c *= mix(1.0, 0.86 + 0.2 * rib, aaU);
      if (v < 1.2) {
        float bc = floor(v / 0.2);
        float blk = step(fract(v / 0.2), 0.06) + step(fract((across + mod(bc, 2.0) * 0.2) / 0.4), 0.03);
        c = vec3(0.3, 0.3, 0.29) * (0.92 + 0.12 * h21(vec2(floor((across + mod(bc, 2.0) * 0.2) / 0.4), bc)));
        c *= 1.0 - 0.25 * min(1.0, blk) * aa;
      }
    }
    // Weather: grime streaking down from the top, heaviest under the parapet.
    float streak = vnoise(vec2(u * 2.2, v * 0.12) + seed) * smoothstep(top - 6.0, top - 0.5, v);
    c *= 1.0 - 0.14 * streak;
    // A cornice under the parapet: a lit band over a shadowed bed (not on sheds or houses' eaves).
    if (fin < 2.5 && top > 5.0) {
      c = mix(c, c * 1.22, step(top - 0.32, v) * step(v, top - 0.12));
      c *= 1.0 - 0.3 * step(top - 0.44, v) * step(v, top - 0.32);
    }
    return c;
  }
`;

/** GLSL inside the modern facade branch, after the glass goes in: sills, lintels, reveals, streaks,
 *  panel joints. Reads `f`, `cell`, `inWin`, `wins`, `bay`, `bayWidth`, `paneWidth`, `fin`, `aaU`,
 *  `aaV`; changes `col`. */
export const WINDOW_TRIM = /* glsl */ `
  {
    float fx = f.x, fy = f.y, ox = 0.06 / max(0.1, paneWidth);
    float span = step(-ox, fx) * step(fx, 1.0 + ox) * wins;
    // The recess: the reveal's shadow along the top of the glass and down one side.
    float rev = inWin * wins * max(step(0.79, fy), step(fx, 0.07) * 0.7);
    col = mix(col, col * 0.5, rev);
    // A lit room isn't a flat panel: the light falls off under the ceiling, and each window has its
    // own blinds (slats), curtains drawn to the sides, or a bare pane. The reveal shades it too.
    float room = inWin * wins;
    float style = h21(cell * 2.3 + vWin.y);
    float inside = mix(0.42, 0.7, 1.0 - smoothstep(0.4, 0.84, fy));
    if (style < 0.3) inside *= 1.0 - 0.3 * step(0.55, fract(fy * paneWidth * 9.0)) * aaV;
    else if (style < 0.65) inside *= 1.0 - 0.6 * step(abs(fx - 0.5), 0.5) * (1.0 - step(abs(fx - 0.5), 0.3));
    lit *= mix(1.0, inside * (1.0 - 0.6 * rev), room);
    // A sill standing proud, its drip shadow under it.
    bool precast = fin > 1.5 && fin < 2.5;
    vec3 stone = fin > 2.5 && fin < 3.5 ? vec3(0.78, 0.77, 0.73) : vec3(0.5, 0.48, 0.44) * (0.9 + 0.2 * vnoise(vec2(fx * 4.0, cell.x)));
    // Precast walls have a slim aluminum flashing for a sill, flush with the panel, and no lintel.
    if (precast) stone = vec3(0.3, 0.31, 0.32);
    float s0 = precast ? 0.225 : 0.205;
    float sill = span * step(s0, fy) * step(fy, 0.245);
    col = mix(col, stone, sill);
    col *= 1.0 - (precast ? 0.25 : 0.45) * span * step(s0 - 0.02, fy) * step(fy, s0);
    // Over the window: a limestone lintel (with a keystone on brick), a trim board on siding.
    float lin = span * step(0.845, fy) * step(fy, 0.915);
    if (fin < 3.5 && !precast) {
      float key = fin < 0.5 ? step(abs(fx - 0.5), 0.05) * step(0.84, fy) * step(fy, 0.935) * span : 0.0;
      col = mix(col, fin > 2.5 ? vec3(0.78, 0.77, 0.73) : stone * 1.15, max(lin, key));
      col *= 1.0 - 0.25 * span * step(0.915, fy) * step(fy, 0.93) * (1.0 - key);
    }
    // Dirt washed down from the sill's ends and middle, fading as it goes.
    float wash = span * step(fy, 0.185) * smoothstep(0.0, 0.185, fy) * vnoise(vec2(fx * paneWidth * 5.0, cell.y * 3.1 + vWin.y));
    col *= 1.0 - 0.22 * wash * aaU;
    // Precast panels meet between the windows.
    if (fin > 1.5 && fin < 2.5) {
      float edge = min(fract(bay), 1.0 - fract(bay)) * bayWidth;
      col *= 1.0 - 0.35 * step(edge, 0.012) * aaU * step(${FLOOR_H}, v);
    }
  }
`;
