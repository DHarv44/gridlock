// How a fight feels from your side of it (the on-foot combat pass): your shots landing (a tick on
// the crosshair, an X on a kill, a click, the one hit flinching), shots and blows landing on you (a
// red flash and an arc toward whoever it was: hud/hurtEdge.ts; the eye-level view flinching:
// render/eyeKick.ts; a thump), the crosshair's arms opening with sustained fire and moving (the
// server's own cone, from your gun's recoil: shared/sim/recoil.ts, game/ownRecoil.ts) and its reload
// ring. Fed by game/fxRouter.ts with the server's effects, and by the game each frame.
import { PEDS, UNARMED } from '../../shared/packs';
import { untouchable } from '../../shared/kids';
import { EK, HIT, Mode, PF, type YouState } from '../../shared/protocol';
import { REGION } from '../../shared/sim/hitRegions';
import { pelletSpread } from '../../shared/sim/recoil';
import { gunStats } from '../../shared/weaponParts';
import type { Sound } from '../audio/sound';
import type { Crosshair } from '../hud/crosshair';
import { HurtEdge } from '../hud/hurtEdge';
import type { EntityStore } from '../net/entities';
import { eyeKick } from '../render/eyeKick';
import { markFoe } from './foes';
import type { OwnRecoil } from './ownRecoil';

/** A hit on you is put down to a shot, blow or blast this recent (ms). */
const BLAME_MS = 600;
/** A shot ending this near you (m) was at you. */
const AT_ME = 1.2;
/** A shot's end this near someone (m) hit them. */
const ON_THEM = 0.9;
/** Your running pace (m/s), for how far moving opens your spread (the player archetype's). */
const RUN = 6.5;

export class CombatFeel {
  readonly hurt: HurtEdge;
  private health = -1;
  private blame: { x: number; y: number; t: number } | null = null;
  /** Your ped and name (for your own shots and kills). */
  pid = 0;
  name = '';
  /** Where you are (x, y over the map). */
  private me = { x: 0, y: 0 };
  /** Flinches someone a shot or blow landed on, from (x, y): the bodies' animations (render/worldView.ts). */
  flinch: (pid: number, x: number, y: number) => void = () => {};

  constructor(root: HTMLElement, private store: EntityStore, private sound: Sound, private crosshair: Crosshair) {
    this.hurt = new HurtEdge(root);
  }

  /** A shot (FX.Shot): from (x0, y0) to (x1, y1), `hit` what it struck (HIT), `by` the shooter. */
  shot(x0: number, y0: number, x1: number, y1: number, wi: number, hit: number, by: number, victim?: number, region = REGION.none as number, damage?: number): void {
    const mine = by !== 0 && by === this.pid;
    if (hit !== HIT.flesh || (damage !== undefined && damage <= 0)) return;
    const on = victim ?? this.pedAt(x1, y1);
    if (!mine && (victim !== undefined ? on === this.pid : Math.hypot(x1 - this.me.x, y1 - this.me.y) < AT_ME)) {
      this.blamed(x0, y0); markFoe(by); return;
    }
    if (on) this.flinch(on, x0, y0);
    if (mine) this.landed(region === REGION.head);
  }

  /** A blow landing (FX.Hit / FX.Stomp): `by` on `on`. */
  blow(by: number, on: number): void {
    if (on === this.pid) {
      const from = this.store.all.get(by);
      if (from) this.blamed(from.x, from.y);
      markFoe(by);
    } else if (by === this.pid) this.landed();
  }

  /** Something blew up at (x, y): to blame if you're hurt in a moment. */
  boom(x: number, y: number): void { this.blamed(x, y); }

  /** A kill notice: yours ("<you> took out ...", "<you> killed ...", "<you> downed ..."): the X. */
  notice(text: string): void {
    if (!this.name || !text.startsWith(this.name + ' ')) return;
    if (!/^ (took out|killed|downed) /.test(text.slice(this.name.length))) return;
    this.crosshair.hit(true);
    this.sound.play('killmark');
  }

  /** Every frame: `me` where you are; `facing` the eye-level view's way, or null from above;
   *  `speed` how fast you're moving; `aimed` Aim held; `recoil` your gun's. Returns whether a
   *  weapon's out (not fists) and a gun at that. */
  frame(dt: number, you: YouState | null, me: { x: number; y: number } | null, facing: number | null, speed: number, aimed: boolean, recoil: OwnRecoil): { weapon: boolean; gun: boolean } {
    if (me) { this.me.x = me.x; this.me.y = me.y; eyeKick.at.x = me.x; eyeKick.at.y = me.y; }
    this.hurt.update(dt, me, facing);
    const held = you?.w[you.wi];
    const weapon = !!held && held[0] !== UNARMED && you!.mode === Mode.Foot;
    const spec = weapon ? gunStats(held![0], held!.slice(4)) : null;
    const gun = !!spec && spec.kind !== 'melee';
    if (spec && gun) {
      // A shotgun's pellets spread around where the shot goes: the arms open to the two together.
      this.crosshair.spread(spec.kind === 'hitscan' ? recoil.cone(spec, speed, RUN, aimed) + pelletSpread(spec) : spec.spread);
      this.crosshair.reloading(you!.rl > 0 && spec.reload > 0 ? 1 - you!.rl / spec.reload : -1);
    } else this.crosshair.reloading(-1);
    this.took(you, facing);
    return { weapon, gun };
  }

  /** Health and armor gone down since last frame: a hit taken. */
  private took(you: YouState | null, facing: number | null): void {
    const health = you && you.mode !== Mode.Dead ? you.hp + you.ar : -1;
    const lost = this.health - health;
    this.health = health;
    if (health < 0 || lost < 1) return;
    const b = this.blame && performance.now() - this.blame.t < BLAME_MS ? this.blame : null;
    this.hurt.took(lost, b);
    this.sound.play('hurt');
    if (b && facing !== null) eyeKick.flinch(Math.sin(Math.atan2(b.y - this.me.y, b.x - this.me.x) - facing), 0.4 + lost / 40);
    else if (facing !== null) eyeKick.flinch(0, 0.4 + lost / 40);
  }

  private blamed(x: number, y: number): void { this.blame = { x, y, t: performance.now() }; }

  private landed(head = false): void {
    this.crosshair.hit(false, head);
    this.sound.play('hitmark');
  }

  /** Whoever's standing where a shot ended. */
  private pedAt(x: number, y: number): number {
    let best = 0, bd = ON_THEM;
    for (const e of this.store.all.values()) {
      if (e.kind !== EK.Ped || e.data[6] & PF.dead || untouchable(PEDS[e.data[2]])) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bd) { bd = d; best = e.id; }
    }
    return best;
  }
}
