// A big cat loose in the city (VehicleSpec.stalks: the noun says which cat and whom it goes for).
// Rarely, while a player has one of its prey in sight out in the street, it comes out of nowhere:
// it's made round a corner where no player can see it, gallops straight at him, pounces (he goes
// down, the street scatters) and mauls him, then runs off and is gone once nobody can see it. Shot
// at, or someone walking right up, it runs off at once; shot dead, it lies where it fell.
import { angleDiff, clamp } from '../../../shared/math';
import { pedIndex, RULES, VEHICLES } from '../../../shared/packs';
import { FX } from '../../../shared/protocol';
import { Rng } from '../../../shared/rng';
import { onNoise } from '../ai/reactions';
import { damagePed } from '../combat/damage';
import type { Ped, Vehicle } from '../entities';
import { removeVehicle, spawnVehicle } from '../factory';
import type { World } from '../world';
import { inSight } from './sightLines';

/** How often (s) the odds are rolled; the quiet after a hunt (s), however it went. */
const CHECK_S = 4, REST_S = 600;
/** Prey this far (m) from a player; the cat made this far from him and out past this from players. */
const PREY_NEAR = 10, PREY_FAR = 55, FROM = [14, 34] as const, HIDDEN_PAST = 22;
/** Its run passes no nearer a player than this (m). */
const CLEAR_OF = 4;
/** It swerves round a car this close (m) ahead. */
const SWERVE_IN = 8;
/** Its run: given up after this long (s). The pounce from this far ahead of its nose (m). */
const RUN_S = 14, LEAP = 1.4;
/** The pounce's and each bite's damage (hp), bites this far apart (s), mauling this long (s). */
const POUNCE_HP = 22, BITE_HP = 9, BITE_S = 0.6, MAUL_S = 5.5;
/** Someone this close (m) during the maul sends it off; gone once out of sight this far out (m). */
const TOO_CLOSE = 4, GONE_PAST = 30, FLEE_MAX_S = 45;
/** How far (m) round the pounce the street hears it and scatters. */
const SCREAM = 28;

type Phase = 'run' | 'maul' | 'flee';
interface Hunt { vid: number; prey: number; phase: Phase; t: number; biteT: number; hp: number; heading: number; stuckT: number; speed: number }
/** Its own dice: rolling the world's would reshuffle everything else that happens after. */
interface State { next: number; restUntil: number; hunt: Hunt | null; rng: Rng }
const states = new WeakMap<World, State>();
const stateOf = (w: World): State => {
  let s = states.get(w);
  if (!s) states.set(w, (s = { next: w.time + CHECK_S, restUntil: 0, hunt: null, rng: new Rng(0x5eed + Math.floor(w.time * 1000)) }));
  return s;
};
const rngOf = (w: World): Rng => stateOf(w).rng;

/** The hunt going on now, if any (tests, the console). */
export const currentHunt = (w: World): Readonly<Hunt> | null => stateOf(w).hunt;

/** Every tick: the odds now and then, and the hunt under way. */
export function updateStalkers(w: World, dt: number): void {
  const s = stateOf(w);
  if (s.hunt) { if (!tick(w, s.hunt, dt)) { s.hunt = null; s.restUntil = w.time + REST_S; } return; }
  if (w.time < s.next) return;
  s.next = w.time + CHECK_S;
  if (w.time < s.restUntil) return;
  for (const type of stalkerTypes()) {
    const every = VEHICLES[type].stalks!.every;
    for (const pl of w.players.values()) {
      if (!rngOf(w).chance(CHECK_S / every)) continue;
      const me = w.peds.get(pl.pid);
      const prey = me && !me.dead ? preyNear(w, type, w.pedPos(me)) : null;
      if (prey && start(w, type, prey)) return;
    }
  }
}

/** Starts a hunt on `prey` now (or on the nearest prey in sight of `near`); false if there's none
 *  or nowhere out of sight to come from. */
export function forceStalk(w: World, near: { x: number; y: number }, prey?: Ped): boolean {
  const s = stateOf(w);
  if (s.hunt) return false;
  for (const type of stalkerTypes()) {
    const p = prey ?? preyNear(w, type, near);
    if (p && start(w, type, p)) return true;
  }
  return false;
}

const stalkerTypes = (): number[] => VEHICLES.flatMap((v, i) => (v.stalks ? [i] : []));

/** Its prey out in the street in sight of a player at `at`, the nearest first. */
function preyNear(w: World, type: number, at: { x: number; y: number }): Ped | null {
  const kinds = new Set(VEHICLES[type].stalks!.prey.map(pedIndex));
  let best: Ped | null = null, bestD = Infinity;
  w.pedsNear(at.x, at.y, PREY_FAR, (p) => {
    if (!kinds.has(p.arch) || p.dead || p.vehicle || p.player || p.body.alt > 0.5) return;
    const d = Math.hypot(p.body.x - at.x, p.body.y - at.y);
    if (d < PREY_NEAR || d >= bestD || !inSight(w, p.body.x, p.body.y)) return;
    best = p; bestD = d;
  });
  return best;
}

