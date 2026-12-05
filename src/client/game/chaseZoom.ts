// How far back the chase view sits (game/viewMode.ts), zoomed in and out with the mouse wheel, or
// with the right stick up and down while the View button's held (game/input.ts). It eases to where
// you put it, between not quite in your head and well short of the top view, and is kept on this
// device across games. The front end's Settings and the pause menu list the same row.

const KEY = 'gridlock.chaseZoom';
/** The zoom is a share of the chase view's own distance (on foot 3.2 m, in a car 7 m). */
const MIN = 0.45, MAX = 2.2;
/** One wheel notch (100 px of deltaY) moves it this many times nearer or further. */
const NOTCH = 1.15;
/** The stick held right over, this many times a second. */
const STICK = 2.2;
/** How quickly the camera follows (1/s). */
const EASE = 7;

/** The settings row's stops, as shares. */
const STOPS: [number, string][] = [[0.6, 'Close'], [1, 'Normal'], [1.5, 'Far'], [2.2, 'Farthest']];

const clamp = (z: number) => Math.max(MIN, Math.min(MAX, z));

function load(): number {
  let z = 1;
  try { z = Number(localStorage.getItem(KEY) ?? 1); } catch { /* private window */ }
  return Number.isFinite(z) ? clamp(z) : 1;
}

let target = load(), now = target, last = 0, saveAt = 0;

function setTarget(z: number): void {
  target = clamp(z);
  // Written a moment after the wheel stops, not on every notch.
  if (!saveAt) {
    saveAt = window.setTimeout(() => {
      saveAt = 0;
      try { localStorage.setItem(KEY, String(Math.round(target * 1000) / 1000)); } catch { /* private window */ }
    }, 400);
  }
}

/** A wheel turn over the game (`deltaY` in pixels: + away from you, further out). */
export function zoomWheel(deltaY: number): void {
  setTarget(target * NOTCH ** Math.max(-3, Math.min(3, deltaY / 100)));
}

/** The right stick while the View button's held: `y` down (+) pulls it out, up pushes it in. */
export function zoomStick(y: number, dt: number): void {
  if (y) setTarget(target * Math.exp(y * Math.log(STICK) * dt));
}

/** The zoom this frame, eased toward where it's been put. */
export function chaseZoom(): number {
  const t = performance.now() / 1000, dt = Math.min(0.1, t - last);
  last = t;
  now += (target - now) * (1 - Math.exp(-EASE * dt));
  return now;
}

/** The settings row: the stop nearest where it is, and a step to the next one. */
export const CHASE_ZOOM_ABOUT = 'How far back the third-person camera sits. The mouse wheel, or the right stick with the View button held, zooms it in and out as you play.';
export function chaseZoomLabel(): string {
  const near = STOPS.reduce((a, b) => (Math.abs(Math.log(b[0] / target)) < Math.abs(Math.log(a[0] / target)) ? b : a));
  return Math.abs(Math.log(near[0] / target)) < 0.05 ? near[1] : `${Math.round(target * 100)}%`;
}
export function stepChaseZoom(): void {
  const next = STOPS.find(([z]) => z > target + 0.01) ?? STOPS[0];
  setTarget(next[0]);
}
