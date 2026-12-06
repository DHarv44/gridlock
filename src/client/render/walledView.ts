// Walled sites (world/walledSite.ts: the state prison) drawn with Artist 3's models (art/prison_perimeter.py,
// art/prison_yard.py, in rural.glb): the double fence a panel at a time with a post closing each run,
// the gate's leaves shut across it, the booth, the towers and the yard's pieces. Instanced like the
// farms (render/farmView.ts). The booth and towers are generated where the pack says so
// (render/rural/ruralView.ts), their models kept for `?ruralModels`. The kept plots' sites
// (world/reserveSite.ts: the livestock auction, the packing plant) have their pens drawn the same way,
// a panel at a time, with their shed roofs and pieces.
import type * as THREE from 'three';
import { RESERVES, SERVICES } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import type { FenceRun } from '../../shared/world/walledSite';
import { Kit } from './industrialKit';
import { ruralModel } from './models';
import { ruralModels } from './rural/ruralView';

/** Which way a Dir (N, E, S, W) faces, as a world angle. */
const FACE = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

/** Draws every walled site; true if it did (the caller then leaves out the boxes of its 'walled'
 *  obstacles), false when the models aren't loaded. */
export function walledView(scene: THREE.Scene, city: City): boolean {
  const sites = city.walled ?? [], kept = city.sites ?? [];
  const kit = new Kit(ruralModel);
  if ((!sites.length && !kept.length) || !kit.has('prison_fence')) return false;
  const models = ruralModels();
  for (const s of sites) {
    const spec = SERVICES[s.service].walled!, { panel, post, length } = spec.fence;
    runs(kit, s.fences, panel, post, length);
    const gen = new Set(models ? [] : [...(spec.gate.boothGen ? [spec.gate.booth] : []), ...(spec.tower.gen ? [spec.tower.model] : [])]);
    for (const p of s.pieces) if (kit.has(p.model) && !gen.has(p.model)) kit.add(p.model, p.x, p.y, FACE[p.face]);
  }
  for (const s of kept) {
    const P = RESERVES[s.reserve].site?.panel;
    if (P && kit.has(P.model)) runs(kit, s.fences, P.model, P.post, P.length);
    for (const p of s.pieces) if (kit.has(p.model)) kit.add(p.model, p.x, p.y, FACE[p.face]);
  }
  kit.build(scene);
  return true;
}

/** Runs of fence a panel at a time, each run closed by a post. */
function runs(kit: Kit, fences: FenceRun[], panel: string, post: string, length: number): void {
  for (const f of fences) {
    const a = FACE[f.face], dx = f.x1 - f.x0, dy = f.y1 - f.y0, len = Math.hypot(dx, dy);
    const n = Math.max(1, Math.round(len / length)), step = len / n;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      kit.add(panel, f.x0 + dx * t, f.y0 + dy * t, a, step / length);
    }
    // A panel's post is at its -Y end; the run's other end (the model's +Y is (sin a, -cos a)) is closed by one.
    const plusY = dx * Math.sin(a) - dy * Math.cos(a) > 0;
    if (kit.has(post)) kit.add(post, plusY ? f.x1 : f.x0, plusY ? f.y1 : f.y0, a);
  }
}