/** Somewhere to come from: on open ground a run from him, a clear line to him, and nobody looking. */
function lair(w: World, prey: Ped): { x: number; y: number } | null {
  const { x, y } = prey.body;
  for (let k = 0; k < 80; k++) {
    const a = rngOf(w).range(-Math.PI, Math.PI), d = rngOf(w).range(FROM[0], FROM[1]);
    const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d;
    if (w.map.isWater(sx, sy) || w.statics.resolveCircle({ x: sx, y: sy }, 0.7)) continue;
    if (w.statics.raycast(sx, sy, x, y, 0.5) || crossesPlayer(w, sx, sy, x, y)) continue;
    if (w.nearestPlayerDist2(sx, sy) < HIDDEN_PAST * HIDDEN_PAST || inSight(w, sx, sy)) continue;
    return { x: sx, y: sy };
  }
  return null;
}

/** Whether its run from (x0, y0) to (x1, y1) would pass within a few metres of a player (it isn't
 *  after them, and at a gallop it would knock them flat). */
function crossesPlayer(w: World, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
  for (const pl of w.players.values()) {
    const p = w.peds.get(pl.pid);
    if (!p) continue;
    const at = w.pedPos(p), t = clamp(((at.x - x0) * dx + (at.y - y0) * dy) / l2, 0, 1);
    if (Math.hypot(x0 + dx * t - at.x, y0 + dy * t - at.y) < CLEAR_OF) return true;
  }
  return false;
}

function start(w: World, type: number, prey: Ped): boolean {
  const at = lair(w, prey);  if (!at) return false;
  const v = spawnVehicle(w, type, at.x, at.y, Math.atan2(prey.body.y - at.y, prey.body.x - at.x));
  v.persistent = true;
  v.scripted = true;
  stateOf(w).hunt = { vid: v.id, prey: prey.id, phase: 'run', t: 0, biteT: 0, hp: v.hp, heading: v.body.angle, stuckT: 0, speed: 0 };
  return true;
}

/** One tick of the hunt; false once it's over. */
function tick(w: World, h: Hunt, dt: number): boolean {
  const v = w.vehicles.get(h.vid);
  if (!v) return false;
  if (v.wrecked) { v.scripted = false; v.persistent = false; return false; } // shot dead: it lies there
  h.t += dt;
  const prey = w.peds.get(h.prey);
  // A knock off a wall (pulled up short, at a gallop) doesn't hurt it: it turns aside. Anything
  // else that hurts it (a bullet, a car) does.
  const speed = Math.hypot(v.body.vx, v.body.vy);
  let hurt = v.hp < h.hp;
  if (hurt && h.speed - speed > RULES.wallSafe * 0.75) {
    v.hp = h.hp;
    hurt = false;
    if (h.phase === 'flee') h.heading += rngOf(w).chance(0.5) ? Math.PI / 2 : -Math.PI / 2;
  }
  // Hurt, or the prey gone (dead before it got there, driven off, made away with): it runs.
  if (h.phase !== 'flee' && (hurt || !prey || prey.vehicle || (h.phase === 'run' && (prey.dead || h.t > RUN_S)))) flee(w, v, h);
  h.hp = v.hp;
  let on = true;
  if (h.phase === 'run') run(w, v, h, prey!);
  else if (h.phase === 'maul') maul(w, v, h, prey!, dt);
  else on = away(w, v, h, dt);
  h.speed = Math.hypot(v.body.vx, v.body.vy);
  return on;
}

/** Flat out at him; close enough, it leaps on him. */
function run(w: World, v: Vehicle, h: Hunt, prey: Ped): void {
  const dx = prey.body.x - v.body.x, dy = prey.body.y - v.body.y;
  const nose = Math.hypot(dx, dy) - v.spec.length / 2;
  steer(w, v, Math.atan2(dy, dx), 1, true);
  if (nose > LEAP) return;
  // The pounce: it's on him, he's down, and everyone near hears it.
  const a = Math.atan2(dy, dx);
  prey.body.vx = Math.cos(a) * 3; prey.body.vy = Math.sin(a) * 3;
  prey.down = Math.max(prey.down, 3);
  damagePed(w, prey, POUNCE_HP, 0, { melee: true });
  onNoise(w, prey.body.x, prey.body.y, SCREAM, 0, false);
  h.phase = 'maul'; h.t = 0; h.biteT = BITE_S;
  v.body.vx *= 0.15; v.body.vy *= 0.15;
}

