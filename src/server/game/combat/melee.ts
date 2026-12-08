// A melee blow (combat/fire.ts starts it): wound up, swept through the weapon's arc, recovered from
// (shared/meleeSwing.ts times each). It lands on whoever the arc passes through within its reach, in
// the order it reaches them, never through a wall; a bat or a pipe carries on into the next, a fist
// or a blade stops at the first. Holding the trigger through the wind-up makes it a heavy swing.
// Three in a row on the same person is a finisher; someone lying in front of fists gets a boot.
// A blow that lands first rocks the other out of their own wind-up.
import { angleDiff } from '../../../shared/math';
import { GUARD, HEAVY, HEAVY_HOLD, REACT, reactionOf, swingOf, swingPhase, swingTimes } from '../../../shared/meleeSwing';
import { WEAPONS, type WeaponSpec } from '../../../shared/packs';
import { FX } from '../../../shared/protocol';
import { MOVE } from '../../../shared/sim/parkour';
import type { Ped, HeldWeapon } from '../entities';
import type { World } from '../world';
import { damagePed, damageVehicle, protectedPlayer } from './damage';
import { meleeOrigin, meleeCenter, meleeClear } from './meleeContact';
import { wallHit } from '../../../shared/sim/aimRay';
import { traceShot } from '../../../shared/sim/combatTrace';
import { shotTargets } from './shotTargets';
import { dodging, guarding, meetGuard, softLock } from './meleeGuard';
import { untouchable } from '../../../shared/kids';

/** A swing under way on a ped. `dir`: the way it's aimed (locked once the arc starts); `side`: 1, or
 *  -1 mirrored (fists alternate); `k`: how far through the arc it's swept; `hit`: who it's landed on;
 *  `stopped`: it's met someone it doesn't carry through (or a car), and sweeps no further. */
export interface SwingState { owner: HeldWeapon; wi: number; t0: number; heavy: boolean; decided: boolean; wantHeavy: boolean; dir: number; side: number; k: number; hit: number[]; car: boolean; stopped: boolean }

/** Blows on the same person closer together than this (s) count toward a combo. */
const COMBO_GAP = 1.5;
/** Stomped on, someone down stays down at least this long (s) more. */
const STOMP_HOLD = 0.7;
/** A blow's reel on someone not a player, as a share of the weapon's `stagger`; a combo's finisher
 *  (its third blow): the shove and the damage, as shares of a blow's. */
const REEL = 1.5, FINISH_PUSH = 1.8, FINISH_DAMAGE = 1.5;
/** A body's half-width (m): the arc reaches anyone whose side it touches. */
const BODY_R = 0.3;
/** Anyone carried through after the first takes this share of the damage. */
const CLEAVE = 0.6;
/** How long a flinch holds someone (s): enough to knock them out of a wind-up. */
const FLINCH = 0.12;
/** How fast you move while swinging, as a share of your pace: winding up (light, heavy), through the
 *  arc, and recovering. */
const PACE = { windUp: 0.75, heavyWindUp: 0.45, active: 0.5, recovery: 0.65 } as const;

/** Starts a blow with weapon `wi` (`spec`: as held): a stomp on someone lying in front of fists, else the swing. */
export function melee(w: World, p: Ped, spec: WeaponSpec, aim: number, wi: number): void {
  if (p.vehicle || p.dead || p.down > 0) return;
  const s = swingOf(WEAPONS[wi]);
  // Someone lying in front of you (fists): a boot comes down on them instead of a punch.
  if (spec.stomp) {
    const down = nearestDown(w, p, s.reach, aim);
    if (down) {
      down.down = Math.max(down.down, STOMP_HOLD);
      w.emit(FX.Stomp, p.id, down.id);
      damagePed(w, down, spec.stomp, p.id, { melee: true, weapon: wi });
      p.fireCd = s.windUp + s.active + s.recovery;
      return;
    }
  }
  // Fists throw one hand then the other; a weapon swings from the same side each time.
  const side = spec.hold === 'fist' ? -(p.lastSide ?? -1) : 1;
  p.lastSide = side;
  // An NPC's heavy swing is its own choice (ai/tasks.ts sets `heavyWish`), not a held trigger.
  p.swing = { owner: p.weapons[p.wi], wi, t0: w.time, heavy: false, decided: false, wantHeavy: !!p.heavyWish, dir: p.player ? softLock(w, p, aim, s.reach) : aim, side, k: 0, hit: [], car: false, stopped: false };
  emitSwing(w, p, wi, false, 0);
}

/** The swing for everyone to see: [3, ped, weapon, heavy, wind-up, active, recovery (ms, from now), side]. */
function emitSwing(w: World, p: Ped, wi: number, heavy: boolean, at: number): void {
  const t = swingTimes(swingOf(WEAPONS[wi]), heavy);
  w.emit(FX.Swing, p.id, wi, heavy ? 1 : 0, Math.round(Math.max(0, t.windUp - at) * 1000), Math.round(t.active * 1000), Math.round(t.recovery * 1000), p.swing?.side ?? 1);
}

