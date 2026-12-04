// The balls and the cue in 3D (hud/poolScene.ts renders them over poolTable3d.ts): polished
// numbered balls, solids and stripes, that roll as they move (turned by how far they went, about the
// line across their way) and drop out of sight down a pocket; the cue, tapered from tip to butt, its
// butt raised off the rail the way a cue's held.
import * as THREE from 'three';
import { POCKETS, R } from '../../shared/games/pool';
import { colourOf } from './poolHud';
import { HOLES } from './poolTable3d';

/** A ball's face: its colour (a band round the middle for a stripe), the number twice in a white spot. */
function ballTexture(n: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d')!, ivory = '#f3eedf';
  g.fillStyle = n > 8 || n === 0 ? ivory : colourOf(n); g.fillRect(0, 0, 512, 256);
  if (n > 8) { g.fillStyle = colourOf(n); g.fillRect(0, 256 * 0.27, 512, 256 * 0.46); }
  // The number at the front and back (u = 1/4, 3/4 on the sphere); the cue ball's two red spots there.
  for (const u of [128, 384]) {
    if (n === 0) { g.fillStyle = '#b3201c'; g.beginPath(); g.arc(u, 128, 7, 0, Math.PI * 2); g.fill(); continue; }
    g.fillStyle = ivory; g.beginPath(); g.arc(u, 128, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#141414'; g.font = `700 ${n > 9 ? 36 : 42}px system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(u, 130); g.scale(0.78, 1); g.fillText(String(n), 0, 0); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

interface Rolled { mesh: THREE.Mesh; x: number; y: number; sink: { at: number; px: number; py: number; x: number; y: number } | null }
const SINK_S = 0.32;
/** A ball's spin to start (or after a re-rack): number turned up toward the lamp, at a slant. */
function settle(m: THREE.Mesh, n: number): void {
  const yaw = Math.sin(n * 12.9898) * 0.7, tilt = 0.15 + Math.abs(Math.sin(n * 78.233)) * 0.45;
  m.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2 + tilt, yaw, 0, 'YXZ'));
}

export class PoolBalls {
  private balls = new Map<number, Rolled>();
  private geo = new THREE.SphereGeometry(R, 40, 28);
  private axis = new THREE.Vector3();
  private turn = new THREE.Quaternion();

  constructor(private scene: THREE.Scene) {}

  private ball(n: number): Rolled {
    let b = this.balls.get(n);
    if (b) return b;
    const mat = new THREE.MeshPhysicalMaterial({ map: ballTexture(n), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.9 });
    const mesh = new THREE.Mesh(this.geo, mat);
    mesh.castShadow = true;
    settle(mesh, n);
    this.scene.add(mesh);
    b = { mesh, x: NaN, y: NaN, sink: null };
    this.balls.set(n, b);
    return b;
  }

  /** The balls where they are now: each rolled on from where it was, the ones gone dropping away. */
  place(now: [number, number, number][]): void {
    const t = performance.now() / 1000, here = new Set<number>();
    for (const [n, x, y] of now) {
      here.add(n);
      const b = this.ball(n), dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
      // Back on the table after a rack, or jumped (placed by hand a long way): turned to show its number.
      if (b.sink || Number.isNaN(d) || d > 0.4) settle(b.mesh, n);
      else if (d > 1e-6) {
        // Rolling on the cloth: about the line across its way, by the distance over the radius.
        this.axis.set(dy, 0, -dx).normalize();
        this.turn.setFromAxisAngle(this.axis, d / R);
        b.mesh.quaternion.premultiply(this.turn);
      }
      b.x = x; b.y = y; b.sink = null;
      b.mesh.visible = true; b.mesh.scale.setScalar(1);
      b.mesh.position.set(x, R, y);
    }
    for (const [n, b] of this.balls) {
      if (here.has(n) || !b.mesh.visible) continue;
      // Gone: down the pocket it was at (else just gone).
      if (!b.sink) {
        const k = POCKETS.findIndex((q) => Math.hypot(q.x - b.x, q.y - b.y) < q.r + 0.04), p = HOLES[k];
        if (!p) { b.mesh.visible = false; continue; }
        b.sink = { at: t, px: p.x, py: p.y, x: b.x, y: b.y };
      }
      const s = b.sink, u = Math.min(1, (t - s.at) / SINK_S), e = u * u;
      b.mesh.position.set(s.x + (s.px - s.x) * Math.min(1, u * 1.6), R - e * 0.09, s.y + (s.py - s.y) * Math.min(1, u * 1.6));
      if (u >= 1) b.mesh.visible = false;
    }
  }
}

/** The cue: tip, ferrule, maple shaft, brass joint, forearm, wrap, butt; its tip at the origin and the
 *  rest along +z. */
export function buildCue(): THREE.Group {
  const g = new THREE.Group();
  let z = 0;
  const part = (len: number, rTip: number, rButt: number, mat: THREE.Material) => {
    const geo = new THREE.CylinderGeometry(rButt, rTip, len, 28, 1);
    geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.z = z + len / 2; m.castShadow = true;
    g.add(m); z += len;
  };
  part(0.008, 0.0062, 0.0064, new THREE.MeshStandardMaterial({ color: '#2f63b0', roughness: 0.85 }));
  part(0.022, 0.0064, 0.0066, new THREE.MeshPhysicalMaterial({ color: '#f2efe6', roughness: 0.3, clearcoat: 0.6 }));
  part(0.72, 0.0066, 0.0108, new THREE.MeshPhysicalMaterial({ color: '#e3c99a', roughness: 0.35, clearcoat: 0.5 }));
  part(0.014, 0.0112, 0.0112, new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 1, roughness: 0.25 }));
  part(0.32, 0.0112, 0.0128, new THREE.MeshPhysicalMaterial({ color: '#3b160a', roughness: 0.3, clearcoat: 0.9 }));
  part(0.26, 0.0131, 0.0136, new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.9 }));
  part(0.12, 0.0136, 0.0142, new THREE.MeshPhysicalMaterial({ color: '#2a0d06', roughness: 0.3, clearcoat: 0.9 }));
  part(0.012, 0.0142, 0.0138, new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.7 }));
  return g;
}

/** The cue's lift toward the butt (radians). */
export const CUE_LIFT = 0.07;
