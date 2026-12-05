// Which gamepad is the player's, and which of its inputs to believe (game/gamepad.ts, the arcade
// cabinets). A PC can show several "gamepads": the real pad, and flight sticks, throttles, wheels,
// pedals and virtual pads, some of them mapped 'standard' too, some reporting a stick held over or a
// trigger fully in from the moment they appear, and reporting all the time. A browser lists no pad
// till something on one is pressed, so the real pad's first sight is often its first press. So:
//  - only 'standard' pads are read;
//  - everything on a pad counts from the moment it's first seen, but for GRACE it's on trial: a
//    button held then and still held after, with nothing else on the pad changing, is a stray (it
//    counts again once it's let go), and so is a stick or trigger over then that's barely moved
//    (WOBBLE: a thumb wobbles, a parked throttle doesn't; it counts again once it's moved MOVED);
//  - the pad in use is the one last touched: a button going down, a stick or trigger going over,
//    not one held there, and not the one whose report came in last.
// Unplugged and plugged back in, a pad's on trial again.

/** How long (ms) a pad's inputs are on trial after it's first seen. */
const GRACE = 1500;
/** How far (of 1) a stick or trigger over at first sight must wander in that time to be a thumb. */
const WOBBLE = 0.03;
/** How far over (of 1) a stick or trigger at first sight is to be on trial at all. */
const OFF = 0.1;
/** How far (of 1) a stray stick or trigger must move from where it was parked before it counts. */
const MOVED = 0.3;
/** How far over a stick or trigger must go to count as touching the pad. */
const TOUCH = 0.5;

/** Axes 0-3 (the sticks) and the triggers (buttons 6 and 7's values), in that order. */
const values = (gp: Gamepad) => [gp.axes[0] ?? 0, gp.axes[1] ?? 0, gp.axes[2] ?? 0, gp.axes[3] ?? 0, gp.buttons[6]?.value ?? 0, gp.buttons[7]?.value ?? 0];

/** `since`: when first seen; `first` its sticks and triggers then and `wander` how far each has gone
 *  from there since (on trial); `edged`: a button's gone down or up on trial; `judged`: the trial's
 *  over; `rest`/`live`: where a stray stick or trigger was parked, and whether it counts; `held`:
 *  buttons down at first sight and not let go since (strays once judged); `raw`, `was`, `over`: last
 *  frame's buttons as reported and as read, and which sticks and triggers read over TOUCH; `touched`:
 *  when last touched, and `byButton` whether that was a button (not a trigger). */
interface Seen {
  since: number; first: number[]; wander: number[]; edged: boolean; judged: boolean;
  rest: number[]; live: boolean[]; held: Set<number>;
  raw: boolean[]; was: boolean[]; over: boolean[]; touched: number; byButton: boolean;
}
const seen = new Map<string, Seen>();
const keyOf = (gp: Gamepad) => `${gp.index}:${gp.id}`;

/** What to read from the pad in use: its strays read 0 and not pressed. */
export interface PadRead { id: string; axes: number[]; buttons: boolean[]; lt: number; rt: number }

/** The trial's over: what was held or over from first sight and hasn't changed is a stray. */
function judge(s: Seen, v: number[]): void {
  s.judged = true;
  if (s.edged) { s.held.clear(); return; }
  if (s.wander.some((x) => x > WOBBLE)) s.held.clear();
  for (let i = 0; i < v.length; i++) if (Math.abs(s.first[i]) > OFF && s.wander[i] <= WOBBLE) { s.live[i] = false; s.rest[i] = v[i]; }
}

type Read = { r: PadRead; touched: number; byButton: boolean };

function read(gp: Gamepad, now: number): Read {
  const v = values(gp), raw = gp.buttons.map((b) => b.pressed), key = keyOf(gp);
  let s = seen.get(key);
  if (!s) {
    s = {
      since: now, first: v, wander: v.map(() => 0), edged: false, judged: false, rest: [...v], live: v.map(() => true),
      held: new Set(raw.flatMap((p, i) => (p ? [i] : []))), raw, was: [], over: [], touched: -1, byButton: false,
    };
    seen.set(key, s);
  }
  if (!s.judged) {
    for (let i = 0; i < v.length; i++) s.wander[i] = Math.max(s.wander[i], Math.abs(v[i] - s.first[i]));
    if (raw.some((p, i) => p !== s.raw[i])) s.edged = true;
    if (now - s.since >= GRACE) judge(s, v);
  } else for (let i = 0; i < v.length; i++) if (!s.live[i] && Math.abs(v[i] - s.rest[i]) > MOVED) s.live[i] = true;
  s.raw = raw;
  for (const b of s.held) if (!raw[b]) s.held.delete(b);
  const at = (i: number) => (s.live[i] ? v[i] : 0);
  // A trigger's button counts with its value: a stray trigger isn't pressed either.
  const stray = (i: number) => (s.judged && s.held.has(i)) || (i === 6 && !s.live[4]) || (i === 7 && !s.live[5]);
  const buttons = raw.map((p, i) => p && !stray(i));
  const r: PadRead = { id: gp.id, axes: [at(0), at(1), at(2), at(3)], buttons, lt: at(4), rt: at(5) };
  // Touched: something going down or over this frame (first sight counts), not held there.
  const over = [...r.axes.map(Math.abs), r.lt, r.rt].map((x) => x > TOUCH);
  const down = buttons.map((b, i) => b && !s.was[i]);
  if (down.some(Boolean) || over.some((o, i) => o && !s.over[i])) {
    s.touched = now;
    s.byButton = down.some((d, i) => d && i !== 6 && i !== 7);
  }
  s.was = buttons; s.over = over;
  return { r, touched: s.touched, byButton: s.byButton };
}

/** The pad in use, read through the guard; null when there's no standard pad. Call once a frame.
 *  (Touched at the same moment, a pad touched by a button wins over one by a stick or trigger.) */
export function readPad(): PadRead | null {
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected && p.mapping === 'standard');
  const now = performance.now(), keys = new Set(pads.map(keyOf));
  for (const k of seen.keys()) if (!keys.has(k)) seen.delete(k);
  let best: Read | null = null;
  for (const gp of pads) {
    const it = read(gp, now);
    if (!best || it.touched > best.touched || (it.touched === best.touched && it.byButton && !best.byButton)) best = it;
  }
  return best?.r ?? null;
}
