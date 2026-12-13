// The universes this build can run. Each is one folder (src/universes/<id>/) whose index.ts exports
// a Universe (packs/types.ts). Adding one: write its folder, then add a line to LOADERS and INFO.
// Browsers fetch only the selected pack. Node scripts still start with Bayhaven installed.
import type { Universe } from '../shared/packs/types';
import { BAYHAVEN } from '#initial-universe';

export interface UniverseInfo { id: string; name: string; blurb: string }

/** Installed when nothing else has been (headless scripts, a server started without a choice). */
export const DEFAULT_UNIVERSE = BAYHAVEN;

const LOADERS: Record<string, () => Promise<Universe>> = {
  bayhaven: async () => DEFAULT_UNIVERSE ?? (await import('./bayhaven')).BAYHAVEN,
  redrock: async () => (await import('./redrock')).REDROCK,
  dallas: async () => (await import('./dallas')).DALLAS,
};

/** What the universe picker lists (no packs loaded for it). */
export const UNIVERSE_INFO: UniverseInfo[] = [
  { id: 'bayhaven', name: 'Bayhaven', blurb: 'A harbor city run by three crews. Cars, cops, payphones and property.' },
  { id: 'redrock', name: 'Redrock Territory', blurb: 'An 1870s frontier territory: timber towns, prairie and badlands, horses, outlaws and the law.' },
  { id: 'dallas', name: 'Dallas 1930', blurb: 'Proof of concept: West Dallas, the Trinity and downtown in 1930, on a hand-made map.' },
];

export const isUniverse = (id: unknown): id is string => typeof id === 'string' && id in LOADERS;

/** Every universe's manifest by id (the server's front door: radio, room listings). Data only;
 *  nothing is installed. */
export async function loadAllUniverses(): Promise<Map<string, Universe>> {
  return new Map(await Promise.all(UNIVERSE_INFO.map(async (i) => [i.id, await loadUniverse(i.id)] as const)));
}

export async function loadUniverse(id: string): Promise<Universe> {
  const load = LOADERS[id];
  if (!load) throw new Error(`unknown universe "${id}"`);
  return load();
}
