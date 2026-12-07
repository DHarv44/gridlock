// The live city behind the front end's menus (docs/FRONTEND.md): Bayhaven built once
// (render/cityScene.ts) and shot like a film's opening: slow aerial orbits round its towers and
// long drifts over its streets, in late-afternoon light, a dip to black between shots. Joining a
// game hands the built city over (handOver), so the game starts without building it again. It's
// built a piece at a time between the menus' own work (render/cityScene.ts cityBuild), drawn as soon
// as everything outside is up, and the rest (collision, the rooms) follows between frames.
import * as THREE from 'three';
import type { Building } from '../../shared/world/cityTypes';
import type { CityScene, CityView } from '../render/cityScene';
import type { Stage } from '../render/scene';
import { realMonth, shiftToMonth } from '../../shared/calendar';
import { snowLiesIn } from '../../shared/world/weather';
import { setSeason } from '../game/season';
import { restartSeason, updateSeason } from '../render/seasonLook';
import { QUALITY_CHANGED, savedQuality } from '../game/quality';
import { menuFrameDue } from '../render/menuFrames';
import { BackdropSnow } from './backdropSnow';

/** Lets the page get on with anything waiting (input, the menus) before the next piece of work. */
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** The same, but waiting for a quiet moment if the browser can say when. */
const idle = () => new Promise<void>((r) => (window.requestIdleCallback ? window.requestIdleCallback(() => r(), { timeout: 500 }) : setTimeout(r, 30)));

/** Seconds a shot holds; the dip to black either side of a cut. */
const SHOT = 13, DIP = 0.7;
/** A long lens: the city stacks up behind its towers. */
const FOV = 34;
/** The clock the light is set to (minutes after midnight): late afternoon, warming as it goes. */
const LIGHT_FROM = 16 * 60 + 40, LIGHT_RATE = 0.6;

/** Every texture the visible scene's materials use. */
function texturesIn(scene: THREE.Scene): Set<THREE.Texture> {
  const out = new Set<THREE.Texture>();
  scene.traverseVisible((o) => {
    const m = (o as THREE.Mesh).material;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) out.add(v);
      const u = (mat as THREE.ShaderMaterial).uniforms;
      if (u) for (const k in u) if (u[k]?.value instanceof THREE.Texture) out.add(u[k].value);
    }
  });
  return out;
}

interface Shot { from: (k: number) => THREE.Vector3; at: (k: number) => THREE.Vector3; focus: { x: number; y: number } }

export class Backdrop {
  /** What's drawn: the city as far as it's been built, once you can see it. */
  private cs: CityView | null = null;
  /** The build still going, and the whole city once it's done. */
  private finish: (() => CityScene) | null = null;
  private whole: CityScene | null = null;
  private raf = 0;
  private shot: Shot | null = null;
  private t = 0;
  private clock = LIGHT_FROM;
  private last = 0;
  private towers: Building[] = [];
  private v = new THREE.Vector3();
  /** Handed over (or never wanted): the city isn't built here. */
  private gone = false;
  /** The first frame's been drawn (a load-time mark, lobby.ts). */
  private drawn = false;
  private shadowAt = -Infinity;
  private liveFrames = 0;
  private slowFrames = 0;
  private held = false;
  private nextShot = 0;
  private gpu: WebGL2RenderingContext | null = null;
  private fence: WebGLSync | null = null;
  private submitted = 0;
  private motion?: Animation;
  private fade?: Animation;
  private invalidate = (): void => { this.nextShot = 0; };
  private applyQuality = (): void => {
    this.stage?.setBackdrop(true, savedQuality() ?? 'medium');
    this.invalidate();
  };
  /** The calendar day the city's shown on: the 1st of this month in the real world, the month a new
   *  game starts in (shared/calendar.ts realMonth), with its season, trees and December's lights. */
  private cday = shiftToMonth(0, realMonth());
  /** In a snowy month, its fresh snow and the snow falling. */
  private snow: BackdropSnow | null = null;

  constructor(private canvas: HTMLCanvasElement, private veil: HTMLElement) {}

  /** Builds the city once the menus have painted (the scenery models in), a piece at a time, and
   *  rolls the camera as soon as there's something to see; once `all` the models are in (the rooms'
   *  furniture), builds the rest between frames. */
  async start(seed: number, all: Promise<unknown>): Promise<void> {
    try { await this.run(seed, all); } catch (e) { this.fail(e); }
  }

  /** The stage being drawn on, once there's a view. */
  private stage: Stage | null = null;

