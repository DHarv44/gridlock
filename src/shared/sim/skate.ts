// On skates on a rink (packs RINK.skate; world/rinks.ts): you don't walk, you glide. Shared by the
// server (systems/movement.ts) and the client's prediction (game/predict.ts), like stepFoot. Steer
// and your glide carves round toward it; push off along it, up to a top speed; let go and you glide
// on, slowing (a roller court's wheels sooner than ice); push back against where you're going and
// you dig in and stop hard. What you hit (the boards) you bounce off, and the jolt, or a hard stop
// from full speed, is returned: past the spec's `fall` the server puts you down (never a kid).
import { clamp, wrapAngle } from '../math';
import type { RinkSpec } from '../packs/types';
import type { StaticWorld } from '../world/collision';
import { type Body, type Controls, moveOnGround, PED_RADIUS } from './physics';

export type SkateSpec = RinkSpec['skate'];

/** Sprinting: you push off this much harder (and a little faster). */
const SPRINT_PUSH = 1.6, SPRINT_TOP = 1.12;
/** Below this speed (m/s) you're standing: you push straight off where you're steering. */
const STANDING = 0.6;
/** Steering this far against your glide (rad) is a hard stop, not a turn. */
const STOP_ANGLE = 2.2;
/** How much of the speed into the boards comes back off them. */
const BOUNCE = 0.35;

/** One step on skates (`ice` false: a roller court). Returns the jolt (m/s): the speed you met the
 *  boards at, or a hard stop's from the speed you dug in at; 0 when there's none. */
export function stepSkate(b: Body, c: Controls, s: SkateSpec, ice: boolean, dt: number, world: StaticWorld): number {
  let mx = c.mx, my = c.my;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  const top = s.top * (c.sprint ? SPRINT_TOP : 1), push = s.push * (c.sprint ? SPRINT_PUSH : 1);
  let speed = Math.hypot(b.vx, b.vy), jolt = 0;
  // The glide's own slowing, pushing or not (a roller court's wheels more): a light push holds a
  // steady pace, a full one runs up to the top speed.
  const coast = Math.exp(-s.glide * (ice ? 1 : s.roll) * dt);
  if (m > 0.1 && speed < STANDING) {
    // From a standstill: push off the way you're steering.
    b.vx += mx * push * dt; b.vy += my * push * dt;
  } else if (m > 0.1) {
    const heading = Math.atan2(b.vy, b.vx), off = wrapAngle(Math.atan2(my, mx) - heading);
    if (Math.abs(off) > STOP_ANGLE) {
      // Digging in against the glide: a hard stop (at full tilt, a spill).
      const was = speed;
      speed = Math.max(0, speed - s.stop * dt);
      if (was > s.fall) jolt = was;
      b.vx *= speed / Math.max(was, 1e-6); b.vy *= speed / Math.max(was, 1e-6);
    } else {
      // Carving round toward where you steer, pushing off along it (less the further off it is).
      const turn = clamp(off, -s.carve * dt, s.carve * dt), dir = heading + turn;
      const gain = push * Math.max(0, Math.cos(off)) * m * dt, slowed = speed * coast;
      speed = slowed >= top ? slowed : Math.min(top, slowed + gain);
      b.vx = Math.cos(dir) * speed; b.vy = Math.sin(dir) * speed;
    }
  } else {
    // Gliding on, slowing.
    b.vx *= coast; b.vy *= coast;
    if (Math.hypot(b.vx, b.vy) < 0.05) { b.vx = 0; b.vy = 0; }
  }
  moveOnGround(b, dt, world);
  const hit = world.resolveCircle(b, PED_RADIUS, b.alt, true);
  if (hit) {
    const vn = b.vx * hit.nx + b.vy * hit.ny;
    if (vn < 0) {
      jolt = Math.max(jolt, -vn);
      b.vx -= (1 + BOUNCE) * vn * hit.nx; b.vy -= (1 + BOUNCE) * vn * hit.ny;
    }
  }
  return jolt;
}
