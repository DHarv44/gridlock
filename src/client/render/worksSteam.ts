// Steam off a rendering works' stacks (world/knacker.ts `glue_stack` props), puffed while you're near
// enough to see it. The stack's top is its model's height (art/glue_works.py).
import type { City } from '../../shared/world/cityTypes';
import type { Effects } from './effects';

/** A stack's top (m) and how far off (m) its steam is worth puffing. */
const TOP = 25.6, SEEN = 320;

export function worksSteam(city: City, fx: Effects, at: { x: number; y: number } | null | undefined, dt: number): void {
  if (!at) return;
  for (const g of city.grounds ?? []) {
    if (g.kind !== 'works') continue;
    const r = g.rect;
    if (Math.max(r.x0 - at.x, at.x - r.x1, r.y0 - at.y, at.y - r.y1) > SEEN) continue;
    for (const p of g.props) if (p.id === 'glue_stack' && Math.random() < dt * 5) fx.steam(p.x, p.y, TOP);
  }
}
