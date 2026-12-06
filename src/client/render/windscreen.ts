// Rain on the windshield of the car you're sat in, and its wipers. Drops land on the glass as it
// rains (more at speed), dry off slowly after, and the two blades sweep them away: parked when it's
// dry, every few seconds in a drizzle, steadily in rain, flat out in a downpour. Seen only from the
// seat in first person (the cabin's parts, render/cabinView.ts); the glass is found from the car's
// own: its forward-facing panes ahead of your eyes.
import * as THREE from 'three';

/** The drops picture (px) over the whole windshield: about 1.5 mm a pixel across a car's. */
const CW = 1024, CH = 512;
/** Drops a second at full rain, standing still; driving into it doubles them by 20 m/s. */
const DROPS = 700;
/** A wiper's swing (rad from parked, lying across to the passenger's side) and its rubber's reach
 *  from the pivot (fraction of the blade). */
const SWING = 1.75, RUBBER = 0.18;

/** A blade on its arm: `parked` is the arm's turn lying across the glass, `angle` its swing up from there. */
interface Wiper { arm: THREE.Group; pivot: THREE.Vector3; len: number; angle: number; parked: THREE.Quaternion }

export interface Windscreen {
  drops: THREE.Mesh;
  wipers: Wiper[];
  /** Model space to the drops picture: z across, y up. */
  z0: number; zw: number; y0: number; yh: number;
  /** The glass's up (in its plane) and its across. */
  up: THREE.Vector3;
  across: THREE.Vector3;
  /** Where the wipe cycle is (s) and the pause before the next sweep. */
  t: number;
  wait: number;
}

const canvas = document.createElement('canvas');
canvas.width = CW; canvas.height = CH;
const ctx = canvas.getContext('2d')!;
const texture = new THREE.CanvasTexture(canvas);
texture.colorSpace = THREE.SRGBColorSpace;
const dropsMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const bladeMat = new THREE.MeshLambertMaterial({ color: '#141516' });
let current: Windscreen | null = null;

/** A drop (2 to 5 mm), lit from behind: mostly clear, a glint, and a dark rim, as rain on glass
 *  looks from inside. */
const sprites = [1.2, 1.7, 2.4].map((r) => {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(r * 2);
  const x = c.getContext('2d')!, g = x.createRadialGradient(r * 0.75, r * 0.75, 0, r, r, r);
  g.addColorStop(0, 'rgba(230,236,242,0.32)');
  g.addColorStop(0.55, 'rgba(140,150,160,0.12)');
  g.addColorStop(1, 'rgba(20,26,32,0.38)');
  x.fillStyle = g;
  x.beginPath(); x.arc(r, r, r, 0, Math.PI * 2); x.fill();
  return c;
});

/** The windshield from the car's glass (model space): its forward-facing panes ahead of `eyeX`. */
export function makeWindscreen(root: THREE.Object3D, glass: THREE.BufferGeometry, eyeX: number): Windscreen | null {
  const g = glass.index ? glass.toNonIndexed() : glass, p = g.getAttribute('position');
  const pts: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  // (Only the glass itself: its sun strip, render/glassTint.ts, comes after it.)
  const count = Math.min(p.count, glass.userData.panes ?? p.count);
  for (let i = 0; i + 2 < count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    // The outside face (facing forward), a hair out from the glass, so the drops sit on it.
    if (n.x < 0.4 || (a.x + b.x + c.x) / 3 < eyeX + 0.1) continue;
    for (const v of [a, b, c]) pts.push(v.x + n.x * 0.003, v.y + n.y * 0.003, v.z + n.z * 0.003);
  }
  if (pts.length < 9) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.computeBoundingBox();
  const bb = geo.boundingBox!, z0 = bb.min.z, zw = bb.max.z - z0 || 1, y0 = bb.min.y, yh = bb.max.y - y0 || 1;
  const uv = new Float32Array((pts.length / 3) * 2);
  for (let i = 0; i < pts.length / 3; i++) uv.set([(pts[i * 3 + 2] - z0) / zw, (pts[i * 3 + 1] - y0) / yh], i * 2);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const drops = new THREE.Mesh(geo, dropsMat);
  drops.renderOrder = 4;
  root.add(drops);
  // Its plane: from the lowest point up to the highest, and straight across.
  let lo = 0, hi = 0;
  for (let i = 1; i < pts.length / 3; i++) {
    if (pts[i * 3 + 1] < pts[lo * 3 + 1]) lo = i;
    if (pts[i * 3 + 1] > pts[hi * 3 + 1]) hi = i;
  }
  const bottom = new THREE.Vector3().fromArray(pts, lo * 3), top = new THREE.Vector3().fromArray(pts, hi * 3);
  const up = new THREE.Vector3(top.x - bottom.x, top.y - bottom.y, 0).normalize(), across = new THREE.Vector3(0, 0, 1);
  const inward = new THREE.Vector3().crossVectors(across, up);
  const len = Math.min(zw * 0.45, Math.hypot(top.x - bottom.x, top.y - bottom.y) * 0.85);
  const basis = new THREE.Matrix4().makeBasis(across, up, inward);
  const wipers = [0.22, 0.62].map((f) => {
    const pivot = bottom.clone().addScaledVector(up, 0.03).addScaledVector(inward, -0.016);
    pivot.z = z0 + zw * f;
    const arm = new THREE.Group();
    arm.position.copy(pivot);
    arm.quaternion.setFromRotationMatrix(basis);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(len * (1 - RUBBER), 0.02, 0.012), bladeMat);
    blade.position.x = len * (1 + RUBBER) / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8).rotateX(Math.PI / 2), bladeMat);
    arm.add(blade, hub);
    root.add(arm);
    return { arm, pivot, len, angle: 0, parked: arm.quaternion.clone() };
  });
  return { drops, wipers, z0, zw, y0, yh, up, across, t: 0, wait: Infinity };
}

