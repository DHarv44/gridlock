// Routes server FX events to visual effects and sounds.
import { VEHICLES, WEAPONS } from '../../shared/packs';
import { FX } from '../../shared/protocol';
import type { Sound } from '../audio/sound';
import type { EntityStore } from '../net/entities';
import type { ChaseCamera } from '../render/camera';
import type { Effects } from '../render/effects';
import { eyeKick } from '../render/eyeKick';
import type { CombatFeel } from './combatFeel';

/** How peds' bodies answer melee (render/worldView.ts): an arm swinging, flinching from a blow
 *  landing from (x, y), a boot stamping. */
export interface MeleeMoves { swing(pid: number): void; flinch(pid: number, x: number, y: number): void; stomp(pid: number): void }

/** `moves`: the bodies' melee animations; `myPid`: your own ped, whose blows landing (and blows
 *  landing on you) shake the camera. */
export function routeFx(events: number[][], fx: Effects, sound: Sound, store: EntityStore, cam: ChaseCamera, moves: MeleeMoves | null = null, myPid = 0,
  muzzle: (pid: number) => { x: number; y: number; z: number } | null = () => null, feel: CombatFeel | null = null): void {
  for (const e of events) {
    switch (e[0]) {
      case FX.Shot: {
        // From the shooter's gun as it's drawn, when we can see it; else from where the server fired.
        const [, x0, y0, x1, y1, wi, hit, by] = e;
        const m = by ? muzzle(by) : null;
        fx.shot(m?.x ?? x0, m?.y ?? y0, x1, y1, wi, hit, m?.z);
        if (WEAPONS[wi]) sound.play(WEAPONS[wi].sound, x0, y0);
        // Your own shot kicks the view back against it, harder the heavier the gun (a rocket most).
        const w = WEAPONS[wi];
        if (by && by === myPid && w) {
          const k = Math.min(0.9, 0.12 + (w.projectile ? 40 : w.damage * (w.pellets ?? 1)) / 110);
          cam.kick(x1 - x0, y1 - y0, k);
          eyeKick.kick(k / 0.45); // at eye level: up and a little aside (render/eyeKick.ts)
        }
        feel?.shot(x0, y0, x1, y1, wi, hit, by);
        break;
      }
      case FX.Boom: {
        const [, x, y, r] = e;
        fx.explosion(x, y, r);
        // Shake by blast size and distance from the camera: point-blank rockets hit hard,
        // a car going up across the block is a rumble, molotovs barely register.
        const d = Math.hypot(x - cam.x, y - cam.y);
        cam.addShake(Math.min(1, r / 8) * Math.max(0, 1 - d / 140) * 0.9);
        eyeKick.blast(x, y, r);
        feel?.boom(x, y);
        // A big one close by: its fireball hangs a moment.
        if (r > 3 && d < 45) fx.slowBeat(0.6);
        sound.play(r > 3 ? 'boom' : 'splash', x, y);
        // Right by you, your ears ring: everything dull a moment, longer the closer.
        const near = Math.hypot(x - sound.listenerX, y - sound.listenerY);
        if (r > 3 && near < r * 1.5) sound.stun(1 + 2 * (1 - near / (r * 1.5)));
        break;
      }
      case FX.Blood: fx.blood(e[1], e[2]); break;
      case FX.Splash: fx.splash(e[1], e[2]); sound.play('splash', e[1], e[2]); break;
      case FX.Spark: fx.spark(e[1], e[2]); sound.play('crash', e[1], e[2]); break;
      case FX.Rain: fx.rain(e[1], e[2], e[3], e[4] / 100, e[5], e[6]); break;
      case FX.Hit: case FX.Stomp: {
        // A blow landing: its thud where it lands, the one hit rocked away from it (a stomp: the
        // boot coming down), and a jolt for you if you threw it or took it.
        const [, by, on, wi] = e;
        const victim = store.all.get(on), from = store.all.get(by);
        if (!victim) break;
        const stomp = e[0] === FX.Stomp, w = WEAPONS[wi];
        sound.play(stomp ? 'stomp' : w?.hitSound ?? w?.sound ?? 'punch', victim.x, victim.y);
        fx.impact(victim.x, victim.y, stomp ? 0.35 : 1.35);
        if (stomp) moves?.stomp(by);
        else if (from) moves?.flinch(on, from.x, from.y);
        if (on === myPid) cam.addShake(stomp ? 0.45 : 0.35);
        else if (by === myPid) { cam.addShake(stomp ? 0.28 : 0.2); eyeKick.shake(stomp ? 0.3 : 0.22); }
        feel?.blow(by, on);
        break;
      }
      case FX.Swing: case FX.Throw: case FX.Horn: {
        const ent = store.all.get(e[1]);
        if (!ent) break;
        // A blow, or a throw: the arm comes through (render/weaponPose.ts).
        if (e[0] !== FX.Horn) moves?.swing(e[1]);
        // A horn is the vehicle's own (pack field); vehicles without one stay quiet.
        const voice = e[0] === FX.Horn ? VEHICLES[ent.data[2]]?.horn : e[0] === FX.Throw ? 'throw' : 'swing';
        if (voice) sound.play(voice, ent.x, ent.y);
        break;
      }
    }
  }
}
