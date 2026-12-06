// Bayhaven Public Works' depot drawn from its layout (world/worksYard.ts): the barn, salt dome, fuel
// island, sign and rolling gate (art/works.py), and the industrial kit's chain-link along its fences.
// Instanced like the industrial kit (render/industrialKit.ts Kit): one batch per model part.
import type * as THREE from 'three';
import type { WorksYard } from '../../shared/world/worksYard';
import { Kit } from './industrialKit';
import { industrialModel, worksModel } from './models';

/** The chain-link's bay length (art/industrial.py chain_bay), drawn full height, barbed wire and all. */
const FENCE_BAY = 3;

/** Draws every depot. False if the models aren't loaded. */
export function worksView(scene: THREE.Scene, yards: WorksYard[]): boolean {
  const kit = new Kit((id) => worksModel(id) ?? industrialModel(id));
  if (!kit.has('works_barn')) return false;
  for (const y of yards) {
    for (const p of y.props) kit.add(p.id, p.x, p.y, p.angle, p.s ?? 1);
    for (const r of y.fences) {
      const dx = r.b.x - r.a.x, dy = r.b.y - r.a.y, len = Math.hypot(dx, dy);
      const n = Math.max(1, Math.round(len / FENCE_BAY)), step = len / n;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        kit.add('chain_bay', r.a.x + dx * t, r.a.y + dy * t, r.face, step / FENCE_BAY);
      }
      for (const t of [0, 1]) kit.add('chain_post', r.a.x + dx * t, r.a.y + dy * t, r.face);
    }
  }
  kit.build(scene);
  return true;
}
