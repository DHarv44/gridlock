// Light cover (docs/PLAN.md O, C4): aiming at eye level into a wall or a car right in front of you,
// you hug it (the camera comes down a little); where there's an edge a step to one side, you lean
// out past it, and your shots go from there. Pure, so the server's shot and the client's camera
// agree on it.

/** Is the way from (x0, y0) to (x1, y1) blocked (a wall, a car)? */
export type Blocked = (x0: number, y0: number, x1: number, y1: number) => boolean;

/** `hug`: up against something; `side`: leaning out this far (m) to your right (+) or left (-). */
export interface Lean { hug: boolean | number; side: number }

/** Something this near (m) ahead along the aim is hugged. */
export const HUG_REACH = 0.9;
/** How far out you lean to look for a way past (m), nearer first; and how far past it must be
 *  clear to count as a way out (m). */
const STEPS = [0.45, 0.75];
const CLEAR = 3;

export const NO_LEAN: Lean = { hug: false, side: 0 };

/** The lean at (x, y) aiming along `aim` (rad). `prefer`: the side (±1) to try first (the one you
 *  leaned to last, so it doesn't flip). */
export function coverLean(x: number, y: number, aim: number, blocked: Blocked, prefer = 1): Lean {
  const ax = Math.cos(aim), ay = Math.sin(aim);
  if (!blocked(x, y, x + ax * HUG_REACH, y + ay * HUG_REACH)) return NO_LEAN;
  // Your right is a quarter turn clockwise from the way you face (y runs south).
  const rx = -ay, ry = ax;
  for (const s of STEPS) {
    for (const side of [prefer, -prefer]) {
      const ox = x + rx * s * side, oy = y + ry * s * side;
      if (blocked(x, y, ox, oy)) continue;
      if (!blocked(ox, oy, ox + ax * CLEAR, oy + ay * CLEAR)) return { hug: true, side: s * side };
    }
  }
  return { hug: true, side: 0 };
}
