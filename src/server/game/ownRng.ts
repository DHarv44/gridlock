// Streams of draws of their own, for things that come and go in the world without a say in
// everything else (a road crew's trucks and their drivers: systems/roadCrew.ts). What they draw
// comes from their own stream, seeded from the room's seed and their key, never the world's shared
// Rng, so every other system draws exactly what it would without them.
import { Rng } from '../../shared/rng';
import type { World } from './world';

const streams = new WeakMap<World, Map<string, Rng>>();

/** The room's stream for `key`: the same draws every run of the same seed. */
export function streamFor(w: World, key: string): Rng {
  let m = streams.get(w);
  if (!m) streams.set(w, m = new Map());
  let rng = m.get(key);
  if (!rng) {
    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
    m.set(key, rng = new Rng(w.seed ^ h));
  }
  return rng;
}

/** `fn` run with the world's draws coming from `rng` (the world's own again after). */
export function withRng<T>(w: World, rng: Rng | undefined, fn: () => T): T {
  if (!rng) return fn();
  const shared = w.rng;
  w.rng = rng;
  try { return fn(); } finally { w.rng = shared; }
}