/** Moves a swing on: true while it's still under way (nothing else fires till it's done). */
export function stepSwing(w: World, p: Ped): boolean {
  const sw = p.swing;
  if (!sw) return false;
  const spec = WEAPONS[sw.wi], s = swingOf(spec);
  const at = w.time - sw.t0;
  // Rocked, floored or killed before the blow's under way: it never comes. A dodge gives it up.
  if (p.vehicle || sw.owner !== p.weapons[p.wi] || p.dead || p.down > 0 || ((p.stagger ?? 0) > 0 && at < swingTimes(s, sw.heavy).windUp) || p.weapons[p.wi]?.w !== sw.wi || p.move?.k === MOVE.dodge) {
    p.swing = undefined;
    return false;
  }
  // Light or heavy: still holding the trigger a moment in, it's wound up further.
  if (!sw.decided && at >= Math.min(HEAVY_HOLD, s.windUp * 0.85)) {
    sw.decided = true;
    if (p.player ? p.trigger : sw.wantHeavy) { sw.heavy = true; emitSwing(w, p, sw.wi, true, at); }
  }
  const t = swingTimes(s, sw.heavy), ph = swingPhase(t, at);
  // Turning into it while winding up (a player's onto whoever's nearest ahead); once it's coming
  // through, it goes where it was aimed.
  if (ph.phase === 'windUp') sw.dir = p.player ? softLock(w, p, p.aim, s.reach) : p.aim;
  if (ph.phase === 'active' || (ph.phase !== 'windUp' && sw.k < 1)) sweep(w, p, spec, sw, ph.phase === 'active' ? ph.k : 1);
  if (ph.phase === 'done') { p.swing = undefined; return false; }
  return true;
}

/** The arc's angle at `k` through it, from the aim (+ to the left). */
function arcAt(spec: WeaponSpec, sw: SwingState, k: number): number {
  const s = swingOf(spec), wide = sw.heavy ? HEAVY.arc : 1;
  return sw.side * (s.arc[0] + (s.arc[1] - s.arc[0]) * k) * wide;
}

/** The arc from where it was to `k`: everyone it passes through in reach, nearest the start first. */
function sweep(w: World, p: Ped, spec: WeaponSpec, sw: SwingState, k: number): void {
  if (sw.stopped) { sw.k = k; return; }
  const s = swingOf(spec), reach = s.reach + (sw.heavy ? HEAVY.reach : 0);
  const a0 = arcAt(spec, sw, sw.k), a1 = arcAt(spec, sw, k);
  const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
  const found: { o: Ped; along: number }[] = [];
  w.pedsNear(p.body.x, p.body.y, reach + BODY_R + 1.5, (o) => {
    if (o === p || o.dead || untouchable(o.spec) || (o.vehicle && o.vehicle === p.vehicle) || protectedPlayer(w, o, p.id) || sw.hit.includes(o.id) || dodging(o)) return;
    const at = meleeCenter(w, o), from = meleeOrigin(w, p);
    const dx = at.x - from.x, dy = at.y - from.y, d = Math.hypot(dx, dy);
    if (d - BODY_R > reach || Math.abs(o.body.alt - p.body.alt) > 1.2) return;
    const rel = angleDiff(sw.dir, Math.atan2(dy, dx)), tol = Math.atan2(BODY_R, Math.max(d, BODY_R));
    // Pressed up against you, anyone in front's in the way of it.
    const close = d < 0.55 && Math.abs(rel) < Math.PI / 2;
    if (!close && (rel + tol < lo || rel - tol > hi)) return;
    if (!meleeClear(w, p, o)) return;
    found.push({ o, along: Math.abs(rel - a0) });
  });
  found.sort((a, b) => a.along - b.along);
  for (const { o } of found) {
    landBlow(w, p, o, spec, sw, sw.hit.length === 0);
    sw.hit.push(o.id);
    if (!s.cleave) { sw.stopped = true; break; }
  }
  // A car in the way, where it comes through the middle (once a swing).
  if (!sw.stopped && !sw.car && lo <= 0 && hi >= 0) {
    sw.car = true;
    const from = meleeOrigin(w, p), dx = Math.cos(sw.dir) * reach, dy = Math.sin(sw.dir) * reach;
    const r = { ...from, dx, dy, dz: 0 };
    const hit = traceShot(r, wallHit(w.statics, r.x, r.y, r.z, dx, dy, 0),
      shotTargets(w, p, r.x, r.y, dx, dy, p.vehicle).filter(t => t.kind === 'vehicle'));
    const v = hit.kind === 'vehicle' ? w.vehicles.get(hit.id) : undefined;
    if (v) { damageVehicle(w, v, spec.damage * spec.vehicleMul * (sw.heavy ? HEAVY.damage : 1), p.id, p.body); sw.stopped = true; }
  }
  sw.k = k;
}