  /** The city failed to build: the menus go on over black, nothing is left on the canvas (the build
   *  takes its stage with it; anything after that, here), and joining a game builds the city anew. */
  private fail(e: unknown): void {
    console.error('The backdrop city failed to build', e);
    this.gone = true;
    this.stopMotion();
    window.removeEventListener(QUALITY_CHANGED, this.applyQuality);
    cancelAnimationFrame(this.raf);
    this.veil.style.opacity = '1';
    this.cs?.ground.far?.stopWorker();
    this.snow?.remove(); this.snow = null;
    this.stage?.dispose();
    this.stage = null; this.cs = null; this.whole = null; this.finish = null; this.aside = [];
  }

  private async run(seed: number, all: Promise<unknown>): Promise<void> {
    await pause(60);
    if (this.gone) return;
    // The title controls can open before the city renderer has downloaded.
    const { cityBuild, finishBuild } = await import('../render/cityScene');
    if (this.gone) return;
    const build = cityBuild(seed, this.canvas);
    this.finish = () => finishBuild(build);
    let view: CityView | null = null;
    while (!view) {
      const step = build.next();
      if (step.done) { this.whole = view = step.value; break; }
      view = step.value;
      if (!view) { await pause(0); if (this.gone) return; }
    }
    this.stage = view.stage;
    const gl = view.stage.renderer.getContext();
    this.gpu = 'fenceSync' in gl ? gl : null;
    this.applyQuality();
    window.addEventListener(QUALITY_CHANGED, this.applyQuality);
    window.addEventListener('resize', this.invalidate);
    this.towers = view.city.buildings.filter((b) => !b.obb && b.h > 14).sort((a, b) => b.h - a.h).slice(0, 60);
    this.cut();
    this.pose(view, 0);
    // The first frame's shaders, compiled off the page's back where the browser can.
    try { await view.stage.renderer.compileAsync(view.stage.scene, view.stage.camera); } catch { /* compiles on first draw */ }
    if (this.gone) return;
    // Its textures (the ground's canvases, the models' maps) up to the graphics card one at a time.
    // Uploaded in the first frame they cost it a few hundred milliseconds.
    for (const t of texturesIn(view.stage.scene)) {
      view.stage.renderer.initTexture(t);
      await pause(0);
      if (this.gone) return;
    }
    this.cs = view;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    await all;
    // Measure the live camera before spending idle time on collision and room furniture.
    // The game can finish the same generator behind its loading screen when the menu is busy.
    while (this.liveFrames < 12 && !this.held && !this.gone) await pause(200);
    const scene = view.stage.scene;
    while (!this.whole) {
      await idle();
      if (this.gone || this.held) return;
      const n = scene.children.length;
      const step = build.next();
      if (step.done) this.whole = step.value;
      // What that piece put in view (the card tables outside the rooms, say) is kept out of the
      // frames until its shaders are compiled the same way: compiled mid-frame, they held the
      // page up for up to a few seconds.
      if (scene.children.length > n) await this.compileAside(view, scene.children.slice(n));
      if (this.gone) return;
    }
    this.finish = null;
  }

  /** Objects out of the scene while their shaders compile (compileAside). */
  private aside: THREE.Object3D[] = [];

  private async compileAside(view: CityView, objs: THREE.Object3D[]): Promise<void> {
    const scene = view.stage.scene, holder = new THREE.Scene();
    this.aside = objs;
    for (const o of objs) holder.add(o);
    try { await view.stage.renderer.compileAsync(holder, view.stage.camera, scene); } catch { /* compiles on first draw */ }
    this.putBack(scene);
  }

  private putBack(scene: THREE.Scene): void {
    for (const o of this.aside) scene.add(o);
    this.aside = [];
  }

  /** The built city for the game (with its own camera from here on), and the backdrop stops. What
   *  wasn't built yet is built now; never started, the game builds its own. */
  handOver(): CityScene | undefined {
    this.gone = true;
    this.stopMotion();
    window.removeEventListener(QUALITY_CHANGED, this.applyQuality);
    cancelAnimationFrame(this.raf);
    this.veil.style.opacity = '1';
    const scene = (this.whole ?? this.cs)?.stage.scene;
    if (scene) this.putBack(scene);
    const cs = this.whole ?? this.finish?.();
    this.cs = null; this.whole = null; this.finish = null; this.stage = null;
    cs?.stage.setBackdrop(false, savedQuality() ?? 'high');
    cs?.stage.camera.up.set(0, 0, -1);
    this.snow?.remove(); this.snow = null;
    restartSeason(); // the game's snow is the server's, from its first frame
    return cs;
  }

