// Civic buildings' porticos (world/portico.ts lays them out, and makes the columns solid): the steps
// and landing and the roof stretched to the portico's width, a column at each of its places. Models
// from Blender (art/civic_pieces.py, in the park set); until they load, or if they fail, plain stone
// boxes stand in where the columns are, so what you bump into is drawn.
import type * as THREE from 'three';
import type { City } from '../../shared/world/cityTypes';
import { COLUMN_D, porticoOf } from '../../shared/world/portico';
import { Batch, lambert, UNIT } from './instancing';
import { parkModel } from './models';
import { PropBatches } from './propBatches';

export function buildPorticos(scene: THREE.Scene, city: City): void {
  const props = new PropBatches(parkModel);
  const boxes = new Batch(UNIT.box(), lambert());
  for (const lot of city.lots) {
    if (!lot.portico || !lot.building) continue;
    const p = porticoOf(lot);
    props.add('portico_steps', p.x, p.y, p.angle, 1, 1, p.w);
    props.add('portico_roof', p.x, p.y, p.angle, 1, 1, p.w);
    for (const c of p.columns) if (!props.add('portico_column', c.x, c.y, p.angle)) boxes.add(c.x, 0, c.y, COLUMN_D, 6.66, COLUMN_D, '#d8d2c4');
  }
  props.build(scene);
  boxes.build(scene);
}
