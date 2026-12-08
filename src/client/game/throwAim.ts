// Aiming a throw (grenades, molotovs, dynamite) on foot: hold the trigger to aim, let go to throw
// (server combat/throwing.ts). How far: at eye level (chase and first person) the camera's pitch,
// looking down for a short lob and up for the full range; in the top view the cursor's distance
// from you (on a controller, how far the right stick's pushed). The distance goes to the server in
// the input's gas slot (game.ts tick; server systems/players.ts). While you aim (or hold Aim) the
// path and where it'll go off are drawn (render/throwPreview.ts), a fused one's fuse running down
// from when you began.
import type * as THREE from 'three';
import { WEAPONS } from '../../shared/packs';
import { Mode, type YouState } from '../../shared/protocol';
import { flightWorld } from '../../shared/sim/flightTrace';
import { viewShotTargets } from './shotTargets';
import type { EntityStore } from '../net/entities';
import { MIN_THROW } from '../../shared/sim/lob';
import type { StaticWorld } from '../../shared/world/collision';
import { groundAt } from '../../shared/world/terrain';
import type { ChaseCamera } from '../render/camera';
import { ThrowPreview } from '../render/throwPreview';
import type { OwnState } from '../render/worldView';
import type { Input } from './input';
import type { ViewMode } from './viewMode';

/** At eye level, looking this far down (rad; input.fpPitch, + is down) is the shortest throw, this
 *  far up the longest. */
const PITCH_NEAR = 0.6, PITCH_FAR = -0.2;
/** A controller's right stick, top-down: pushed less than this, no distance asked (the server's
 *  usual); fully, the whole range. */
const STICK_DEAD = 0.25;
/** Seconds to draw the arm all the way back. */
const WIND_S = 0.3;
/** Let go, how long the arm waits drawn back for the server's throw (its swing then takes over). */
const HOLD_S = 0.25;

export class ThrowAim {
  /** How far you're aiming to throw (m; 0: none asked). */
  distance = 0;
  /** The same as a share of the weapon's range, as the input carries it (every slot's within -1..1). */
  share = 0;
  /** How far the arm's drawn back (0..1) while a throw's held ready: the first-person arm
   *  (render/fpWeapon.ts windUp) pulls back over WIND_S, and drops when it's gone off in your hand. */
  windUp = 0;
  private since = -1;
  private snapshot: YouState | null = null;
  private confirmed = 0;
  private confirmedAt = 0;
  private wasCooking = false;
  private spent = false;
  private letGo = -Infinity;
  private preview: ThrowPreview;

  constructor(scene: THREE.Scene, private statics: StaticWorld, private store: EntityStore) {
    this.preview = new ThrowPreview(scene);
  }

  /** Each frame. `aim`: the way you face (rad); `upstairs`: on a floor over the street (no preview). */
  frame(you: YouState | null, own: OwnState | null, view: ViewMode, input: Input, cam: ChaseCamera, aim: number, upstairs: boolean): void {
    const held = you?.w[you.wi];
    const spec = held ? WEAPONS[held[0]] : undefined;
    const on = !!you && !!own && you.mode === Mode.Foot && spec?.kind === 'thrown' && !!spec.projectile?.arc;
    input.throwing = on;
    if (!on || !spec || !own) { this.wasCooking = this.spent = false; this.since = -1; this.distance = this.share = this.windUp = 0; this.preview.hide(); return; }
    const firing = input.held('fire');
    if (!firing) this.spent = false;
    // The fuse starts when the trigger goes down with one in hand (as the server starts it).
    if (firing && this.since < 0 && !you!.wa && (held![2] ?? 0) > 0) this.since = performance.now();
    if (!firing && this.since >= 0) this.letGo = performance.now();
    if (!firing) this.since = -1;
    this.distance = this.ask(view, input, cam, own, spec.range);
    this.share = Math.round((this.distance / spec.range) * 1000) / 1000;
    const p = spec.projectile!, fuse = p.fuse ?? 0;
    if (you !== this.snapshot) {
      const cooking = you!.cook?.[0] === you!.wi;
      if (this.wasCooking && !cooking && firing) this.spent = true;
      this.wasCooking = cooking; this.snapshot = you;
      this.confirmed = cooking ? you!.cook![1] : 0; this.confirmedAt = performance.now();
    }
    const gone = you!.cook ? this.confirmed + Math.max(0, (performance.now() - this.confirmedAt) / 1000) : 0;
    // Let go, the arm stays back a moment till the server's throw comes and fpWeapon's swing takes over.
    if (this.since >= 0) this.windUp = this.spent || fuse && gone >= fuse ? 0 : Math.min(1, gone / WIND_S);
    else if (performance.now() - this.letGo > HOLD_S * 1000) this.windUp = 0;
    if (!(firing || input.aimingNow) || upstairs) { this.preview.hide(); return; }
    // Held past its fuse it's gone off in your hand: nothing to aim till you let go.
    if (this.spent || fuse && gone >= fuse || you!.wa) { this.preview.hide(); return; }
    const targets = viewShotTargets(this.store, this.statics, own.pid);
    this.preview.show({
      x: own.x, y: own.y, alt: own.alt, pose: own.pose, angle: aim, dist: this.share * spec.range, range: spec.range, radius: p.radius, dot: view === 'top' ? 0.5 : 0.22,
      breaks: !!p.fire, fuse, left: Math.max(0, fuse - gone),
    }, flightWorld(this.statics, () => targets), own);
  }

  private ask(view: ViewMode, input: Input, cam: ChaseCamera, own: OwnState, range: number): number {
    const span = range - MIN_THROW;
    if (view !== 'top') {
      const k = (PITCH_NEAR - input.fpPitch) / (PITCH_NEAR - PITCH_FAR);
      return MIN_THROW + span * Math.max(0, Math.min(1, k));
    }
    if (input.mouseActive) {
      const at = cam.screenToWorld(input.mouseX, input.mouseY, groundAt(own.x, own.y));
      return Math.max(MIN_THROW, Math.min(range, Math.hypot(at.x - own.x, at.y - own.y)));
    }
    const push = Math.hypot(input.pad.rx, input.pad.ry);
    return push < STICK_DEAD ? 0 : MIN_THROW + span * Math.min(1, (push - STICK_DEAD) / (0.95 - STICK_DEAD));
  }
}