  private frame = (now: number): void => {
    const cs = this.cs;
    if (!cs) return;
    if (document.hidden) this.last = now;
    if (document.hidden || (this.held ? now < this.nextShot : !menuFrameDue(now, this.last))) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const elapsed = (now - this.last) / 1000;
    this.last = now;
    try {
      // Don't queue another city behind a busy GPU. Poll the previous submission without
      // blocking the input thread. The painted shot can already be used for the slow pan.
      const gl = this.gpu;
      if (gl && this.fence) {
        if (gl.clientWaitSync(this.fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
          if (!this.held && now - this.submitted > 100) this.holdShot();
          this.raf = requestAnimationFrame(this.frame);
          return;
        }
        gl.deleteSync(this.fence);
        this.fence = null;
      }
      const sinceDraw = (now - this.submitted) / 1000;
      this.slowFrames = this.drawn && sinceDraw > 0.050 ? this.slowFrames + 1 : 0;
      if (!this.held && this.drawn && (this.slowFrames >= 4 || sinceDraw > 0.15)) {
        this.holdShot();
      } else {
        if (this.held) this.cut();
        else this.liveFrames++;
        this.pose(cs, Math.min(0.1, this.drawn ? sinceDraw : elapsed));
        cs.stage.render();
        this.fence = gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) ?? null;
        this.submitted = now;
        if (this.held) this.holdShot();
      }
    } catch (e) { this.fail(e); return; }
    if (!this.drawn) { this.drawn = true; performance.mark('front:city'); }
    this.raf = requestAnimationFrame(this.frame);
  };

  /** The skyline and its fade now move on the compositor until the next camera cut. */
  private holdShot(): void {
    this.held = true;
    this.motion?.cancel();
    this.fade?.cancel();
    const duration = SHOT * 1000;
    this.motion = this.canvas.animate([{ transform: 'scale(1.04) translateX(-1%)' },
      { transform: 'scale(1.10) translateX(1%)' }], { duration, fill: 'both' });
    this.fade = this.veil.animate([{ opacity: 1 }, { opacity: 0, offset: DIP / SHOT },
      { opacity: 0, offset: 1 - DIP / SHOT }, { opacity: 1 }], { duration, fill: 'both' });
    this.nextShot = performance.now() + duration;
  }

  private stopMotion(): void {
    window.removeEventListener('resize', this.invalidate);
    if (this.fence) this.gpu?.deleteSync(this.fence);
    this.fence = null;
    this.gpu = null;
    this.motion?.cancel();
    this.fade?.cancel();
  }

  /** Moves the shot on by `dt` and sets the camera, light and ground for it. */
  private pose(cs: CityView, dt: number): void {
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
    cs.ground.updateBackdrop({ x0: f.x - r, y0: f.y - r, x1: f.x + r, y1: f.y + r });
    cs.stage.fitShadow(170);
    cs.stage.setTime(this.clock, f.x, f.y);
    // The sun and seasonal scenery move slowly. Refresh immediately at a cut and periodically
    // within the shot; handOver restores per-frame shadows for traffic and the player.
    if (this.t - this.shadowAt >= 1) { cs.stage.sun.shadow.needsUpdate = true; this.shadowAt = this.t; }
    cs.meshes.uniforms.uNight.value = cs.stage.lighting.night;
    cs.water.update(dt);
    // The month's look, by the game's own hooks (game.ts frame): the trees, lawns and snow lying
    // (render/seasonLook.ts), the rinks and December's lights. In a snowy month, a fresh cover on
    // the streets and a light snow falling (front/backdropSnow.ts). The sun keeps the film's afternoon.
    const season = setSeason(this.cday, this.clock);
    const snowy = snowLiesIn(season.month, season.season);
    if (snowy && !this.snow) this.snow = new BackdropSnow(cs);
    this.snow?.update(dt, cs, f);
    updateSeason(dt, season.yearT, season.cold, this.snow?.sky.snow ?? 0, this.snow?.sky.storm ?? 0, this.snow?.offRoad ?? 0);
    cs.holiday.update(season.month, cs.stage.lighting.gloom, performance.now() / 1000, snowy);
    cs.rinks.update(season.month);
  }

  /** The next shot: an orbit round a tower, or a drift high over the streets. */
  private cut(): void {
    this.t = 0;
    this.shadowAt = -Infinity;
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
