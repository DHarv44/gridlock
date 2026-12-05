// The camera's zoom, one per view, put with the mouse wheel (game/input.ts), eased to where you put it
// and kept on this device across games. The chase view: how far back it sits (game/viewMode.ts),
// between not quite in your head and well short of the top view; on a controller, the right stick up
// and down while the button you change views with is held. The top view: how high it is
// (render/camera.ts), around the usual height. First person has none. The front end's Settings and
// the pause menu list a row for each.
import { viewButtonName } from './gamepad';

/** One wheel notch (100 px of deltaY) moves it this many times nearer or farther. */
const NOTCH = 1.15;
/** The stick held right over, this many times a second. */
const STICK = 2.2;
/** How quickly the camera follows (1/s). */
const EASE = 7;

export interface CameraZoom {
  /** A wheel turn over the game (`deltaY` in pixels: + away from you, farther out). */
  wheel(deltaY: number): void;
  /** The right stick while the view button's held: `y` down (+) pulls it out, up pushes it in. */
  stick(y: number, dt: number): void;
  /** The zoom this frame (a share of the view's own distance or height), eased toward where it's put. */
  now(): number;
  /** The settings row: the stop nearest where it is, and a step to the next one out (`d` 1) or in
   *  (-1), round from the last to the first. */
  label(): string;
  step(d?: number): void;
  /** The row's words (naming the player's own buttons). */
  about(): string;
}

/** `stops`: the settings row's, as shares, nearest first (one of them 1, the default). */
function cameraZoom(key: string, min: number, max: number, stops: [number, string][], about: () => string): CameraZoom {
  const clamp = (z: number) => Math.max(min, Math.min(max, z));
  let target = 1;
  try { const z = Number(localStorage.getItem(key) ?? 1); target = Number.isFinite(z) ? clamp(z) : 1; } catch { /* private window */ }
  let eased = target, last = 0, saveAt = 0;
  const set = (z: number) => {
    target = clamp(z);
    // Written a moment after the wheel stops, not on every notch.
    if (saveAt) return;
    saveAt = window.setTimeout(() => {
      saveAt = 0;
      try { localStorage.setItem(key, String(Math.round(target * 1000) / 1000)); } catch { /* private window */ }
    }, 400);
  };
  return {
    about,
    wheel: (dy) => set(target * NOTCH ** Math.max(-3, Math.min(3, dy / 100))),
    stick: (y, dt) => { if (y) set(target * Math.exp(y * Math.log(STICK) * dt)); },
    now: () => {
      const t = performance.now() / 1000, dt = Math.min(0.1, t - last);
      last = t;
      eased += (target - eased) * (1 - Math.exp(-EASE * dt));
      return eased;
    },
    label: () => {
      const near = stops.reduce((a, b) => (Math.abs(Math.log(b[0] / target)) < Math.abs(Math.log(a[0] / target)) ? b : a));
      return Math.abs(Math.log(near[0] / target)) < 0.05 ? near[1] : `${Math.round(target * 100)}%`;
    },
    step: (d = 1) => {
      const next = d < 0 ? ([...stops].reverse().find(([z]) => z < target - 0.01) ?? stops[stops.length - 1])
        : (stops.find(([z]) => z > target + 0.01) ?? stops[0]);
      set(next[0]);
    },
  };
}

/** The chase view: a share of its own distance (on foot 3.2 m, in a car 7 m). */
export const CHASE_ZOOM = cameraZoom('gridlock.chaseZoom', 0.45, 2.2, [[0.6, 'Close'], [1, 'Normal'], [1.5, 'Far'], [2.2, 'Farthest']],
  () => `How far back the third-person camera sits. The mouse wheel, or the right stick with ${viewButtonName()} held, zooms it in and out as you play.`);

/** The top view: a share of its usual height (which still rises with speed). */
export const TOP_ZOOM = cameraZoom('gridlock.topZoom', 0.6, 1.5, [[0.75, 'Close'], [1, 'Normal'], [1.25, 'High'], [1.5, 'Highest']],
  () => 'How high the top-down camera is. The mouse wheel zooms it in and out as you play.');
