// A thrown thing's flight (grenades, molotovs, dynamite: weapons whose projectile `arc` is set): the
// launch that lands it a chosen distance away, and one step of its flight, bouncing off walls and the
// ground and rolling to a stop. Shared so the aim preview (client render/throwPreview.ts) draws the
// very path the server flies (server systems/projectiles.ts).

export const GRAVITY = 9.8;
/** Thrown from the hand: this high over the ground (m), this far to the thrower's right. */
export const HAND_Z = 1.4, HAND_SIDE = 0.3;
/** The shortest throw (m): a lob at your feet is a drop. */
export const MIN_THROW = 4;
/** Launch angle: a short throw lobbed high (45°), a long one flatter (38°). */
const STEEP = (45 * Math.PI) / 180, FLAT = (38 * Math.PI) / 180;
/** Off a wall it keeps this much of its speed into the wall, and this much along it. */
const WALL_BOUNCE = 0.25, WALL_SLIDE = 0.7;
/** Coming down faster than LAND (m/s) it bounces: up again at BOUNCE of the speed it came down at,
 *  keeping KEEP of its speed along the ground; then it rolls, slowing at ROLL (m/s²). */
const LAND = 1.5, BOUNCE = 0.2, KEEP = 0.25, ROLL = 6;

export interface LobBody { x: number; y: number; z: number; vx: number; vy: number; vz: number }

/** What the flight needs of the world (shared/world/collision.ts StaticWorld): the first wall along a
 *  segment at height z, and the ground's height. */
export interface LobWorld {
  /** Absolute-height point sweep; supplies surface normals for roofs, ceilings and vehicle bounces. */
  sweep?(r: import('./combatTrace').ShotLine): import('./flightTrace').FlightHit | null;
  raycast(x0: number, y0: number, x1: number, y1: number, z?: number): { t: number; nx: number; ny: number } | null;
  groundAt(x: number, y: number): number;
}

/** The distance a throw goes for: the one asked (0: none asked, 80% of the range), within reach. */
export function throwDistance(asked: number, range: number): number {
  return Math.max(MIN_THROW, Math.min(range, asked > 0 ? asked : range * 0.8));
}

/** The velocity that lands a throw from the hand `dist` m away along `angle` on level ground. */
export function launchLob(angle: number, dist: number, range: number, height = HAND_Z): { vx: number; vy: number; vz: number } {
  const d = throwDistance(dist, range);
  const k = range > MIN_THROW ? (d - MIN_THROW) / (range - MIN_THROW) : 1;
  const th = STEEP + (FLAT - STEEP) * k;
  const c = Math.cos(th), t = Math.tan(th);
  // z(x) = HAND_Z + x·tanθ − g·x² / (2v²cos²θ) = 0 at x = d.
  const v = Math.sqrt((GRAVITY * d * d) / (2 * c * c * (d * t + Math.max(0, height))));
  const h = v * c;
  return { vx: Math.cos(angle) * h, vy: Math.sin(angle) * h, vz: v * Math.sin(th) };
}

/** Where the hand is, thrown along `angle` from (x, y): HAND_SIDE to the right (y is south on the
 *  map, so a quarter turn clockwise). */
export function handAt(x: number, y: number, angle: number): { x: number; y: number } {
  return { x: x + Math.cos(angle + Math.PI / 2) * HAND_SIDE, y: y + Math.sin(angle + Math.PI / 2) * HAND_SIDE };
}

/** One step of flight. `z` is over the ground under it: carried over the rise or fall of the land, so a
 *  throw down a slope carries on and one up it lands short. Says what it struck this step, if
 *  anything: a wall, or the ground coming down (a molotov breaks on either). */
export function stepLob(b: LobBody, dt: number, world: LobWorld): 'wall' | 'ground' | null {
  if (!Number.isFinite(dt) || dt <= 0) return null;
  if (world.sweep) return sweptLob(b, dt, world);
  b.vz -= GRAVITY * dt;
  const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
  let nz = b.z + b.vz * dt + world.groundAt(b.x, b.y) - world.groundAt(nx, ny);
  let struck: 'wall' | 'ground' | null = null;
  const wall = world.raycast(b.x, b.y, nx, ny, Math.max(0.3, nz));
  if (wall) {
    const hx = b.x + (nx - b.x) * wall.t, hy = b.y + (ny - b.y) * wall.t;
    const into = b.vx * wall.nx + b.vy * wall.ny;
    if (into < 0) {
      // Back off the wall at WALL_BOUNCE, sliding along it at WALL_SLIDE.
      const tx = b.vx - into * wall.nx, ty = b.vy - into * wall.ny;
      b.vx = tx * WALL_SLIDE - into * WALL_BOUNCE * wall.nx;
      b.vy = ty * WALL_SLIDE - into * WALL_BOUNCE * wall.ny;
    }
    b.x = hx + wall.nx * 0.2; b.y = hy + wall.ny * 0.2;
    struck = 'wall';
  } else {
    b.x = nx; b.y = ny;
  }
  if (nz <= 0) {
    nz = 0;
    if (b.vz < -LAND) {
      struck ??= 'ground';
      b.vz = -b.vz * BOUNCE;
      b.vx *= KEEP; b.vy *= KEEP;
      if (b.vz < 1) b.vz = 0;
    } else b.vz = 0;
  }
  b.z = nz;
  if (nz === 0 && b.vz === 0) {
    const s = Math.hypot(b.vx, b.vy);
    const k = s > 0 ? Math.max(0, s - ROLL * dt) / s : 0;
    b.vx *= k; b.vy *= k;
  }
  return struck;
}

/** The same semi-implicit gravity and damping as the original lob, with swept 3-D contacts. */
function sweptLob(b: LobBody, dt: number, world: LobWorld): 'wall' | 'ground' | null {
  b.vz -= GRAVITY * dt;
  const r = { x: b.x, y: b.y, z: b.z + world.groundAt(b.x, b.y), dx: b.vx * dt, dy: b.vy * dt, dz: b.vz * dt };
  const hit = world.sweep!(r), t = hit?.t ?? 1;
  b.x += r.dx * t; b.y += r.dy * t;
  let z = r.z + r.dz * t;
  if (hit) {
    // A tiny outward offset prevents the next segment starting inside a closed volume.
    b.x += hit.nx * 0.002; b.y += hit.ny * 0.002; z += hit.nz * 0.002;
    if (hit.nz > 0.5) {
      if (b.vz < -LAND) { b.vz = -b.vz * BOUNCE; b.vx *= KEEP; b.vy *= KEEP; if (b.vz < 1) b.vz = 0; }
      else b.vz = 0;
      if (!b.vz) { const speed = Math.hypot(b.vx, b.vy), k = speed ? Math.max(0, speed - ROLL * dt) / speed : 0; b.vx *= k; b.vy *= k; }
    } else {
      const into = b.vx * hit.nx + b.vy * hit.ny + b.vz * hit.nz;
      if (into < 0) {
        b.vx = (b.vx - into * hit.nx) * WALL_SLIDE - into * WALL_BOUNCE * hit.nx;
        b.vy = (b.vy - into * hit.ny) * WALL_SLIDE - into * WALL_BOUNCE * hit.ny;
        b.vz = (b.vz - into * hit.nz) * WALL_SLIDE - into * WALL_BOUNCE * hit.nz;
      }
    }
  }
  b.z = Math.max(0, z - world.groundAt(b.x, b.y));
  if (hit?.nz === 1 && b.z < 0.003) b.z = 0;
  return hit ? hit.nz > 0.5 ? 'ground' : 'wall' : null;
}
