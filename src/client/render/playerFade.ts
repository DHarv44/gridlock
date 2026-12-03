// Seeing yourself from above: awnings, canopies, shop signs and tree crowns over you open up in the
// same screen-door stipple as the elevated railway (overheadFade.ts), a few metres round you and
// only above your head, so a roof's cornice or the next block stays whole.
import * as THREE from 'three';
import { OverheadFade } from './overheadFade';

class PlayerFade extends OverheadFade {
  private strength = 0;

  /** (x, y) where you are on the map, z your height; `car`: you're driving (a wider opening). */
  update(x: number, y: number, z: number, on: boolean, car: boolean, dt: number): void {
    this.strength += ((on ? 1 : 0) - this.strength) * (1 - Math.exp(-dt * 8));
    if (car) this.shape.set(2.8, 4.6, 1.4, 9);
    else this.shape.set(1.6, 3.2, 1.9, 9);
    this.focus.value.set(x, z, y, this.strength);
  }

  /** The material as drawn over the player's head: the same one, opening near them. */
  wrap<M extends THREE.Material>(m: M): M { return this.material(m) as M; }
}

export const playerFade = new PlayerFade();
