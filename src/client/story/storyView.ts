// The story on the client (server game/story): markers for the missions you can start (a column of
// light in the mission's colour, and a blip), the comic panels and scenes the server plays you (a
// scene: letterbox bars, the camera on whoever's talking, their bubbles), and the bubbles said while
// you play. Tells the server when you've seen a panel or a scene through.
import * as THREE from 'three';
import type { C2S, S2C } from '../../shared/protocol';
import type { StoryMarker } from '../../shared/story/types';
import type { Blip } from '../game/jobs';
import type { Talk } from '../hud/talk';
import type { ParticleLayer } from '../render/particles';
import { Panels } from './panels';
import { SightCone } from './sightCone';
import './story.css';

type Play = Extract<S2C, { t: 'storyPlay' }>;
/** Keys that turn a panel or move a scene on (and do nothing else while one's playing). */
const ON_KEYS = new Set(['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF']);

export class StoryView {
  private markers: StoryMarker[] = [];
  private beacons = new THREE.Group();
  private panels: Panels;
  private sight: SightCone;
  private letterbox = document.createElement('div');
  /** A scene playing: what the camera's on (a point, or a ped) and how far it's pushed in. */
  private shot: { focus: [number, number] | number; zoom: number } | null = null;
  /** The mission's colour (from its job panel), for the panels' drawings. */
  private color = '#ffd21f';
  private t = 0;

  constructor(scene: THREE.Scene, hudRoot: HTMLElement, private talk: Talk, private send: (m: C2S) => void,
    private locate: (ped: number) => { x: number; y: number } | null) {
    this.panels = new Panels(hudRoot);
    this.sight = new SightCone(scene, locate);
    this.letterbox.className = 'story-letterbox';
    hudRoot.appendChild(this.letterbox);
    scene.add(this.beacons);
    window.addEventListener('keydown', (e) => {
      if (!this.playing || !ON_KEYS.has(e.code) || e.repeat) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (this.panels.active) this.panels.next(); else this.talk.next();
    }, true);
    this.letterbox.addEventListener('pointerdown', () => { if (this.shot) this.talk.next(); });
  }

  /** Panels or a scene on screen. */
  get playing(): boolean { return this.panels.active || !!this.shot; }

  /** Handles story messages; true if consumed. */
  onMessage(m: S2C): boolean {
    switch (m.t) {
      case 'story': this.setMarkers(m.markers); return true;
      case 'storyPlay': void this.play(m); return true;
      case 'storyLines': void this.talk.say(m.lines); return true;
      case 'storySight': this.sight.set(m); return true;
      case 'mission': if (m.m?.color) this.color = m.m.color; return false;
      default: return false;
    }
  }

  private async play(m: Play): Promise<void> {
    if (m.panels?.length) await this.panels.play(m.panels, this.color);
    if (m.scene) {
      this.shot = { focus: m.scene.focus, zoom: m.scene.zoom };
      this.letterbox.classList.add('on');
      await this.talk.say(m.scene.lines);
      await new Promise((r) => setTimeout(r, 350));
      this.letterbox.classList.remove('on');
      this.shot = null;
    }
    this.send({ t: 'storyAck', id: m.id });
  }

  /** While a scene plays, where the camera looks (world x, y) and how far in; null otherwise. */
  focus(): { x: number; y: number; zoom: number } | null {
    if (!this.shot) return null;
    const f = this.shot.focus;
    const at = typeof f === 'number' ? (f ? this.locate(f) : null) : { x: f[0], y: f[1] };
    return at ? { ...at, zoom: this.shot.zoom } : null;
  }

  private setMarkers(list: StoryMarker[]): void {
    this.markers = list;
    for (const c of [...this.beacons.children]) {
      this.beacons.remove(c);
      (c as THREE.Mesh).geometry.dispose();
      ((c as THREE.Mesh).material as THREE.Material).dispose();
    }
    for (const [, , , color, x, y] of list) {
      const column = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 7, 20, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
      );
      column.position.set(x, 3.5, y);
      this.beacons.add(column);
    }
  }

  /** Every frame: the beacons breathe, and glow on the ground under them. */
  update(dt: number, glow: ParticleLayer): void {
    this.t += dt;
    this.sight.update(dt);
    this.markers.forEach(([, , , color, x, y], k) => {
      const c = new THREE.Color(color), pulse = 0.5 + Math.sin(this.t * 3 + k) * 0.5;
      const m = this.beacons.children[k] as THREE.Mesh | undefined;
      if (m) (m.material as THREE.MeshBasicMaterial).opacity = 0.18 + pulse * 0.16;
      glow.put(x, y, 0.09, 3 + pulse * 0.8, 1, 0, c.r, c.g, c.b, 0.55);
    });
  }

  /** Radar blips: a star in each mission's colour, named on the map. */
  blips(): Blip[] {
    return this.markers.map(([, title, giver, color, x, y]) => ({ x, y, color, shape: 'star' as const, kind: 'story' as const, label: `${title} (${giver}): walk into the light to start` }));
  }
}
