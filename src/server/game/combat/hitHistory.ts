// Snapshot-backed hitscan rewind. Query copies only: never move live actors or rewind damage/ammo.
import { EK, type InputMsg } from '../../../shared/protocol';
import { lerp, lerpAngle } from '../../../shared/math';
import { rowPose, PED_ALT } from '../../../shared/sim/combatPose';
import { type ShotTarget, targetPoint } from '../../../shared/sim/combatTrace';
import type { HitPose, HitRegion } from '../../../shared/sim/hitRegions';
import { untouchable } from '../../../shared/kids';
import type { Ped, Player } from '../entities';
import type { World } from '../world';
import { poseOf } from './lean';
import { solidHit } from './shotObstacles';

export const MAX_REWIND_MS = 250;
const FRAMES = 10, ACTORS = 512, MAX_SAMPLE_GAP = 150, DISCONTINUITY = 3;
interface Sample { actor: Ped; pose: HitPose }
interface Frame { id: number; ms: number; pid: number; actors: Map<number, Sample> }
interface History { frames: Frame[]; serial: number; lastView: number; lastSeq: number }
interface View { w: World; ms: number; rewind: number; actors: Map<number, Sample> }
const histories = new WeakMap<Player, History>();
interface Request { w: World; input: InputMsg; value?: View | null }
const active = new WeakMap<Player, Request>();
const usable = (p: Ped) => !p.dead && p.down <= 0 && !p.vehicle && !p.move && !p.sitAt && !untouchable(p.spec);

/** Called with the complete interest list, not its compressed delta. Retain the exact quantized
 *  position/pose sent to this player, not invisible actors elsewhere in the room. */
export function recordHitFrame(w: World, pl: Player, rows: number[][]): number {
  let h = histories.get(pl);
  if (!h) { h = { frames: [], serial: 0, lastView: -Infinity, lastSeq: -1 }; histories.set(pl, h); }
  const ms = Math.round(w.time * 1000), actors = new Map<number, Sample>();
  for (const d of rows) {
    if (actors.size >= ACTORS) break;
    if (d[1] !== EK.Ped || d[0] === pl.pid || d[8]) continue;
    const p = w.peds.get(d[0]);
    if (!p || !usable(p)) continue;
    const pose = rowPose(d);
    actors.set(p.id, { actor: p, pose: { x: d[3], y: d[4], angle: d[5],
      foot: w.statics.groundAt(d[3], d[4]) + (d[PED_ALT] ?? 0), down: false,
      neutral: !!p.spec.rover, crouched: pose.crouch, side: pose.side, hug: pose.hug } });
  }
  // A reset or avatar replacement cannot inherit the previous life's view. Same-time diagnostic
  // snapshots replace the previous frame, rather than giving a zero-duration interpolation span.
  if (h.frames.length && (h.frames.at(-1)!.ms > ms || h.frames.at(-1)!.pid !== pl.pid)) {
    h.frames.length = 0; h.lastView = -Infinity; h.lastSeq = -1;
  }
  if (h.frames.at(-1)?.ms === ms) h.frames.pop();
  const id = ++h.serial;
  h.frames.push({ id, ms, pid: pl.pid, actors });
  while (h.frames.length > FRAMES || h.frames.length > 1 && ms - h.frames[0].ms > 600) h.frames.shift();
  return id;
}

