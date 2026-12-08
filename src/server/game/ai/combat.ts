// A gunfight on foot, the way the shooters do it (docs/PLAN.md O, C4): a moment's wind-up on first
// sight, short bursts with gaps, a sidestep between bursts, cover behind a parked car or a corner
// when there's one a few steps off (out to fire, back in for the gap), and no more than two firing
// at one person at once while the rest move up. tasks.ts attack() hands over here once a gun is in
// range (or the target's out of sight but near enough to take cover from).
import { angleDiff } from '../../../shared/math';
import type { WeaponSpec } from '../../../shared/packs/types';
import type { Ped } from '../entities';
import type { World } from '../world';
import { clearShot, coverNear, usableCover, type Cover } from './cover';
import { moveToward } from './tasks';
import { beginReload } from '../combat/weaponActions';
import { combatPoint } from './coverGeometry';

/** One fighter's state in this fight (cleared with the task: tasks.ts setTask). */
export interface Fight {
  /** World time the wind-up ends (set on first sight). */
  ready: number;
  phase: 'burst' | 'gap';
  /** World time the phase ends. */
  until: number;
  /** Sidestep direction (1 left, -1 right of the line to the target). */
  side: 1 | -1;
  cover: Cover | null;
  /** World time to look for cover again, and to check the cover still works. */
  coverAt: number;
  checkAt: number;
  hitSeen?: number;
  retreatUntil?: number;
}

/** Wind-up on first sight (s), shortened by a steady hand. */
const WIND_UP = [0.5, 0.9];
/** A burst lasts this many shots for an automatic (a semi-automatic: fewer, one pull each). */
const BURST_AUTO = [3, 6], BURST_SEMI = [1, 3];
/** The gap between bursts (s). */
const GAP = [0.7, 1.5];
/** Shooters on one person at once. */
export const MAX_SHOOTERS = 2;
/** How far a fighter looks for cover (m), and how often (s). */
const COVER_REACH = 8, COVER_EVERY = 3, CHECK_EVERY = 0.5;

/** Who has a firing turn on whom: target id → (shooter id → world time the turn ends). A target's
 *  entry goes once its last turn's let go. */
const turns = new WeakMap<World, Map<number, Map<number, number>>>();

function turnsOn(w: World, target: number): Map<number, number> {
  let byTarget = turns.get(w);
  if (!byTarget) { byTarget = new Map(); turns.set(w, byTarget); }
  let m = byTarget.get(target);
  if (!m) { m = new Map(); byTarget.set(target, m); }
  return m;
}

/** Takes a firing turn on `target` until `until` if fewer than MAX_SHOOTERS hold one. */
function takeTurn(w: World, p: Ped, target: number, until: number): boolean {
  const m = turnsOn(w, target);
  let busy = 0;
  for (const [id, end] of m) {
    // A turn lapses at its end, or once its shooter's down, dead or on to something else.
    // Its burst ends with it (a shooter knocked down, or not back to the fight in time, otherwise
    // stays mid-burst while someone else takes the turn).
    const o = w.peds.get(id);
    if (end <= w.time || !o || o.dead || o.down > 0 || o.ai?.task !== 'attack' || o.ai.target !== target) {
      m.delete(id);
      const f = o?.ai?.task === 'attack' && o.ai.target === target ? o.ai.fight : undefined;
      if (f?.phase === 'burst') { f.phase = 'gap'; f.until = 0; }
      continue;
    }
    if (id !== p.id) busy++;
  }
  if (busy >= MAX_SHOOTERS) return false;
  m.set(p.id, until);
  return true;
}

function dropTurn(w: World, p: Ped, target: number): void {
  const byTarget = turns.get(w), m = byTarget?.get(target);
  if (!m) return;
  m.delete(p.id);
  if (!m.size) byTarget!.delete(target);
}

const between = (w: World, [a, b]: number[]) => a + w.rng.next() * (b - a);

/** Starts a fight with whoever's first seen now. */
function begin(w: World, p: Ped): Fight {
  const steady = p.player ? 1 : p.spec.accuracy;
  return {
    ready: w.time + between(w, WIND_UP) * (1.3 - 0.5 * steady),
    phase: 'gap', until: 0, side: w.rng.chance(0.5) ? 1 : -1, cover: null, coverAt: 0, checkAt: 0,
  };
}

/** Walks (not runs) along the controls, `dir` a unit vector. */
function step(p: Ped, dx: number, dy: number): void {
  const k = p.spec.walkSpeed / Math.max(p.spec.walkSpeed, p.spec.runSpeed);
  p.ctl.mx = dx * k; p.ctl.my = dy * k; p.ctl.sprint = false;
}

function hold(p: Ped): void { p.ctl.mx = 0; p.ctl.my = 0; }

/** Turns toward `want` and pulls the trigger only when lined up (a semi-automatic, once a pull). */
function shoot(p: Ped, want: number, spec: WeaponSpec, dt: number, fire: boolean): void {
  p.aim = p.aim + angleDiff(p.aim, want) * Math.min(1, dt * 10);
  p.trigger = fire && Math.abs(angleDiff(p.aim, want)) < 0.2 && (spec.auto || !p.triggerPrev);
}

/**
 * One tick of a gun fight with `t` at `pos`, `d` away; `los`: in sight now; `range`: where the gun
 * reaches well. Moves, aims and pulls the trigger.
 */
