// Your own gun's recoil at eye level (the gunplay pass, shared/sim/recoil.ts): each shot you fire climbs
// your view (and drifts it a little aside, mostly the same way each time), which settles back at the
// gun's own rate. The aim's taken from the view (game/freeAim.ts), so the shot after goes where the
// view's climbed to and the crosshair stays true; pull down against it and you hold it on. Your shots
// are counted here as the server fires them (server combat/fire.ts tryFire), not waiting a round trip
// for its word, so the climb comes with the shot. The cone's heat opens the crosshair (game/combatFeel.ts).
import { shelterBlocksFire, type CoverState } from '../../shared/sim/coverIntent';
import { equipTime, ACTION } from '../../shared/sim/weaponAction';
import { WEAPONS } from '../../shared/packs';
import { BTN, Mode, type YouState } from '../../shared/protocol';
import { newRecoil, type Recoil, recoilCool, recoilOf, recoilShot, spreadCone } from '../../shared/sim/recoil';
import { type GunStats, gunStats } from '../../shared/weaponParts';


export class OwnRecoil {
  readonly r: Recoil = newRecoil();
  private cd = 0;
  private prevFire = false;
  /** The weapon in hand (`wi:index`), and its rounds: the server's count, then the shots counted since. */
  private key = '';
  private clip = 0;
  private seen = -1;
  private spec: GunStats | null = null;

  /** Each tick, with the input just sent: `you`; `buttons` the tick's; `eye` aiming freely at eye level
   *  (the server then leaves your recoil to your view). Counts a shot when the server would fire one. */
  tick(dt: number, you: YouState, buttons: number, eye: boolean, cover: CoverState = you.cv ?? 0): void {
    const held = you.mode === Mode.Foot ? you.w[you.wi] : undefined;
    const key = held ? `${you.wi}:${held[0]}` : '';
    if (key !== this.key) {
      this.key = key; this.seen = -1;
      if (held && WEAPONS[held[0]]) this.cd = Math.max(this.cd, equipTime(gunStats(held[0], held.slice(4))));
      this.spec = held && WEAPONS[held[0]] ? gunStats(held[0], held.slice(4)) : null;
    }
    this.cd = Math.max(0, this.cd - dt);
    // The server's count of rounds in the magazine: a fresh one's in (more than before), or it's caught up.
    if (held && held[2] !== this.seen) { if (held[2] > this.seen) this.clip = held[2]; else this.clip = Math.min(this.clip, held[2]); this.seen = held[2]; }
    const fire = !!(buttons & BTN.fire), prev = this.prevFire;
    this.prevFire = fire;
    const spec = this.spec;
    // A simultaneous fresh trigger press takes priority over an early nonempty reload, as on the server.
    const startsReload = !!(buttons & BTN.reload) && !you.wa && you.rl <= 0 && !!spec && !!held
      && held[1] > 0 && this.clip < spec.clip && !(fire && !prev && this.clip > 0);
    if (shelterBlocksFire(cover, buttons) || !eye || !fire || !spec || spec.kind !== 'hitscan' || this.cd > 0 || startsReload || you.wa?.[0] === ACTION.equip || (you.rl > 0 && !(you.wa?.[0] === ACTION.reload && fire && !prev && this.clip > 0))) return;
    if (!spec.auto && prev) return;
    if (spec.clip > 0 && this.clip <= 0) return;
    if (spec.clip > 0) this.clip--;
    this.cd = 1 / spec.rate;
    recoilShot(this.r, recoilOf(spec), spec.rate, Math.random() * 2 - 1);
  }

  /** Every frame: the climb settles back. */
  frame(dt: number): void {
    recoilCool(this.r, this.spec ? recoilOf(this.spec) : { kick: 0, drift: 0, recover: 1, cone: 0, bloom: 0, move: 1, hip: 1 }, dt);
  }

  /** The crosshair's cone (rad) with the gun in hand: `speed` how fast you're moving (m/s), `run` your
   *  running pace, `aimed` Aim held. */
  cone(spec: GunStats, speed: number, run: number, aimed: boolean): number {
    return spreadCone(this.r, recoilOf(spec), speed, run, aimed);
  }
}