/** Stood over him, biting, until he's still a while or someone comes too close. */
function maul(w: World, v: Vehicle, h: Hunt, prey: Ped, dt: number): void {
  const dx = prey.body.x - v.body.x, dy = prey.body.y - v.body.y, a = Math.atan2(dy, dx);
  // Its head on him: hold it there (the body's half-length back from him).
  const back = v.spec.length / 2 + 0.15;
  v.body.x = prey.body.x - Math.cos(a) * back; v.body.y = prey.body.y - Math.sin(a) * back;
  v.body.vx = 0; v.body.vy = 0; v.body.av = 0;
  v.body.angle += clamp(angleDiff(v.body.angle, a), -0.2, 0.2);
  v.ctl.throttle = 0; v.ctl.steer = 0; v.ctl.sprint = false;
  if (!prey.dead) prey.down = Math.max(prey.down, 1);
  h.biteT -= dt;
  if (h.biteT <= 0) {
    h.biteT = BITE_S * rngOf(w).range(0.7, 1.3);
    if (!prey.dead) damagePed(w, prey, BITE_HP, 0, { melee: true });
    else w.emit(FX.Blood, Math.round(prey.body.x * 10) / 10, Math.round(prey.body.y * 10) / 10);
  }
  let near = false;
  for (const pl of w.players.values()) {
    const p = w.peds.get(pl.pid);
    if (p && !p.dead && Math.hypot(w.pedPos(p).x - prey.body.x, w.pedPos(p).y - prey.body.y) < TOO_CLOSE) near = true;
  }
  if (near || h.t > MAUL_S) flee(w, v, h);
}

function flee(w: World, v: Vehicle, h: Hunt): void {
  h.phase = 'flee'; h.t = 0; h.stuckT = 0;
  h.heading = awayFromPlayers(w, v);
}

/** Away from whoever's nearest, flat out; turned aside when it runs into something. Gone (false)
 *  once nobody can see it, well away. */
function away(w: World, v: Vehicle, h: Hunt, dt: number): boolean {
  const far = Math.sqrt(w.nearestPlayerDist2(v.body.x, v.body.y));
  if ((far > GONE_PAST && !inSight(w, v.body.x, v.body.y)) || h.t > FLEE_MAX_S) {
    removeVehicle(w, v);
    return false;
  }
  if (Math.hypot(v.body.vx, v.body.vy) < 2 && h.t > 0.8) h.stuckT += dt; else h.stuckT = 0;
  if (h.stuckT > 0.6) { h.heading += rngOf(w).chance(0.5) ? Math.PI / 2 : -Math.PI / 2; h.stuckT = 0; }
  steer(w, v, h.heading, 1, true);
  return true;
}

function awayFromPlayers(w: World, v: Vehicle): number {
  let best = Infinity, ax = 0, ay = 0;
  for (const pl of w.players.values()) {
    const p = w.peds.get(pl.pid);
    if (!p) continue;
    const at = w.pedPos(p), d = Math.hypot(at.x - v.body.x, at.y - v.body.y);
    if (d < best) { best = d; ax = at.x; ay = at.y; }
  }
  return best < Infinity ? Math.atan2(v.body.y - ay, v.body.x - ax) : v.body.angle;
}

/** Heads for `heading`, swerving round a car in the way (at a gallop one would kill it) and round
 *  a player, slowing right down if one's close (it's not after them, and mustn't bowl them over). */
function steer(w: World, v: Vehicle, heading: number, throttle: number, sprint: boolean): void {
  let swerve = 0, slow = false;
  const ahead = (x: number, y: number) => angleDiff(heading, Math.atan2(y - v.body.y, x - v.body.x));
  w.vehiclesNear(v.body.x, v.body.y, SWERVE_IN, (o) => {
    if (o === v) return;
    const off = ahead(o.body.x, o.body.y);
    if (Math.abs(off) < 0.7) swerve = off > 0 ? -1 : 1;
  });
  for (const pl of w.players.values()) {
    const p = w.peds.get(pl.pid);
    if (!p || p.dead) continue;
    const at = w.pedPos(p), d = Math.hypot(at.x - v.body.x, at.y - v.body.y), off = ahead(at.x, at.y);
    if (d < SWERVE_IN + v.spec.length / 2 && Math.abs(off) < 1.0) swerve = off > 0 ? -1 : 1;
    if (d < v.spec.length / 2 + 3) slow = true;
  }
  heading += swerve * 0.9;
  const off = angleDiff(v.body.angle, heading);
  v.ctl.steer = clamp(off * 2, -1, 1);
  v.ctl.throttle = slow ? Math.min(throttle, 0.25) : Math.abs(off) > 1.4 ? throttle * 0.4 : throttle;
  v.ctl.sprint = sprint && !slow;
  v.ctl.handbrake = false;
}
