// A long barrel must not start a shot on the other side of cover. Both aim preview and server
// clip the muzzle to the same obstruction before tracing the shot itself.
export interface Muzzle { x: number; y: number; z: number }
export type MuzzleBlocker = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => number | null;

export function clearMuzzle(x: number, y: number, muzzle: Muzzle, first: MuzzleBlocker): Muzzle {
  const dx = muzzle.x - x, dy = muzzle.y - y;
  const t = first(x, y, muzzle.z, dx, dy, 0);
  if (t === null) return muzzle;
  // Stay just in front of the surface, so the shot meets it instead of starting behind it.
  const safe = Math.max(0, t - 0.01 / Math.max(0.01, Math.hypot(dx, dy)));
  return { x: x + dx * safe, y: y + dy * safe, z: muzzle.z };
}
