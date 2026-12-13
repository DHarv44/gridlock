// Bayhaven's browser assets: the Blender-built models (art/build.py writes them to src/client/models)
// and the voiced lines (scripts/voices.ts / voice-calls.ts write src/client/voice). Only the URLs are
// bundled; each file is fetched when it's needed.
import type { ClientAssets } from '../clientTypes';
import { DASH_FACES } from './dashFaces';
import vehicles from '../../client/models/vehicles.glb?url';
import weapons from '../../client/models/weapons.glb?url';

import { GROW_ITEMS } from './grow';
import { ITEMS } from './items';
import { ITEM_MODELS } from './itemModels';

// Inventory illustrations belong to the browser asset chunk.
for (const item of [...ITEMS, ...GROW_ITEMS]) if (ITEM_MODELS[item.id]) item.model = ITEM_MODELS[item.id];

export const ASSETS: ClientAssets = {
  vehiclesGlb: vehicles,
  weaponsGlb: weapons,
  dashFaces: DASH_FACES,
  voice: import.meta.glob('../../client/voice/*.ogg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>,
};
