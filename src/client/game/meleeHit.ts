// A melee blow landing, made to feel heavy (docs/PLAN.md O, C4): the thud, an impact flash sized to
// the weapon, the one hit rocked by how hard it landed (the server's reaction: a flinch, a stagger
// they stumble back from, or knocked down: shared/meleeSwing.ts), and a hit pause (both bodies hang a
// beat), seen by everyone watching. Whoever threw it or took it also gets the camera jolt and the
// world's slow beat; a heavy swing or a combo's finisher bigger again. One turned aside by a guard
// (REACT.blocked) is a knock: the attacker thrown back off it, no slow beat.
import { GUARD, REACT } from '../../shared/meleeSwing';
import { WEAPONS } from '../../shared/packs';
import type { Sound } from '../audio/sound';
import type { ViewEntity } from '../net/entities';
import type { ChaseCamera } from '../render/camera';
import type { Effects } from '../render/effects';
import { eyeKick } from '../render/eyeKick';
import type { MeleeMoves } from './fxRouter';

/** The hit pause (s), and a heavy blow's (a heavy swing, a finisher, one that floors them). */
const PAUSE = 0.065, HEAVY_PAUSE = 0.12;
/** A blow's flinch, as a share of a punch's, grows with its knockback up to this. */
const FLINCH_MAX = 1.9;
/** How long a stagger rocks them (s): stumbling back from it, longer than a flinch. */
const STAGGER_S = 0.55;

export function meleeHit(victim: ViewEntity, from: ViewEntity | undefined, by: number, on: number, wi: number, finisher: boolean,
  react: number, heavy: boolean, fx: Effects, sound: Sound, cam: ChaseCamera, moves: MeleeMoves | null, myPid: number): void {
  const w = WEAPONS[wi];
  sound.play(w?.hitSound ?? w?.sound ?? 'punch', victim.x, victim.y);
  if (react === REACT.blocked) { blocked(victim, from, by, on, fx, cam, moves, myPid); return; }
  const big = heavy || finisher || react === REACT.down;
  // Heavier weapons knock harder (a bat more than a knife), a stagger more, floored most.
  const heft = Math.min(FLINCH_MAX, 0.9 + (w?.knockback ?? 3) / 8 + (w?.stagger ?? 0.3));
  fx.impact(victim.x, victim.y, 1.35);
  if (big) fx.impact(victim.x, victim.y, 1.1);
  if (from) {
    if (react === REACT.flinch) moves?.flinch(on, from.x, from.y, heft * 0.7);
    else moves?.flinch(on, from.x, from.y, big ? FLINCH_MAX * 1.2 : FLINCH_MAX, STAGGER_S);
  }
  // The pause is for everyone in sight: the blow and the one it landed on hang together.
  const pause = big ? HEAVY_PAUSE : PAUSE;
  moves?.hold(by, pause); moves?.hold(on, pause);
  const kick = big ? 1.6 : 1;
  if (on === myPid) { fx.slowBeat(pause * 2); cam.addShake(0.35 * kick); }
  else if (by === myPid) { fx.slowBeat(pause * 2); cam.addShake(0.22 * kick); eyeKick.shake(0.22 * kick); }
}

/** A blow turned aside by a guard: a smaller flash where they met, the guard giving a little, the
 *  attacker knocked back off it (the server's recoil, GUARD.recoil), a shorter pause, no slow beat. */
function blocked(victim: ViewEntity, from: ViewEntity | undefined, by: number, on: number, fx: Effects, cam: ChaseCamera,
  moves: MeleeMoves | null, myPid: number): void {
  if (from) {
    fx.impact((victim.x + from.x) / 2, (victim.y + from.y) / 2, 0.8);
    moves?.flinch(on, from.x, from.y, 0.45);
    moves?.flinch(by, victim.x, victim.y, 1.2, GUARD.recoil);
  }
  moves?.hold(by, PAUSE); moves?.hold(on, PAUSE);
  if (on === myPid) cam.addShake(0.15);
  else if (by === myPid) { cam.addShake(0.2); eyeKick.shake(0.25); }
}