/** Its parts, for the cabin to show and hide with the rest. */
export const windscreenParts = (w: Windscreen): THREE.Object3D[] => [w.drops, ...w.wipers.map((x) => x.arm)];

/** Each frame in the seat: `rain` 0..1, `speed` m/s. */
export function stepWindscreen(w: Windscreen, rain: number, speed: number, dt: number): void {
  if (current !== w) { ctx.clearRect(0, 0, CW, CH); current = w; }
  // Drying off: drops fade slowly whatever the weather.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 0.06)})`;
  ctx.fillRect(0, 0, CW, CH);
  ctx.globalCompositeOperation = 'source-over';
  const n = rain * DROPS * dt * (1 + Math.min(20, speed) / 20);
  for (let i = Math.floor(n + Math.random()); i > 0; i--) {
    const s = sprites[Math.floor(Math.random() * sprites.length)];
    ctx.drawImage(s, Math.random() * CW, Math.random() * CH);
  }
  // The wipers: a sweep up and back in `period`; off when it's dry (finishing a sweep first).
  const period = rain > 0.7 ? 0.9 : 1.4, pause = rain > 0.35 ? 0 : rain > 0.06 ? 2.6 : Infinity;
  // Parked, the pause is never longer than the setting's (it starts to rain, the wait shortens).
  if (w.t === 0) {
    w.wait = Math.min(w.wait, pause) - dt;
    if (w.wait <= 0) w.t = dt;
  } else w.t += dt;
  if (w.t >= period) { w.t = 0; w.wait = pause; }
  const angle = SWING * (1 - Math.cos((w.t / period) * Math.PI * 2)) / 2;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  for (const x of w.wipers) {
    if (angle !== x.angle) wipe(w, x, x.angle, angle);
    x.angle = angle;
    x.arm.quaternion.copy(x.parked).multiply(SWUNG.setFromAxisAngle(Z, angle));
  }
  ctx.globalCompositeOperation = 'source-over';
  texture.needsUpdate = true;
}

const Z = new THREE.Vector3(0, 0, 1), SWUNG = new THREE.Quaternion();

/** Clears the rubber's path between two angles off the drops picture. */
function wipe(w: Windscreen, x: Wiper, from: number, to: number): void {
  const at = (ang: number, r: number): [number, number] => {
    const d = w.across.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w.up, Math.sin(ang));
    const p = x.pivot.clone().addScaledVector(d, r);
    return [((p.z - w.z0) / w.zw) * CW, (1 - (p.y - w.y0) / w.yh) * CH];
  };
  const r0 = x.len * RUBBER, r1 = x.len;
  const q = [at(from, r0), at(from, r1), at(to, r1), at(to, r0)];
  ctx.beginPath();
  ctx.moveTo(...q[0]);
  for (const pt of q.slice(1)) ctx.lineTo(...pt);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.stroke();
}
