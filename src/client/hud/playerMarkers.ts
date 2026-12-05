// Finding the other players on screen. From above, someone off the screen has their name pinned to
// the screen edge on their side, in their color, with an arrow pointing at them and how far they
// are; on screen their name tag in the world shows them (render/worldView.ts).
// Down in the streets (first person and the chase view: render/eyeLevel.ts) everyone gets a marker
// made for eye level instead: over their head when they're in view (a point down at them, their name
// and how far), the same size near or far and seen through walls; out of view, behind you included,
// it slides to the screen's edge on their side, pointing the way to turn. Players sharing a vehicle
// share a marker. The player your waypoint follows (game/waypoint.ts) is marked with a diamond.
import * as THREE from 'three';
import type { PlayerInfo } from '../../shared/protocol';
import { atEyeLevel } from '../render/eyeLevel';
import { distanceText } from './distanceText';

/** How far in from the screen edge the markers sit (px). */
const INSET = 34;
/** Over a player's head at eye level: how high above their feet (m; riding, above a car's roof or a
 *  rider's head), and the marker's size near and far (scale, by distance in m). */
const HEAD_M = 2, RIDING_M = 2.8, NEAR_K = 1.2, FAR_K = 0.85, FAR_M = 400;
/** Over something taller (a bus, a tank with someone turned out on it): this far above its top (m). */
const ABOVE_TOP_M = 0.6;
/** The weapon hotbar along the foot of the screen (hud/hotbar.css): half its width and how high its
 *  top is (px; wide and narrow screens), plus room for a name beside it and above it, which a marker
 *  pinned to the bottom edge keeps out of. */
const HOTBAR = { half: 272, top: 82 }, HOTBAR_NARROW = { half: 172, top: 70 }, NAME_ROOM = 60, ABOVE = 34;
const v = new THREE.Vector3();

type Edge = 'l' | 'r' | 't' | 'b';
/** Feet height `h`; riding, `top`: how far above them the vehicle (and anyone up on it) stands. */
type Spot = { x: number; y: number; h: number; top?: number };

/** Where a point (map x, y at height h) is on screen; off it, or behind the camera, where it pins
 *  to the inset screen edge on its side: the spot, the way it lies from the center (radians) and
 *  which edge (null: on screen, at the point). */
export function screenPin(camera: THREE.Camera, x: number, y: number, h = 0, inset = INSET): { x: number; y: number; angle: number; edge: Edge | null } {
  const w = window.innerWidth, ht = window.innerHeight, cx = w / 2, cy = ht / 2;
  v.set(x, h, y).applyMatrix4(camera.matrixWorldInverse);
  let dx: number, dy: number;
  if (v.z < -0.05) {
    v.applyMatrix4(camera.projectionMatrix);
    const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * ht;
    if (sx > 0 && sx < w && sy > 0 && sy < ht) return { x: sx, y: sy, angle: Math.PI / 2, edge: null };
    dx = sx - cx; dy = sy - cy;
  } else {
    // Behind the camera (only ever at eye level): along the bottom, on the side to turn to.
    dx = v.x; dy = v.z + 1e-3;
  }
  const kx = (cx - inset) / Math.max(1e-6, Math.abs(dx)), ky = (cy - inset) / Math.max(1e-6, Math.abs(dy));
  const k = Math.min(kx, ky);
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx), edge: kx <= ky ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'b' : 't') };
}

/** A marker pinned to the bottom edge over the hotbar (someone behind you) sits just above it
 *  instead (beside it is the radar and the ammo). No hotbar on a touch screen. */
function clearOfHotbar<P extends { x: number; y: number }>(pin: P): P {
  if (document.body.classList.contains('touch')) return pin;
  const bar = window.innerWidth <= 760 ? HOTBAR_NARROW : HOTBAR;
  if (Math.abs(pin.x - window.innerWidth / 2) >= bar.half + NAME_ROOM) return pin;
  return { ...pin, y: Math.min(pin.y, window.innerHeight - bar.top - ABOVE) };
}

interface MarkEl { el: HTMLElement; arrow: HTMLElement; name: HTMLElement; dist: HTMLElement; text: string; far: string }

