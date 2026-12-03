// Money you pick up shows over you: "+$120" rises off your character and fades, in the cash green,
// as GTA2 showed what a pickup was worth. (The feed still lists it.)
import * as THREE from 'three';

const v = new THREE.Vector3();

export class CashPops {
  constructor(private root: HTMLElement, private camera: THREE.Camera) {}

  /** `text` over the world point (x, y) at height z (m). */
  pop(text: string, x: number, y: number, z: number): void {
    v.set(x, z, y).project(this.camera);
    if (v.z > 1) return;
    const el = document.createElement('div');
    el.className = 'cash-pop';
    el.textContent = text;
    el.style.left = `${((v.x + 1) / 2) * window.innerWidth}px`;
    el.style.top = `${((1 - v.y) / 2) * window.innerHeight}px`;
    el.addEventListener('animationend', () => el.remove());
    this.root.appendChild(el);
  }
}

/** The amount in a pickup's message ("+$120", "+$60 (your share of $120)"), or null. */
export const pickupAmount = (text: string): string | null => /^\+\$[\d,]+/.exec(text)?.[0] ?? null;
