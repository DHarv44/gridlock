// The parks' skating rinks drawn (world/rinks.ts lays them out): the boards round them with the gate
// at the end toward the park's middle, the skate hut and the lace-up bench, from the rink kit
// (art/rink_pieces.py, packs RINK.models). The surface is ice in the rink's ice months and a roller
// court the rest of the year: both built, one shown (update). Swept: neither takes snow.
import * as THREE from 'three';
import { RINK } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import { rinks, toWorld } from '../../shared/world/rinks';
import { parkModel } from './models';
import { PropBatches } from './propBatches';

/** A board's length (m, the kit's). */
const BOARD = 2;

/** One of the kit's pieces in a rink's own frame: where, and the way its +X (a board's skating side)
 *  faces, from the rink's long way. */
interface Piece { model: string; x: number; y: number; a: number }

/** The pieces of a rink: the four corners, a board every 2 m along each side and end, the gate in
 *  place of one at the near end, the hut and bench beyond it. */
function pieces(): Piece[] {
  const { length: L, width: W, corner: R, models: m } = RINK, out: Piece[] = [];
  const hx = L / 2 - R, hy = W / 2 - R, q = Math.PI / 2;
  for (let y = -hy + BOARD / 2; y < hy; y += BOARD) {
    // The gate end's board across the middle's lower half is the gate (world/rinks.ts gate).
    out.push({ model: Math.abs(y + 1) < 0.01 ? m.gate : m.board, x: -L / 2, y, a: 0 });
    out.push({ model: m.board, x: L / 2, y, a: Math.PI });
  }
  for (let x = -hx + BOARD / 2; x < hx; x += BOARD) {
    out.push({ model: m.board, x, y: -W / 2, a: q });
    out.push({ model: m.board, x, y: W / 2, a: -q });
  }
  // A corner's arc runs from its +X round to its +Y, which turns out as the rink's -Y (a model's +Y
  // lands a quarter turn clockwise of its +X in the world's x/y): each turned so it bends outward.
  out.push({ model: m.corner, x: hx, y: hy, a: q }, { model: m.corner, x: -hx, y: hy, a: Math.PI },
    { model: m.corner, x: -hx, y: -hy, a: -q }, { model: m.corner, x: hx, y: -hy, a: 0 });
  return out;
}

export class RinkView {
  private ice = new THREE.Group();
  private court = new THREE.Group();
  private month = 0;

  constructor(scene: THREE.Scene, city: City) {
    const all = rinks(city);
    if (!all.length) return;
    const props = new PropBatches(parkModel), ice = new PropBatches(parkModel, true), court = new PropBatches(parkModel, true);
    const kit = pieces();
    for (const r of all) {
      for (const p of kit) {
        const w = toWorld(r, p.x, p.y);
        props.add(p.model, w.x, w.y, r.angle + p.a);
      }
      props.add(RINK.models.hut, r.hut.x, r.hut.y, r.hut.angle);
      props.add(RINK.models.bench, r.bench.x, r.bench.y, r.bench.angle);
      ice.add(RINK.models.ice, r.x, r.y, r.angle);
      court.add(RINK.models.court, r.x, r.y, r.angle);
    }
    props.build(scene);
    ice.build(this.ice);
    court.build(this.court);
    scene.add(this.ice, this.court);
    this.update(0);
  }

  /** This month the rinks are ice (else roller courts). */
  iced = false;

  /** Each frame: the game's month (1-12), for ice or the court. */
  update(month: number): void {
    if (month === this.month) return;
    this.month = month;
    const iced = this.iced = RINK.on && RINK.ice.includes(month);
    this.ice.visible = iced;
    this.court.visible = !iced;
  }
}
