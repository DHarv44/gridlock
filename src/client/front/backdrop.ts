// The live city behind the front end's menus (docs/FRONTEND.md): Bayhaven built once
// (render/cityScene.ts) and shot like a film's opening: slow aerial orbits round its towers and
// long drifts over its streets, in late-afternoon light, a dip to black between shots. Joining a
// game hands the built city over (handOver), so the game starts without building it again.
import * as THREE from 'three';
import type { Building } from '../../shared/world/cityTypes';
import { buildCityScene, type CityScene } from '../render/cityScene';

/** Seconds a shot holds; the dip to black either side of a cut. */
const SHOT = 13, DIP = 0.7;
/** A long lens: the city stacks up behind its towers. */
const FOV = 34;
/** The clock the light is set to (minutes after midnight): late afternoon, warming as it goes. */
const LIGHT_FROM = 16 * 60 + 40, LIGHT_RATE = 0.6;

interface Shot { from: (k: number) => THREE.Vector3; at: (k: number) => THREE.Vector3; focus: { x: number; y: number } }

export class Backdrop {
  private cs: CityScene | null = null;
  private raf = 0;
  private shot: Shot | null = null;
  private t = 0;
  private clock = LIGHT_FROM;
  private last = 0;
  private towers: Building[] = [];
  private v = new THREE.Vector3();
  /** Handed over (or never wanted): the city isn't built here. */
  private gone = false;

  constructor(private canvas: HTMLCanvasElement, private veil: HTMLElement) {}

  /** Builds the city once the menus have painted, then rolls the camera. */
  start(seed: number): Promise<void> {
    return new Promise((done) => setTimeout(() => {
      if (this.gone) { done(); return; }
      const cs = this.cs = buildCityScene(seed, this.canvas);
      this.towers = cs.city.buildings.filter((b) => !b.obb && b.h > 14).sort((a, b) => b.h - a.h).slice(0, 60);
      this.cut();
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
      done();
    }, 60));
  }

  /** The built city for the game (with its own camera from here on), and the backdrop stops. */
  handOver(): CityScene | undefined {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    this.veil.style.opacity = '1';
    const cs = this.cs ?? undefined;
    this.cs = null;
    cs?.stage.camera.up.set(0, 0, -1);
    return cs;
  }

  private frame = (now: number): void => {
    const cs = this.cs;
    if (!cs) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    this.clock += dt * LIGHT_RATE;
    if (this.t > SHOT) this.cut();
    const shot = this.shot!, k = this.t / SHOT;
    const cam = cs.stage.camera;
    if (cam.fov !== FOV) { cam.fov = FOV; cam.updateProjectionMatrix(); }
    cam.up.set(0, 1, 0);
    cam.position.copy(shot.from(k));
    cam.lookAt(shot.at(k));
    // The dip to black at either end of the shot.
    this.veil.style.opacity = String(Math.max(0, 1 - Math.min(this.t, SHOT - this.t) / DIP));
    const f = shot.focus, r = 300;
    cs.ground.update({ x0: f.x - r, y0: f.y - r, x1: f.x + r, y1: f.y + r });
    cs.stage.fitShadow(170);
    cs.stage.setTime(this.clock, f.x, f.y);
    cs.meshes.uniforms.uNight.value = cs.stage.lighting.night;
    cs.water.update(dt);
    cs.stage.render();
    this.raf = requestAnimationFrame(this.frame);
  };

  /** The next shot: an orbit round a tower, or a drift high over the streets. */
  private cut(): void {
    this.t = 0;
    const b = this.towers[Math.floor(Math.random() * this.towers.length)];
    const cx = b ? (b.rect.x0 + b.rect.x1) / 2 : 1000, cy = b ? (b.rect.y0 + b.rect.y1) / 2 : 1000, h = b?.h ?? 20;
    const a0 = Math.random() * Math.PI * 2, turn = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.2);
    if (Math.random() < 0.65) {
      // Round a tower, a little above its roof, the streets falling away behind it.
      const R = 95 + Math.random() * 55, H = h + 22 + Math.random() * 30;
      this.shot = {
        from: (k) => this.v.set(cx + Math.cos(a0 + turn * k) * R, H - 6 * k, cy + Math.sin(a0 + turn * k) * R),
        at: () => new THREE.Vector3(cx, h * 0.55, cy),
        focus: { x: cx, y: cy },
      };
    } else {
      // High over the city, drifting across it, looking out ahead.
      const dx = Math.cos(a0), dy = Math.sin(a0), H = 85 + Math.random() * 30, run = 70;
      const sx = cx - dx * 160, sy = cy - dy * 160;
      this.shot = {
        from: (k) => this.v.set(sx + dx * run * k, H, sy + dy * run * k),
        at: (k) => new THREE.Vector3(sx + dx * (run * k + 150), 0, sy + dy * (run * k + 150)),
        focus: { x: sx + dx * 120, y: sy + dy * 120 },
      };
    }
  }
}
