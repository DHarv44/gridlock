// The rinks' music (packs RINK.music: the first of its stations on the dial this month, so Holiday
// FM in December, then the funk), out of the speakers on the hut while the rink's open: loud on the
// rink, fading out across the park. Played by the venue sound system (audio/venueMusic.ts).
import { RINK } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import { rinks } from '../../shared/world/rinks';
import { onDial } from './radioDial';
import type { VenueTune } from './venueMusic';

/** Full volume this far out past the rink's end (m), and none by this far past it. */
const NEAR = 4, FAR = 34;
/** The rink's open (game minutes): as its skaters are out (server systems/rinkSkaters.ts). */
const OPEN = 7 * 60, CLOSE = 23 * 60;

/** The nearest rink's tune and how loud (0..1) where you stand, or null out of earshot or closed. */
export function rinkTune(city: City, x: number, y: number, minutes: number): { tune: VenueTune; level: number } | null {
  if (!RINK.on || !RINK.music || minutes < OPEN || minutes >= CLOSE) return null;
  let best = Infinity;
  for (const r of rinks(city)) best = Math.min(best, Math.hypot(r.x - x, r.y - y));
  const past = best - RINK.length / 2;
  if (past >= FAR) return null;
  const id = RINK.music.find((s) => onDial(s));
  if (!id) return null;
  return { tune: { key: id, stations: [id] }, level: Math.min(1, 1 - (past - NEAR) / (FAR - NEAR)) };
}