export function gunfight(w: World, p: Ped, t: Ped, pos: { x: number; y: number }, d: number, los: boolean, range: number, spec: WeaponSpec, dt: number): void {
  const ai = p.ai!;
  p.coverCrouch = false;
  const target = combatPoint(w, t);
  const want = Math.atan2(target.y - p.body.y, target.x - p.body.x);
  // Not in sight (and not hiding from them on purpose), or out of reach: close in (running), gun up
  // but not firing, and no turn held.
  const f = ai.fight;
  if (d > range) {
    dropTurn(w, p, t.id);
    if (f) { f.phase = 'gap'; f.until = 0; f.cover = null; }
    moveToward(w, p, pos.x, pos.y, p.spec.runSpeed, dt);
    p.aim = want; p.trigger = false;
    return;
  }
  // First sight: stop and bring the gun up before the first shot.
  const fight = f ?? (ai.fight = begin(w, p));
  if (w.time < fight.ready) {
    if (los) hold(p); else moveToward(w, p, pos.x, pos.y, p.spec.walkSpeed, dt);
    shoot(p, want, spec, dt, false); return;
  }
  // Cover: a parked car or a corner a few steps off, looked for now and then; given up once it no
  // longer hides you from them, or there's no shot at them from beside it (they've moved round it).
  if (fight.cover && w.time >= fight.checkAt) {
    fight.checkAt = w.time + CHECK_EVERY;
    if (!usableCover(w, p, t, fight.cover)) { fight.cover = null; fight.coverAt = Math.min(fight.coverAt, w.time + .4); }
  }
  if (!fight.cover && w.time >= fight.coverAt) {
    fight.coverAt = w.time + COVER_EVERY * (0.7 + w.rng.next() * 0.6);
    fight.cover = coverNear(w, p, pos, range, COVER_REACH);
  }
  const c = fight.cover;
  // A known threat may be obscured by our own low wall. Look for shelter before advancing.
  if (!los && !c) {
    dropTurn(w, p, t.id); fight.phase = 'gap'; fight.until = 0;
    moveToward(w, p, pos.x, pos.y, p.spec.runSpeed, dt); shoot(p, want, spec, dt, false); return;
  }
  // Reload in shelter instead of spending a firing turn on an empty/locked gun. Only magazine guns.
  const h = p.weapons[p.wi];
  if (c && h && spec.kind === 'hitscan' && h.ammo > 0 && (h.clip === 0 || fight.phase === 'gap' && h.clip < Math.max(1, spec.clip * .25))) beginReload(p);
  if (c && p.lastHitBy && p.lastHitT > (fight.hitSeen ?? -Infinity) && w.time - p.lastHitT < .5) {
    fight.hitSeen = p.lastHitT; fight.retreatUntil = w.time + .7;
  }
  const recovering = p.reloadT > 0 || !!p.weaponAction || w.time < (fight.retreatUntil ?? 0);
  if (recovering) {
    dropTurn(w, p, t.id); fight.phase = 'gap'; fight.until = Math.max(fight.until, w.time + .2);
  }
  const reachedHide = !c || Math.hypot(c.hide.x - p.body.x, c.hide.y - p.body.y) < .5;
  if (!recovering && (fight.phase === 'burst' || reachedHide) && w.time >= fight.until) {
    if (fight.phase === 'gap') {
      // A burst: a few shots' worth of time, if a turn's free; else wait (and move up) a moment.
      // A grenade or a rocket goes one at a time.
      const one = spec.kind === 'thrown' || spec.kind === 'projectile';
      const shots = one ? 1 : Math.round(between(w, spec.auto ? BURST_AUTO : BURST_SEMI));
      const travel = c ? Math.hypot(c.peek.x - c.hide.x, c.peek.y - c.hide.y) / Math.max(1, p.spec.walkSpeed) + .25 : 0;
      const len = shots / Math.max(0.5, spec.rate) + (spec.auto ? 0 : 0.15 * shots) + travel;
      if (takeTurn(w, p, t.id, w.time + len + 0.1)) { fight.phase = 'burst'; fight.until = w.time + len; }
      else fight.until = w.time + 0.4;
    } else {
      dropTurn(w, p, t.id);
      fight.phase = 'gap';
      fight.until = w.time + between(w, GAP);
      if (w.rng.chance(0.6)) fight.side = fight.side === 1 ? -1 : 1;
    }
  }
  const burst = fight.phase === 'burst';
  if (c) {
    // In cover: out to the peek spot to fire, back behind it for the gap.
    const spot = burst ? c.peek : c.hide;
    const far = Math.hypot(spot.x - p.body.x, spot.y - p.body.y), aim = p.aim;
    const lane = burst && clearShot(w, p.body, pos, t, p);
    p.coverCrouch = !burst && !!c.crouch && far < .65;
    // (Stepping there with the gun kept on them, not swung round the way they walk.)
    if (far > (burst && !lane ? .06 : .15)) {
      moveToward(w, p, spot.x, spot.y, Math.min(far / Math.max(dt, .01), far > 3 ? p.spec.runSpeed : p.spec.walkSpeed), dt); p.aim = aim;
    }
    else hold(p);
    shoot(p, want, spec, dt, lane && far < .5);
    return;
  }
  if (burst) { hold(p); shoot(p, want, spec, dt, clearShot(w, p.body, pos, t, p)); return; }
  // The gap in the open: a sidestep across their line, or (no turn to be had) moving up a little.
  const nx = -Math.sin(want) * fight.side, ny = Math.cos(want) * fight.side;
  const ahead = 1.4;
  if (w.statics.raycast(p.body.x, p.body.y, p.body.x + nx * ahead, p.body.y + ny * ahead, 1.2)) fight.side = fight.side === 1 ? -1 : 1;
  const closeIn = d > range * 0.55 ? 0.5 : 0;
  const mx = nx + Math.cos(want) * closeIn, my = ny + Math.sin(want) * closeIn, m = Math.hypot(mx, my);
  step(p, mx / m, my / m);
  shoot(p, want, spec, dt, false);
}