export interface MarkerFrame {
  players: readonly PlayerInfo[]; meId: number;
  /** A player's spot now (the smooth on-screen position when known), feet height `h`. */
  at: (p: PlayerInfo) => Spot;
  /** Where you are (for how far they are). */
  me: { x: number; y: number } | null;
  /** Who's it (tag), and the player your waypoint follows (0: nobody). */
  it?: number; follow?: number;
}

export class PlayerMarkers {
  private root = document.createElement('div');
  private marks = new Map<string, MarkEl>();

  constructor(parent: HTMLElement) {
    this.root.className = 'offscreen-players';
    parent.appendChild(this.root);
  }

  update(camera: THREE.Camera, f: MarkerFrame): void {
    const eyes = atEyeLevel(), seen = new Set<string>();
    const wp = f.players.find((p) => p.id === f.meId)?.color ?? '#ff4fd8';
    // One marker a vehicle: whoever's in it together, named in one.
    const groups = new Map<string, PlayerInfo[]>();
    for (const p of f.players) {
      if (p.id === f.meId) continue;
      const key = p.vid ? `v${p.vid}` : `p${p.id}`;
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(p);
    }
    for (const [key, who] of groups) {
      const p = who[0], at = f.at(p);
      let pin = screenPin(camera, at.x, at.y, eyes ? at.h + (p.vid ? Math.max(RIDING_M, (at.top ?? 0) + ABOVE_TOP_M) : HEAD_M) : 0);
      if (!pin.edge && !eyes) continue; // on screen from above: the world tag shows them
      // Their head out of view at eye level: which way to turn is told from their body (near the
      // camera's height; close by, a head above the camera would point up); with their body in view,
      // the marker stays over them, held inside the top edge.
      if (eyes && pin.edge) {
        const body = screenPin(camera, at.x, at.y, at.h + 1);
        pin = body.edge ? body : { x: body.x, y: pin.edge === 't' ? INSET + 20 : body.y, angle: Math.PI / 2, edge: null };
      }
      if (pin.edge === 'b') pin = clearOfHotbar(pin);
      const it = who.some((q) => q.id === f.it), follow = who.some((q) => q.id === f.follow);
      const m = this.marks.get(key) ?? this.make(key);
      const down = who.some((q) => q.down); // waiting for someone to get them up (systems/revive.ts)
      const text = `${it ? 'IT · ' : ''}${who.map((q) => q.name).join(', ')}${down ? ' · Down' : ''}`;
      if (m.text !== text) m.name.textContent = m.text = text;
      const d = f.me ? Math.hypot(at.x - f.me.x, at.y - f.me.y) : 0;
      const far = f.me ? distanceText(d) : '';
      if (m.far !== far) m.dist.textContent = m.far = far;
      m.el.style.setProperty('--op', it ? '#ff2a2a' : p.color);
      m.el.style.setProperty('--wp', wp);
      m.el.classList.toggle('it', it);
      m.el.classList.toggle('follow', follow);
      m.el.classList.toggle('down', down);
      // In view at eye level: over their head, its point down at them, a little smaller far off.
      const k = pin.edge ? 1 : NEAR_K + (FAR_K - NEAR_K) * Math.min(1, d / FAR_M);
      const lift = pin.edge ? 0 : 15 * k;
      m.el.style.transform = `translate(${pin.x.toFixed(1)}px, ${(pin.y - lift).toFixed(1)}px) scale(${k.toFixed(3)})`;
      m.arrow.style.transform = `rotate(${pin.angle.toFixed(3)}rad)`;
      // Pinned, the name sits on the screen side of the arrow, so it never runs off the edge.
      m.el.dataset.edge = pin.edge ?? 'on';
      seen.add(key);
    }
    for (const [key, m] of this.marks) if (!seen.has(key)) { m.el.remove(); this.marks.delete(key); }
  }

  private make(key: string): MarkEl {
    const el = document.createElement('div');
    el.className = 'op-mark';
    el.innerHTML = '<span class="op-arrow"></span><span class="op-name"><b></b><i class="op-dist"></i></span>';
    this.root.appendChild(el);
    const m: MarkEl = { el, arrow: el.querySelector('.op-arrow')!, name: el.querySelector('b')!, dist: el.querySelector('.op-dist')!, text: '', far: '' };
    this.marks.set(key, m);
    return m;
  }
}
