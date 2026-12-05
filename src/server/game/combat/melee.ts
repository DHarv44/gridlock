// A melee blow (combat/fire.ts fires it): the nearest person in the weapon's arc takes it, reeling
// back; three in a row is a finisher that floors them; someone lying in front of fists gets a boot.
import { angleDiff } from '../../../shared/math';
import { WEAPONS, type WeaponSpec } from '../../../shared/packs';
import { FX } from '../../../shared/protocol';
import type { Ped } from '../entities';
import type { World } from '../world';
import { damagePed, damageVehicle } from './damage';
import { rayVehicle } from './fire';

/** Blows on the same person closer together than this (s) count toward a combo. */
const COMBO_GAP = 1.5;
/** Stomped on, someone down stays down at least this long (s) more. */
const STOMP_HOLD = 0.7;
/** A blow's reel on someone not a player, as a share of the weapon's `stagger`; a combo's finisher
 *  (its third blow): the shove and the damage, as shares of a blow's. */
const REEL = 1.5, FINISH_PUSH = 1.8, FINISH_DAMAGE = 1.5;

export function melee(w: World, p: Ped, spec: WeaponSpec, aim: number): void {
  let best: Ped | null = null, bestD = Infinity;
  w.pedsNear(p.body.x, p.body.y, spec.range + 0.5, (o) => {
    if (o === p || o.dead) return;
    const d = Math.hypot(o.body.x - p.body.x, o.body.y - p.body.y);
    const ang = Math.atan2(o.body.y - p.body.y, o.body.x - p.body.x);
    if (Math.abs(angleDiff(aim, ang)) > spec.spread || d >= bestD) return;
    best = o; bestD = d;
  });
  const target = best as Ped | null;
  // Someone lying in front of you (fists): a boot comes down on them instead of a punch.
  if (target && target.down > 0 && spec.stomp) {
    target.down = Math.max(target.down, STOMP_HOLD);
    w.emit(FX.Stomp, p.id, target.id);
    damagePed(w, target, spec.stomp, p.id, { melee: true });
    return;
  }
  w.emit(FX.Swing, p.id);
  if (target) {
    const o = target;
    // Three in a row on the same person is a finisher: it floors them, harder and further.
    const c = p.combo && p.combo.target === o.id && w.time - p.combo.t < COMBO_GAP ? p.combo : { target: o.id, hits: 0, t: 0 };
    c.hits++; c.t = w.time;
    p.combo = c;
    const finisher = c.hits >= 3;
    // The blow lands: a shove they reel from (no control while they slide), long enough for the
    // next blow to land before they hit back, and a thud.
    const push = (spec.knockback ?? 3) * (finisher ? FINISH_PUSH : 1);
    o.body.vx = Math.cos(aim) * push; o.body.vy = Math.sin(aim) * push;
    // (A player reels as long as ever: a crowd with knives mustn't hold you helpless.)
    o.stagger = Math.max(o.stagger ?? 0, (spec.stagger ?? 0.3) * (o.player ? 1 : REEL));
    // Heavy weapons can floor them on their own (players only to the big ones, and rarely).
    const heavy = o.player ? spec.damage >= 40 && w.rng.chance(0.35) : spec.damage > 30 || w.rng.chance(0.15);
    if (finisher || heavy) { o.down = Math.max(o.down, 1.0); c.hits = 0; }
    w.emit(FX.Hit, p.id, o.id, WEAPONS.indexOf(spec), finisher ? 1 : 0);
    damagePed(w, o, spec.damage * (finisher ? FINISH_DAMAGE : 1), p.id, { melee: true });
    return;
  }
  w.vehiclesNear(p.body.x, p.body.y, spec.range + 3, (v) => {
    if (v.id === p.vehicle) return;
    const hit = rayVehicle(p.body.x, p.body.y, Math.cos(aim) * (spec.range + 0.5), Math.sin(aim) * (spec.range + 0.5), v);
    if (hit !== null) damageVehicle(w, v, spec.damage * spec.vehicleMul, p.id, p.body);
  });
}
