// Point-projectile sweeps against full solid volumes, including doors, roof tops and undersides.
// Shared by the server and throw preview. Heights on the input line are absolute world heights.
import type { StaticWorld } from '../world/collision';
import { hitBox, hitCylinder, wallHit } from './aimRay';
import type { ShotLine, ShotTarget } from './combatTrace';
import type { LobWorld } from './lob';
export interface FlightHit { t: number; nx: number; ny: number; nz: number }
const EPS = 1e-7;

/** Normal of the first face, not the target's center: glancing impacts slide rather than reverse. */
function boxHit(r: ShotLine, b: { x: number; y: number; angle: number; hl: number; hw: number }, bottom: number, top: number): FlightHit | null {
  const t = hitBox(r.x, r.y, r.z, r.dx, r.dy, r.dz, b, bottom, top);
  if (t === null) return null;
  const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = r.x + r.dx * t - b.x, dy = r.y + r.dy * t - b.y;
  const x = dx * c + dy * s, y = -dx * s + dy * c, z = r.z + r.dz * t;
  const faces = [
    { d: Math.abs(x + b.hl), nx: -c, ny: -s, nz: 0 }, { d: Math.abs(x - b.hl), nx: c, ny: s, nz: 0 },
    { d: Math.abs(y + b.hw), nx: s, ny: -c, nz: 0 }, { d: Math.abs(y - b.hw), nx: -s, ny: c, nz: 0 },
    { d: Math.abs(z - bottom), nx: 0, ny: 0, nz: -1 }, { d: Math.abs(z - top), nx: 0, ny: 0, nz: 1 },
  ];
  faces.sort((a, b) => a.d - b.d);
  return { t, nx: faces[0].nx, ny: faces[0].ny, nz: faces[0].nz };
}

export function flightSolid(s: StaticWorld, r: ShotLine, vehicles: Iterable<ShotTarget> = []): FlightHit | null {
  if (!Object.values(r).every(Number.isFinite)) return { t: 0, nx: 0, ny: 0, nz: 1 };
  let best: FlightHit | null = null;
  const offer = (h: FlightHit | null) => {
    if (h && h.t >= 0 && h.t <= 1 && (!best || h.t < best.t - EPS)) best = h;
  };
  const length = Math.hypot(r.dx, r.dy), n = Math.max(1, Math.ceil(length / 24));
  for (let k = 0; k < n; k++) {
    const ax = r.x + r.dx * k / n, ay = r.y + r.dy * k / n, bx = r.x + r.dx * (k + 1) / n, by = r.y + r.dy * (k + 1) / n;
    s.near(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), b => {
      const o = b.o ? { x: b.o.cx, y: b.o.cy, angle: Math.atan2(b.o.uy, b.o.ux), hl: b.o.hl, hw: b.o.hw }
        : { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, angle: 0, hl: (b.x1 - b.x0) / 2, hw: (b.y1 - b.y0) / 2 };
      const g = s.groundAt(o.x, o.y);
      offer(boxHit(r, o, g + (b.z0 ?? 0), g + b.h));
    }, b => {
      const g = s.groundAt(b.x, b.y), t = hitCylinder(r.x, r.y, r.z, r.dx, r.dy, r.dz, b.x, b.y, b.r, g, g + b.h);
      if (t === null) return;
      const z = r.z + r.dz * t;
      if (Math.abs(z - g - b.h) < EPS) offer({ t, nx: 0, ny: 0, nz: 1 });
      else { const dx = r.x + r.dx * t - b.x, dy = r.y + r.dy * t - b.y, d = Math.hypot(dx, dy) || 1; offer({ t, nx: dx / d, ny: dy / d, nz: 0 }); }
    }, true);
  }
  for (const v of vehicles) if (v.kind === 'vehicle') offer(boxHit(r, v.box, v.bottom, v.top));
  // Surface planes: do not turn a building's hollow interior into a solid block.
  const pieces = Math.max(1, Math.ceil(length / 0.25));
  for (let k = 0; k < pieces; k++) {
    const a = k / pieces, b = (k + 1) / pieces, x = r.x + r.dx * b, y = r.y + r.dy * b;
    const za = r.z + r.dz * a, zb = r.z + r.dz * b, g = s.groundAt(x, y);
    if (r.dz < 0) {
      for (const z of [g, g + s.floorAt(x, y)]) {
        if (za >= z - EPS && zb <= z) offer({ t: Math.max(a, (z - r.z) / r.dz), nx: 0, ny: 0, nz: 1 });
      }
    } else if (r.dz > 0) {
      const z = za + s.headroomAt(x, y, za - g, 0);
      if (zb >= z) offer({ t: Math.max(a, (z - r.z) / r.dz), nx: 0, ny: 0, nz: -1 });
    }
  }
  // Terrain worlds retain their existing terrain sampler. Bayhaven solids above are exact prisms.
  if (s.terrain) {
    const t = wallHit(s, r.x, r.y, r.z, r.dx, r.dy, r.dz);
    if (t !== null) offer({ t, nx: 0, ny: 0, nz: 1 });
  }
  return best;
}

export function flightWorld(s: StaticWorld, vehicles: (r: ShotLine) => Iterable<ShotTarget> = () => []): LobWorld {
  return { groundAt: (x, y) => s.groundAt(x, y), raycast: (x, y, bx, by, z) => s.raycast(x, y, bx, by, z),
    sweep: r => flightSolid(s, r, vehicles(r)) };
}
