// A melee blow landing, made to feel heavy (docs/PLAN.md O, C4): the thud, an impact flash sized to
// the weapon, the one hit rocked away harder the heavier the blow, a hit pause (both bodies hang a
// beat) when you threw it or took it, and a combo's finisher (the server's FX.Hit `finisher` flag:
// the blow that floors them) bigger again.
import { WEAPONS } from '../../shared/packs';
import type { Sound } from '../audio/sound';
import type { ViewEntity } from '../net/entities';
import type { ChaseCamera } from '../render/camera';
import type { Effects } from '../render/effects';
import { eyeKick } from '../render/eyeKick';
import type { MeleeMoves } from './fxRouter';

/** The hit pause (s), and a finisher's. */
const PAUSE = 0.065, FINISH_PAUSE = 0.11;
/** A blow's flinch, as a share of a punch's, grows with its knockback up to this. */
const FLINCH_MAX = 1.9;

export function meleeHit(victim: ViewEntity, from: ViewEntity | undefined, by: number, on: number, wi: number, finisher: boolean,
  fx: Effects, sound: Sound, cam: ChaseCamera, moves: MeleeMoves | null, myPid: number): void {
  const w = WEAPONS[wi];
  sound.play(w?.hitSound ?? w?.sound ?? 'punch', victim.x, victim.y);
  // Heavier weapons knock harder (a bat more than a knife), a finisher hardest.
  const heft = Math.min(FLINCH_MAX, 0.9 + (w?.knockback ?? 3) / 8 + (w?.stagger ?? 0.3));
  fx.impact(victim.x, victim.y, 1.35);
  if (finisher) fx.impact(victim.x, victim.y, 1.1);
  if (from) moves?.flinch(on, from.x, from.y, finisher ? FLINCH_MAX * 1.2 : heft);
  const mine = on === myPid || by === myPid;
  if (mine) {
    const pause = finisher ? FINISH_PAUSE : PAUSE;
    moves?.hold(by, pause); moves?.hold(on, pause);
    fx.slowBeat(pause * 2);
  }
  if (on === myPid) cam.addShake(finisher ? 0.55 : 0.35);
  else if (by === myPid) { cam.addShake(finisher ? 0.4 : 0.22); eyeKick.shake(finisher ? 0.4 : 0.22); }
}
