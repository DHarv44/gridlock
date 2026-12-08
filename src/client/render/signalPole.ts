// AAA procedural traffic-light mast pole, bolted base, gusseted mast arm, and pedestrian signal
// hardware (Batch 2A). Built as vertex-colored geometry for shared TileBatches (0 extra draw calls).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tinted } from './roadSigns';

const CONCRETE = '#6c7075';
const STEEL = '#353a41';
const STEEL_DARK = '#262a30';
const FLANGE = '#2b3036';
const BOLT = '#9aa2aa';
const PED_BODY = '#1e2126';
const PUSH_YELLOW = '#d09b18';
const PUSH_DARK = '#1b1e22';
const PILOT_RED = '#b8241c';

export interface SignalPoleMeshes {
  pole: THREE.BufferGeometry;
  arm: THREE.BufferGeometry;
}

let cached: SignalPoleMeshes | undefined;

/** Builds shared vertex-colored geometry for every standing/falling traffic light pole & tapered mast arm.
 *  Local axes: +X out along mast arm over road, +Y up, -Z facing approaching traffic. */
export function signalPoleMeshes(): SignalPoleMeshes {
  if (cached) return cached;
  const parts: THREE.BufferGeometry[] = [];
  const cyl = (rt: number, rb: number, h: number, y: number, col: string, seg = 10, x = 0, z = 0) =>
    tinted(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), col);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, col: string) =>
    tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);

  // 1. Chamfered concrete footing + octagonal heavy steel anchor flange + 4 galvanized hex bolts.
  parts.push(
    cyl(0.25, 0.28, 0.12, 0.06, CONCRETE, 8),
    cyl(0.235, 0.245, 0.065, 0.152, FLANGE, 8),
    cyl(0.165, 0.205, 0.16, 0.265, STEEL_DARK, 10),
  );
  for (const [bx, bz] of [[0.18, 0.18], [-0.18, 0.18], [0.18, -0.18], [-0.18, -0.18]]) {
    parts.push(cyl(0.022, 0.022, 0.055, 0.198, BOLT, 6, bx * 0.86, bz * 0.86));
  }

  // 2. Tapered 10-sided dark municipal steel mast pole + access hatch + mid-shaft collar + finial cap.
  parts.push(
    cyl(0.105, 0.16, 6.46, 3.49, STEEL, 10),
    box(0.12, 0.36, 0.04, 0, 0.82, 0.145, STEEL_DARK),
    cyl(0.14, 0.14, 0.075, 3.55, FLANGE, 10),
    cyl(0.122, 0.112, 0.06, 6.75, FLANGE, 10),
    cyl(0.02, 0.115, 0.075, 6.815, STEEL_DARK, 10),
  );

  // 3. Heavy bolted mast-arm mounting saddle, vertical flange plate, upper/lower gussets & bolts (+X side).
  parts.push(
    cyl(0.132, 0.132, 0.44, 6.335, FLANGE, 10),
    box(0.075, 0.44, 0.27, 0.135, 6.335, 0, STEEL_DARK),
    box(0.22, 0.08, 0.045, 0.22, 6.47, 0, FLANGE),
    box(0.22, 0.08, 0.045, 0.22, 6.20, 0, FLANGE),
  );
  for (const [by, bz] of [[6.50, 0.095], [6.50, -0.095], [6.17, 0.095], [6.17, -0.095]]) {
    parts.push(box(0.095, 0.028, 0.028, 0.14, by, bz, BOLT));
  }

  // 4. Hooded dual-window Pedestrian Countdown Signal housing on crosswalk side (-X, facing -Z).
  // The live LED Walk / Flashing Hand + 5..1 countdown display is drawn inside this visor by SignalHeads.
  const px = -0.25, py = 2.58, pz = -0.18;
  parts.push(
    box(0.24, 0.055, 0.055, -0.12, py + 0.11, -0.08, FLANGE),
    box(0.24, 0.055, 0.055, -0.12, py - 0.11, -0.08, FLANGE),
    box(0.48, 0.36, 0.20, px, py, pz, PED_BODY),
    box(0.48, 0.028, 0.15, px, py + 0.17, pz - 0.165, STEEL_DARK),
    box(0.026, 0.34, 0.13, px - 0.23, py, pz - 0.155, STEEL_DARK),
    box(0.026, 0.34, 0.13, px + 0.23, py, pz - 0.155, STEEL_DARK),
    box(0.48, 0.024, 0.08, px, py - 0.17, pz - 0.13, STEEL_DARK),
  );

  // 5. Sculpted yellow APS Pedestrian Push-Button Housing at hand height (sidewalk side, -X).
  // The readable MUTCD R10-3e crossing sign plaque mounts flush onto the upper face (y = 1.24..1.54).
  const ring = tinted(new THREE.CylinderGeometry(0.068, 0.072, 0.03, 12).rotateZ(Math.PI / 2).translate(-0.208, 1.09, 0), PUSH_YELLOW);
  const btn = tinted(new THREE.CylinderGeometry(0.044, 0.044, 0.036, 12).rotateZ(Math.PI / 2).translate(-0.214, 1.09, 0), PUSH_DARK);
  const led = tinted(new THREE.CylinderGeometry(0.009, 0.009, 0.015, 6).rotateZ(Math.PI / 2).translate(-0.21, 1.175, 0), PILOT_RED);
  parts.push(
    box(0.055, 0.62, 0.19, -0.172, 1.27, 0, PUSH_YELLOW),
    box(0.025, 0.06, 0.14, -0.192, 0.96, 0, PUSH_YELLOW),
    ring, btn,
    box(0.012, 0.018, 0.055, -0.234, 1.09, 0, BOLT),
    led,
  );

  // 6. Tapered 8-sided tubular steel mast arm (unit length x = 0.02 .. 1.0, scaled in X by p.reach).
  // Centered at y = 6.335 (matches SignalHeads clamps & Batch 1B mast-arm lightbox clamp collars).
  const tube = tinted(
    new THREE.CylinderGeometry(0.066, 0.096, 0.98, 8).rotateZ(-Math.PI / 2).translate(0.51, 6.335, 0),
    STEEL,
  );
  const tip = tinted(
    new THREE.CylinderGeometry(0.068, 0.068, 0.025, 8).rotateZ(-Math.PI / 2).translate(1.0, 6.335, 0),
    FLANGE,
  );

  cached = { pole: mergeGeometries(parts)!, arm: mergeGeometries([tube, tip])! };
  return cached;
}