/** The blow lands on `o`: the damage, the shove and how it rocks them (a flinch, a stagger, a knockdown). */
function landBlow(w: World, p: Ped, o: Ped, spec: WeaponSpec, sw: SwingState, first: boolean): void {
  const s = swingOf(spec);
  const away = Math.atan2(o.body.y - p.body.y, o.body.x - p.body.x);
  // Into a guard: a light blow's turned aside (a chip of it gets through, and you're thrown back a
  // beat); a heavy one breaks the guard and staggers them, for less than it would have.
  const guard = meetGuard(w, o, p, sw.heavy);
  if (guard === 'block') {
    o.body.vx = Math.cos(away); o.body.vy = Math.sin(away);
    p.stagger = Math.max(p.stagger ?? 0, GUARD.recoil);
    w.emit(FX.Hit, p.id, o.id, sw.wi, 0, REACT.blocked, 0);
    damagePed(w, o, spec.damage * GUARD.chip * (first ? 1 : CLEAVE), p.id, { melee: true, weapon: sw.wi });
    return;
  }
  // Three in a row on the same person is a finisher: it floors them, harder and further.
  const c = p.combo && p.combo.target === o.id && w.time - p.combo.t < COMBO_GAP ? p.combo : { target: o.id, hits: 0, t: 0 };
  c.hits++; c.t = w.time;
  p.combo = c;
  const finisher = c.hits >= 3 && guard === 'none';
  const react = guard === 'break' ? REACT.stagger : reactionOf(s, sw.heavy, finisher);
  // Shoved away from you, harder the more it rocks them.
  const push = (spec.knockback ?? 3) * (react === REACT.down ? FINISH_PUSH : react === REACT.stagger ? 1 : 0.5);
  o.body.vx = Math.cos(away) * push; o.body.vy = Math.sin(away) * push;
  // (A player reels as long as ever: a crowd with knives mustn't hold you helpless.)
  const reel = react === REACT.flinch ? FLINCH : (spec.stagger ?? 0.3) * (o.player ? 1 : REEL);
  o.stagger = Math.max(o.stagger ?? 0, reel);
  if (react === REACT.down) { o.down = Math.max(o.down, sw.heavy ? 1.4 : 1.0); c.hits = 0; }
  w.emit(FX.Hit, p.id, o.id, sw.wi, finisher ? 1 : 0, react, sw.heavy ? 1 : 0);
  damagePed(w, o, spec.damage * (sw.heavy ? HEAVY.damage : 1) * (finisher ? FINISH_DAMAGE : 1) * (first ? 1 : CLEAVE) * (guard === 'break' ? GUARD.breakDamage : 1), p.id, { melee: true, weapon: sw.wi });
}

/** Someone lying within reach in front (for a stomp). */
function nearestDown(w: World, p: Ped, reach: number, aim: number): Ped | null {
  let best: Ped | null = null, bd = Infinity;
  w.pedsNear(p.body.x, p.body.y, reach + BODY_R, (o) => {
    if (o === p || o.dead || o.down <= 0 || untouchable(o.spec) || protectedPlayer(w, o, p.id) || !meleeClear(w, p, o, true)) return;
    const d = Math.hypot(o.body.x - p.body.x, o.body.y - p.body.y);
    if (d >= bd || Math.abs(angleDiff(aim, Math.atan2(o.body.y - p.body.y, o.body.x - p.body.x))) > 0.9) return;
    best = o; bd = d;
  });
  return best;
}

/** How fast a ped moves while swinging, as a share of their pace (1 when they aren't). */
export function swingPace(p: Ped, now: number): number {
  const sw = p.swing;
  if (!sw) return guarding(p, now) ? GUARD.pace : 1;
  const ph = swingPhase(swingTimes(swingOf(WEAPONS[sw.wi]), sw.heavy), now - sw.t0).phase;
  return ph === 'windUp' ? (sw.heavy ? PACE.heavyWindUp : PACE.windUp) : ph === 'active' ? PACE.active : ph === 'recovery' ? PACE.recovery : 1;
}

/** Which way a ped swinging faces: where the blow's going once it's on its way (else `aim`). */
export function swingFacing(p: Ped, aim: number, now: number): number {
  const sw = p.swing;
  if (!sw) return aim;
  // A player's wind-up turns onto who it's locked on (softLock), an NPC's onto its aim.
  return swingPhase(swingTimes(swingOf(WEAPONS[sw.wi]), sw.heavy), now - sw.t0).phase === 'windUp' && !p.player ? aim : sw.dir;
}
