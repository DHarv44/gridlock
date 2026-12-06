// Walled sites (world/walledSite.ts: the state prison) drawn with Artist 3's models (art/prison_perimeter.py,
// art/prison_yard.py, in rural.glb): the double fence a panel at a time with a post closing each run,
// the gate's leaves shut across it, the booth, the towers and the yard's pieces. Instanced like the
// farms (render/farmView.ts).
import type * as THREE from 'three';
import { SERVICES } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import { Kit } from './industrialKit';
import { ruralModel } from './models';

/** Which way a Dir (N, E, S, W) faces, as a world angle. */
const FACE = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

/** Draws every walled site; true if it did (the caller then leaves out the boxes of its 'walled'
 *  obstacles), false when the models aren't loaded. */
export function walledView(scene: THREE.Scene, city: City): boolean {
  const sites = city.walled ?? [];
  const kit = new Kit(ruralModel);
  if (!sites.length || !kit.has('prison_fence')) return false;
  for (const s of sites) {
    const spec = SERVICES[s.service].walled!, { panel, post, length } = spec.fence;
    for (const f of s.fences) {
      const a = FACE[f.face], dx = f.x1 - f.x0, dy = f.y1 - f.y0, len = Math.hypot(dx, dy);
      const n = Math.max(1, Math.round(len / length)), step = len / n;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        kit.add(panel, f.x0 + dx * t, f.y0 + dy * t, a, step / length);
      }
      // A panel's post is at its -Y end; the run's other end (the model's +Y is (sin a, -cos a)) is closed by one.
      const plusY = dx * Math.sin(a) - dy * Math.cos(a) > 0;
      kit.add(post, plusY ? f.x1 : f.x0, plusY ? f.y1 : f.y0, a);
    }
    for (const p of s.pieces) if (kit.has(p.model)) kit.add(p.model, p.x, p.y, FACE[p.face]);
  }
  kit.build(scene);
  return true;
}
