// The town squares' market stalls (world/squareLayout.ts pitches them, world/market.ts says when
// they're up): each square's stalls one group, shown on its market days from opening to closing
// (game/marketState.ts). Models from Blender (art/market_pieces.py, in the park set), three looks;
// until they load, or if they fail, a plain trestle table stands in where you'd bump into it.
import * as THREE from 'three';
import type { City } from '../../shared/world/cityTypes';
import { marketSquares } from '../../shared/world/market';
import { stallBox } from '../../shared/world/stalls';
import { Batch, lambert, UNIT } from './instancing';
import { parkModel } from './models';
import { PropBatches } from './propBatches';

/** Each market square's stalls, by its square index. */
const groups = new Map<number, THREE.Group>();

export function buildMarkets(scene: THREE.Scene, city: City): void {
  groups.clear();
  for (const s of marketSquares(city)) {
    const group = new THREE.Group();
    group.visible = false;
    const props = new PropBatches(parkModel), boxes = new Batch(UNIT.box(), lambert());
    for (const st of s.stalls) {
      if (props.add(`market_stall_${st.v}`, st.x, st.y, st.angle)) continue;
      const b = stallBox(st);
      boxes.add((b.x0 + b.x1) / 2, 0, (b.y0 + b.y1) / 2, b.x1 - b.x0, 0.9, b.y1 - b.y0, '#8a6a48');
    }
    props.build(group);
    boxes.build(group);
    scene.add(group);
    groups.set(s.square, group);
  }
}

/** Square `square`'s stalls up or down. */
export function showMarket(square: number, up: boolean): void {
  const g = groups.get(square);
  if (g) g.visible = up;
}
