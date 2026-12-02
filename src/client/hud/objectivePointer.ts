// The job objective when it's off screen: a yellow arrow pinned to the screen edge on its side,
// pointing at it, with how far there is to go (by road where there's a route). On screen the
// bobbing arrow over it (render/objective.ts) shows where it is.
import type * as THREE from 'three';
import { edgePin } from './offscreenPlayers';

export class ObjectivePointer {
  private el = document.createElement('div');
  private arrow: HTMLElement;
  private label: HTMLElement;

  constructor(parent: HTMLElement) {
    this.el.className = 'op-mark objective-pointer';
    this.el.innerHTML = '<span class="op-arrow"></span><span class="op-name"></span>';
    this.el.style.setProperty('--op', '#ffd21f');
    this.el.hidden = true;
    this.arrow = this.el.querySelector('.op-arrow')!;
    this.label = this.el.querySelector('.op-name')!;
    parent.appendChild(this.el);
  }

  /** `target`: the objective (null: no job); `metres`: how far to go. */
  update(camera: THREE.Camera, target: { x: number; y: number } | null, metres: number | null): void {
    // Further in than the players' markers: clear of the HUD in the corners and over them.
    const pin = target ? edgePin(camera, target.x, target.y, Math.min(innerWidth, innerHeight) * 0.14) : null;
    this.el.hidden = !pin;
    if (!pin) return;
    this.el.style.transform = `translate(${pin.x.toFixed(1)}px, ${pin.y.toFixed(1)}px)`;
    this.arrow.style.transform = `rotate(${pin.angle.toFixed(3)}rad)`;
    this.el.dataset.edge = pin.edge;
    const text = metres === null ? '' : metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 10) * 10} m`;
    if (this.label.textContent !== text) this.label.textContent = text;
  }
}
