// Burst hydrants (street props down with fx 'jet'): water gushing out of each in view, and the rush
// of the nearest one in your ears, for as long as they're down.
import type { Sound } from '../audio/sound';
import type { StreetPropsView } from '../render/breakables';
import type { Effects } from '../render/effects';

/** Heard this far off (m) at most; drawn this far outside the view. */
const HEAR = 90, MARGIN = 12;

export function burstHydrants(props: StreetPropsView, fx: Effects, sound: Sound, dt: number,
  view: { x0: number; y0: number; x1: number; y1: number }, at: { x: number; y: number } | null): void {
  let near: { x: number; y: number } | null = null, best = HEAR;
  for (const j of props.jets()) {
    if (j.x > view.x0 - MARGIN && j.x < view.x1 + MARGIN && j.y > view.y0 - MARGIN && j.y < view.y1 + MARGIN) fx.gush(j.x, j.y, dt);
    const d = at ? Math.hypot(j.x - at.x, j.y - at.y) : Infinity;
    if (d < best) { best = d; near = j; }
  }
  sound.gush(near);
}
