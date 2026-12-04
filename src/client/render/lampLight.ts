// Street lamps at night as you see them from the street: the head lit (its lens glows), and a soft
// halo round it that shows through the dark and the fog. From above, the pools of light on the
// ground (worldView lampGlows) do the work; the halo is only drawn at eye level (eyeLevel.ts).
import * as THREE from 'three';
import { atEyeLevel } from './eyeLevel';
import { softTexture } from './particles';

/** Lamp heads' material (render/breakables.ts): plain by day, glowing warm at night. */
export const lampHeadMaterial = new THREE.MeshLambertMaterial({ emissive: '#ffd9a0', emissiveIntensity: 0 });

/** The head's height (packs streetProps: the lamp part's y), the halo's size (m), how bright. */
const HEAD_Y = 6.55, HALO = 2.6, HALO_A = 0.55;

export class LampLight {
  private pos: Float32Array;
  private halo: THREE.Points;
  private mat = new THREE.PointsMaterial({
    map: softTexture(), color: '#ffcf8a', size: HALO, sizeAttenuation: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
  });
  /** Which lamps are down, as last drawn (-1: not drawn yet). */
  private shown = -1;

  constructor(scene: THREE.Scene, private lamps: { x: number; y: number; off?: boolean }[]) {
    this.pos = new Float32Array(Math.max(1, lamps.length) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.halo = new THREE.Points(geo, this.mat);
    this.halo.frustumCulled = false;
    this.halo.visible = false;
    this.halo.renderOrder = 2;
    scene.add(this.halo);
  }

  /** Each frame: `night` 0 (day) to 1. */
  update(night: number): void {
    lampHeadMaterial.emissiveIntensity = night * 1.4;
    const eyes = atEyeLevel() && night > 0.05;
    this.halo.visible = eyes;
    if (!eyes) return;
    this.mat.opacity = HALO_A * night;
    // Lamps knocked down go dark: rebuild the positions only when that changes.
    let key = 0;
    for (let i = 0; i < this.lamps.length; i++) if (this.lamps[i].off) key += (i + 1) * 2654435761 % 1e9;
    if (key === this.shown) return;
    this.shown = key;
    this.lamps.forEach((l, i) => this.pos.set([l.x, l.off ? -500 : HEAD_Y, l.y], i * 3));
    this.halo.geometry.attributes.position.needsUpdate = true;
  }
}