function viewFor(w: World, pl: Player, input: InputMsg): View | null {
  const h = histories.get(pl), ms = input[9], id = input[10], now = Math.round(w.time * 1000);
  if (!h || ms === undefined || id === undefined || !Number.isSafeInteger(ms) || !Number.isSafeInteger(id)
    || ms < 0 || ms > now || now - ms > MAX_REWIND_MS || ms < h.lastView || input[0] <= h.lastSeq) return null;
  const sent = h.frames.find(f => f.id === id && f.pid === pl.pid);
  if (!sent || ms > sent.ms) return null; // no future, extrapolated or invented snapshot reference
  let a: Frame | undefined, b: Frame | undefined;
  for (const f of h.frames) {
    if (f.id > id) break; // never use a frame newer than the one the client says it received
    if (f.ms <= ms) a = f;
    if (f.ms >= ms) { b = f; break; }
  }
  if (!a || !b || b.ms - a.ms > MAX_SAMPLE_GAP) return null;
  h.lastView = ms; h.lastSeq = input[0];
  const t = b.ms > a.ms ? (ms - a.ms) / (b.ms - a.ms) : 0, actors = new Map<number, Sample>();
  for (const [pid, old] of a.actors) {
    const next = b.actors.get(pid), live = w.peds.get(pid);
    if (!next || live !== old.actor || live !== next.actor || !usable(live)) continue;
    const ap = old.pose, bp = next.pose, foot = w.statics.groundAt(live.body.x, live.body.y) + live.body.alt;
    // No interpolation through teleports, different floors or stance-incompatible actor states.
    if (Math.hypot(ap.x - bp.x, ap.y - bp.y) > DISCONTINUITY || Math.abs(ap.foot - bp.foot) > 2
      || Math.hypot(live.body.x - bp.x, live.body.y - bp.y) > DISCONTINUITY || Math.abs(foot - bp.foot) > 2) continue;
    actors.set(pid, { actor: live, pose: { ...ap, x: lerp(ap.x, bp.x, t), y: lerp(ap.y, bp.y, t),
      angle: lerpAngle(ap.angle, bp.angle, t), foot: lerp(ap.foot, bp.foot, t),
      crouched: lerp(Number(ap.crouched ?? 0), Number(bp.crouched ?? 0), t),
      side: lerp(ap.side ?? 0, bp.side ?? 0, t), hug: lerp(ap.hug ?? 0, bp.hug ?? 0, t) } });
  }
  return { w, ms, rewind: now - ms, actors };
}

/** Scoped to one accepted simulation input, including all pellets. A stale synthesized input,
 *  a different shooter, a nested effect or the next tick cannot inherit its historical view. */
export function withHitView(w: World, pl: Player, input: InputMsg, run: () => void): void {
  const prior = active.get(pl);
  active.set(pl, { w, input });
  try { run(); } finally { active.delete(pl); if (prior) active.set(pl, prior); }
}
function view(w: World, p?: Ped): View | undefined {
  if (!p?.player || p.vehicle) return;
  const request = active.get(p.player);
  if (!request || request.w !== w) return;
  if (request.value === undefined) request.value = viewFor(w, p.player, request.input);
  return request.value ?? undefined;
}

/** Current vehicles remain solid. Only eligible on-foot pedestrian proxies are replaced; no
 *  client-provided hit ID, muzzle position or damage ever enters the query. */
export function rewindTargets(w: World, p: Ped | undefined, current: ShotTarget[]): ShotTarget[] {
  const v = view(w, p);
  if (!v) return current;
  const result = current.filter(t => t.kind !== 'ped' || !v.actors.has(t.id));
  for (const [id, s] of v.actors) if (w.peds.get(id) === s.actor && usable(s.actor)) result.push({ kind: 'ped', id, pose: s.pose });
  return result;
}
export const rewindAge = (w: World, p: Ped): number => view(w, p)?.rewind ?? 0;

/** Favor established cover: a historical hit also requires a clear line to the corresponding
 *  CURRENT body region. No damaging the old silhouette through a wall after someone tucks in. */
export function historicalExposure(w: World, shooter: Ped, victim: Ped, from: { x: number; y: number; z: number }, region: HitRegion): boolean {
  if (!view(w, shooter)?.actors.has(victim.id)) return true;
  const b = victim.body, pose = poseOf(victim);
  const point = targetPoint({ kind: 'ped', id: victim.id, pose: { x: b.x, y: b.y, angle: b.angle,
    foot: w.statics.groundAt(b.x, b.y) + b.alt, down: false, neutral: !!victim.spec.rover,
    crouched: pose.crouch, side: pose.side, hug: pose.hug } }, region);
  const t = solidHit(w, from.x, from.y, from.z, point.x - from.x, point.y - from.y, point.z - from.z, shooter.vehicle);
  return t === null || t >= 1 - 1e-6;
}
/** Bounded diagnostic counts for regression/performance checks. */
export function historySize(pl: Player): { frames: number; actors: number } {
  const h = histories.get(pl); return { frames: h?.frames.length ?? 0, actors: h?.frames.reduce((n, f) => n + f.actors.size, 0) ?? 0 };
}
