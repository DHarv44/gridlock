// Which gamepad is the player's, and which of its inputs to believe (game/gamepad.ts, the arcade
// cabinets). A PC can show several "gamepads": the real pad, and flight sticks, throttles, wheels,
// pedals and virtual pads, some of them mapped 'standard' too, some reporting a stick held over or a
// trigger fully in from the moment they appear, and reporting all the time. So:
//  - only 'standard' pads are read;
//  - a pad's sticks and triggers count once they've moved from where they were when it was first
//    seen, and a button held then counts once it's let go;
//  - the pad in use is the one last really touched (a button pressed, a counted stick or trigger
//    pushed well over), not the one whose report came in last.
// Unplugged and plugged back in, a pad's guarded again.

/** How far (of 1) an axis or trigger must move from where it was first seen before it counts. */
const MOVED = 0.3;
/** How far over a counted stick or trigger must be to count as touching the pad. */
const TOUCH = 0.5;

/** Axes 0-3 (the sticks) and the triggers (buttons 6 and 7's values), in that order. */
const values = (gp: Gamepad) => [gp.axes[0] ?? 0, gp.axes[1] ?? 0, gp.axes[2] ?? 0, gp.axes[3] ?? 0, gp.buttons[6]?.value ?? 0, gp.buttons[7]?.value ?? 0];

interface Seen { rest: number[]; live: boolean[]; held: Set<number>; touched: number }
const seen = new Map<string, Seen>();
const keyOf = (gp: Gamepad) => `${gp.index}:${gp.id}`;

/** What to read from the pad in use: sticks and triggers 0 until they've moved, buttons held since
 *  it was first seen up until they're let go. */
export interface PadRead { id: string; axes: number[]; buttons: boolean[]; lt: number; rt: number }

function read(gp: Gamepad, now: number): { r: PadRead; touched: number } {
  const v = values(gp), key = keyOf(gp);
  let s = seen.get(key);
  if (!s) {
    s = { rest: v, live: v.map(() => false), held: new Set(gp.buttons.flatMap((b, i) => (b.pressed ? [i] : []))), touched: -1 };
    seen.set(key, s);
  }
  for (let i = 0; i < v.length; i++) if (!s.live[i] && Math.abs(v[i] - s.rest[i]) > MOVED) s.live[i] = true;
  for (const b of s.held) if (!gp.buttons[b]?.pressed) s.held.delete(b);
  const at = (i: number) => (s.live[i] ? v[i] : 0);
  // A trigger's button counts with its value: a trigger that hasn't moved isn't pressed either.
  const buttons = gp.buttons.map((b, i) => b.pressed && !s.held.has(i) && !(i === 6 && !s.live[4]) && !(i === 7 && !s.live[5]));
  const r: PadRead = { id: gp.id, axes: [at(0), at(1), at(2), at(3)], buttons, lt: at(4), rt: at(5) };
  if (buttons.some(Boolean) || r.axes.some((a) => Math.abs(a) > TOUCH) || r.lt > TOUCH || r.rt > TOUCH) s.touched = now;
  return { r, touched: s.touched };
}

/** The pad in use, read through the guard; null when there's no standard pad. Call once a frame. */
export function readPad(): PadRead | null {
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected && p.mapping === 'standard');
  const now = performance.now(), keys = new Set(pads.map(keyOf));
  for (const k of seen.keys()) if (!keys.has(k)) seen.delete(k);
  let best: { r: PadRead; touched: number } | null = null;
  for (const gp of pads) {
    const it = read(gp, now);
    if (!best || it.touched > best.touched) best = it;
  }
  return best?.r ?? null;
}
