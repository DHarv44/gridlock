// Other players who are off screen: their name pinned to the screen edge on their side, in their
// colour, with an arrow pointing at them. On screen they have their name tag in the world instead.
import * as THREE from 'three';
import type { PlayerInfo } from '../../shared/protocol';

/** How far in from the screen edge the markers sit (px). */
const INSET = 34;
const v = new THREE.Vector3();

/** Where a ground point off screen pins to the inset screen edge, on the line from the screen
 *  centre toward it: the spot, the way it lies (radians) and which edge; null when it's on screen. */
export function edgePin(camera: THREE.Camera, x: number, y: number, inset = INSET): { x: number; y: number; angle: number; edge: 'l' | 'r' | 't' | 'b' } | null {
  const w = window.innerWidth, h = window.innerHeight, cx = w / 2, cy = h / 2;
  v.set(x, 0, y).project(camera);
  const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
  if (v.z < 1 && sx > 0 && sx < w && sy > 0 && sy < h) return null;
  const dx = sx - cx, dy = sy - cy;
  const kx = (cx - inset) / Math.max(1e-6, Math.abs(dx)), ky = (cy - inset) / Math.max(1e-6, Math.abs(dy));
  const k = Math.min(kx, ky);
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx), edge: kx <= ky ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'b' : 't') };
}

export class OffscreenPlayers {
  private root = document.createElement('div');
  private marks = new Map<number, HTMLElement>();

  constructor(parent: HTMLElement) {
    this.root.className = 'offscreen-players';
    parent.appendChild(this.root);
  }

  /** `at` gives a player's current spot (the smooth on-screen position when known). */
  update(camera: THREE.Camera, players: PlayerInfo[], meId: number, at: (p: PlayerInfo) => { x: number; y: number }, itId = 0): void {
    const seen = new Set<number>();
    for (const p of players) {
      if (p.id === meId) continue;
      const pos = at(p);
      const pin = edgePin(camera, pos.x, pos.y);
      if (!pin) continue; // on screen: the world tag shows them
      let el = this.marks.get(p.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'op-mark';
        el.innerHTML = '<span class="op-arrow"></span><span class="op-name"></span>';
        this.root.appendChild(el);
        this.marks.set(p.id, el);
      }
      el.style.setProperty('--op', p.id === itId ? '#ff2a2a' : p.color);
      el.querySelector('.op-name')!.textContent = p.id === itId ? `IT · ${p.name}` : p.name;
      el.classList.toggle('it', p.id === itId);
      el.style.transform = `translate(${pin.x.toFixed(1)}px, ${pin.y.toFixed(1)}px)`;
      (el.querySelector('.op-arrow') as HTMLElement).style.transform = `rotate(${pin.angle.toFixed(3)}rad)`;
      // The name sits on the screen side of the arrow, so it never runs off the edge it's pinned to.
      el.dataset.edge = pin.edge;
      seen.add(p.id);
    }
    for (const [id, el] of this.marks) if (!seen.has(id)) { el.remove(); this.marks.delete(id); }
  }
}
