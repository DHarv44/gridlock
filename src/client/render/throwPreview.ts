// Aiming a throw (game/throwAim.ts): the path it will take as a dotted arc, bounces and all (the same
// flight the server flies: shared/sim/lob.ts), and a ring on the ground where it'll go off, as wide
// as the blast and red when you're inside it. A fused one's ring has the fuse running down inside it.
import * as THREE from 'three';
import { handAt, HAND_Z, type LobBody, type LobWorld, launchLob, stepLob } from '../../shared/sim/lob';
import { groundAt } from '../../shared/world/terrain';

const DOTS = 90, STEP = 1 / 30, EVERY = 2, SEG = 64, LIFT = 0.06;
const SAFE = new THREE.Color('#f4f1e8'), DANGER = new THREE.Color('#ff3b30'), FUSE = new THREE.Color('#ffb02e');

/** A round dot with a dark rim, tinted by the material's color (white path, red when you're inside). */
let dotTex: THREE.Texture | null = null;
function dotTexture(): THREE.Texture {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.beginPath(); ctx.arc(16, 16, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
  return (dotTex = new THREE.CanvasTexture(c));
}

export interface ThrowShot {
  x: number; y: number; angle: number; dist: number; range: number;
  /** Blast radius (m). */
  radius: number;
  /** How big the path's dots are (m): bigger seen from high up. */
  dot: number;
  /** Breaks on the first thing it strikes (a molotov). */
  breaks: boolean;
  /** Seconds left on its fuse, and its whole fuse (0: none). */
  left: number; fuse: number;
}

export class ThrowPreview {
  private dots: THREE.Points;
  private ring: THREE.LineLoop;
  private fuse: THREE.Line;
  private body: LobBody = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };

  constructor(scene: THREE.Scene) {
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3));
    this.dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: SAFE, map: dotTexture(), size: 0.12, sizeAttenuation: true, depthTest: false, transparent: true, alphaTest: 0.3 }));
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 3), 3));
    this.ring = new THREE.LineLoop(ringGeo, new THREE.LineBasicMaterial({ color: SAFE, depthTest: false, transparent: true, opacity: 0.9 }));
    const fuseGeo = new THREE.BufferGeometry();
    fuseGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
    this.fuse = new THREE.Line(fuseGeo, new THREE.LineBasicMaterial({ color: FUSE, depthTest: false, transparent: true }));
    for (const o of [this.dots, this.ring, this.fuse]) { o.renderOrder = 10; o.frustumCulled = false; o.visible = false; scene.add(o); }
  }

  hide(): void { this.dots.visible = this.ring.visible = this.fuse.visible = false; }

  /** Flies the throw `s` and draws it; `you` where you stand (inside the ring, it goes red). */
  show(s: ThrowShot, world: LobWorld, you: { x: number; y: number }): void {
    const b = this.body, hand = handAt(s.x, s.y, s.angle);
    const from = world.raycast(s.x, s.y, hand.x, hand.y, HAND_Z) ? s : hand;
    Object.assign(b, { x: from.x, y: from.y, z: HAND_Z }, launchLob(s.angle, s.dist, s.range));
    const pos = this.dots.geometry.getAttribute('position') as THREE.BufferAttribute;
    let n = 0, t = 0;
    const end = s.fuse ? s.left : 8;
    for (let k = 0; t < end && n < DOTS; k++) {
      const struck = stepLob(b, STEP, world);
      t += STEP;
      if (k % EVERY === 0) pos.setXYZ(n++, b.x, groundAt(b.x, b.y) + b.z + LIFT, b.y);
      if (struck && s.breaks) break;
      if (!s.fuse && b.z === 0 && b.vx === 0 && b.vy === 0) break;
    }
    pos.needsUpdate = true;
    this.dots.geometry.setDrawRange(0, n);
    const inside = Math.hypot(you.x - b.x, you.y - b.y) < s.radius;
    const color = inside ? DANGER : SAFE;
    const dm = this.dots.material as THREE.PointsMaterial;
    dm.color.copy(color);
    dm.size = s.dot;
    (this.ring.material as THREE.LineBasicMaterial).color.copy(color);
    this.circle(this.ring, b.x, b.y, s.radius, 1, false);
    this.dots.visible = this.ring.visible = true;
    this.fuse.visible = s.fuse > 0;
    if (s.fuse > 0) this.circle(this.fuse, b.x, b.y, s.radius * 0.85, Math.max(0, s.left / s.fuse), true);
  }

  /** A ring (or the share `part` of one, from the top, clockwise) of radius r round (x, y), on the ground. */
  private circle(o: THREE.Line, x: number, y: number, r: number, part: number, open: boolean): void {
    const pos = o.geometry.getAttribute('position') as THREE.BufferAttribute;
    const n = open ? Math.max(2, Math.round(SEG * part) + 1) : SEG;
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (k / (open ? SEG : n)) * Math.PI * 2;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      pos.setXYZ(k, px, groundAt(px, py) + LIFT, py);
    }
    pos.needsUpdate = true;
    o.geometry.setDrawRange(0, n);
  }
}
