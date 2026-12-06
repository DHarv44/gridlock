// What a kid out in the street is doing (docs/SPRINT.md 24), stepped twice a second by kidLife.ts.
// Playing (running between spots around where they play), out with a parent (at their side), scared
// (crying: running to a parent and holding on till it's calm, or with none in reach, inside: home,
// school or the children's home), grieving (down beside a parent's body, kicking and screaming, till
// the body's taken or a while's gone by), then home: to whoever's left at home, else to their kin's
// or the children's home. Nothing here can hurt them (shared/kids.ts), whatever goes on around them.
import { dist } from '../../../shared/math';
import type { Resident } from '../census';
import type { Ped } from '../entities';
import { footDestination } from '../ai/commute';
import { setTask } from '../ai/tasks';
import type { World } from '../world';

export type Mode = 'play' | 'follow' | 'scared' | 'grief' | 'home' | 'choir';

export interface Kid {
  r: Resident;
  mode: Mode;
  /** Where they play, and how far around it they run. */
  anchor: { x: number; y: number; r: number };
  /** The parent they're with or running to (a ped id), and the body they're grieving over. */
  parent: number;
  body: number;
  /** World time: the next spot they run to (playing); calm again (scared); up off the body (grief). */
  until: number;
  /** Where they're safe when there's no parent in reach (a lot), and where home is after. */
  safe: number;
  /** Beside the body (a little off it) or across it. */
  side: number;
  /** Out at recess (back in when it's over). */
  recess?: boolean;
  /** Out caroling (kids/choir.ts; `parent` the grown-up with them): their place in the line behind
   *  them, and where they stand to sing at a door. */
  choir?: { slot: number; at?: { x: number; y: number; angle: number } };
}

/** Playtime's over (recess, or the day): in they go, no fuss. */
export function callIn(w: World, k: Kid, p: Ped): void {
  k.mode = 'home';
  k.until = w.time;
  inside(w, p, k.safe);
}

/** How long it takes to calm down after the last violence (s); a grieving kid stays down at most
 *  GRIEF s; a parent in reach of a scared kid (m); how near a kill is felt (m). */
const CALM = 20, GRIEF = 90, REACH = 40;
export const FELT = 30;
/** Crying on the way home after grieving (s). */
const SOBS = 25;

const hash = (n: number) => { let h = Math.imul(n ^ 0x2c1b3c6d, 0x297a2d39); h ^= h >>> 15; return (Math.imul(h, 0x85ebca6b) ^ (h >>> 13)) >>> 0; };

/** Stood at (or running to) a spot. */
function goTo(p: Ped, x: number, y: number, angle: number, run: boolean, exact = false): void {
  const ai = p.ai!;
  if (ai.task !== 'stand') setTask(p, 'stand');
  ai.post = { x, y, angle, run, exact };
}

/** Somewhere clear within `r` of (x, y) for a kid to run to (else the spot itself). */
function clearSpot(w: World, x: number, y: number, r: number): { x: number; y: number } {
  for (let k = 0; k < 4; k++) {
    const a = w.rng.next() * Math.PI * 2, d = w.rng.next() * r;
    const q = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d };
    if (w.map.isWater(q.x, q.y) || w.map.onRoad(q.x, q.y) || w.statics.raycast(x, y, q.x, q.y, 0.6)) continue;
    if (!w.statics.resolveCircle({ ...q }, 0.3)) return q;
  }
  return { x, y };
}

/** A parent of theirs out in the street near enough to run to (a ped), if any. */
export function parentNear(w: World, k: Kid, p: Ped, range = REACH): Ped | undefined {
  let best: Ped | undefined, bd = range;
  w.pedsNear(p.body.x, p.body.y, range, (o) => {
    if (o.dead || o.vehicle || o === p || !o.resident || o.resident.household !== k.r.household || o.spec.child) return;
    const d = dist(o.body.x, o.body.y, p.body.x, p.body.y);
    if (d < bd) { bd = d; best = o; }
  });
  return best;
}

/** Something terrible nearby: crying, to a parent, or inside. */
export function scare(w: World, k: Kid, p: Ped): void {
  if (k.mode === 'grief' || k.mode === 'home') { k.until = Math.max(k.until, w.time + CALM); return; }
  const mum = (k.parent && w.peds.get(k.parent)) || parentNear(w, k, p);
  k.until = w.time + CALM;
  p.crying = true;
  if (mum && !mum.dead) { k.mode = 'scared'; k.parent = mum.id; return; }
  // Nobody to run to: inside, crying all the way.
  k.mode = 'home';
  k.parent = 0;
  inside(w, p, k.safe);
}

/** A parent's down dead within sight: to them, to grieve. */
export function grieve(w: World, k: Kid, p: Ped, body: Ped): void {
  k.mode = 'grief';
  k.body = body.id;
  k.parent = 0;
  k.anchor = { x: body.body.x, y: body.body.y, r: 0 };
  k.until = w.time + GRIEF;
  k.side = hash(p.id) % 3 === 0 ? 0.15 : 0.5;
  p.crying = true;
  p.commute = undefined;
}

/** Off home (or the safe place), running: they're gone inside on arrival (kidLife.ts). */
function inside(w: World, p: Ped, lot: number): void {
  if (!w.map.hasLot(lot)) return;
  setTask(p, 'wander');
  p.ai!.post = null;
  p.arrivedAt = undefined;
  p.commute = { ...footDestination(w, lot), urgentPickup: true };
}

/** One step of a kid's mind. False when they're done (gone inside with a parent: kidLife removes them). */
export function stepKid(w: World, k: Kid, p: Ped, home: () => number): boolean {
  const ai = p.ai!;
  // Startled by a shot or a fight (the civilian's own reaction, ai/behaviours.ts): theirs instead.
  if ((ai.task === 'flee' || ai.task === 'cower') && k.mode !== 'grief') {
    if (k.mode !== 'home') scare(w, k, p);
    else setTask(p, 'wander');
  }
  switch (k.mode) {
    case 'play': {
      if (w.time < k.until) return true;
      const q = clearSpot(w, k.anchor.x, k.anchor.y, k.anchor.r);
      goTo(p, q.x, q.y, w.rng.next() * Math.PI * 2, w.rng.chance(0.5));
      k.until = w.time + w.rng.range(3, 8);
      return true;
    }
    case 'follow': case 'scared': {
      const mum = k.parent ? w.peds.get(k.parent) : undefined;
      // Their parent: down beside them. Someone else they were out with (the choir's grown-up): away.
      if (mum?.dead) {
        if (mum.resident?.household === k.r.household) grieve(w, k, p, mum);
        else { k.parent = 0; k.mode = 'follow'; scare(w, k, p); }
        return true;
      }
      // Gone in with them, or off in a car or on the bus: with them.
      if (!mum || mum.vehicle) return false;
      if (k.mode === 'scared' && w.time >= k.until) { p.crying = false; k.mode = 'follow'; }
      const a = mum.body.angle, side = hash(p.id) & 1 ? 1 : -1;
      const x = mum.body.x - Math.cos(a) * 0.7 - Math.sin(a) * 0.55 * side, y = mum.body.y - Math.sin(a) * 0.7 + Math.cos(a) * 0.55 * side;
      const far = dist(p.body.x, p.body.y, x, y);
      goTo(p, x, y, a, far > 2.2 || k.mode === 'scared');
      return true;
    }
    case 'grief': {
      const body = w.peds.get(k.body);
      // Got up again (a medic's work: systems/revive.ts): back to them, still crying a while.
      if (body && !body.dead) { p.grieving = false; k.mode = 'scared'; k.parent = body.id; k.until = w.time + CALM; return true; }
      // Taken away: gone (the despawn), or on a paramedic's gurney (ai/gurney.ts).
      const taken = !body || !!body.onGurney;
      if (taken || w.time >= k.until) {
        p.grieving = false;
        k.mode = 'home';
        k.until = w.time + SOBS;
        inside(w, p, home());
        return true;
      }
      // The clear side of the body nearest them (never around to the far side through it: a car that
      // shoved them past it leaves them on that side) that nobody else is on (a brother or sister
      // down across the body, a medic), else their own side.
      const bx = body.body.x, by = body.body.y, from = hash(p.id) / 0xffffffff * Math.PI * 2;
      let a = from, best = Infinity;
      for (let j = 0; j < 4; j++) {
        const c = from + j * Math.PI / 2;
        const q = { x: bx + Math.cos(c) * k.side, y: by + Math.sin(c) * k.side };
        if (w.statics.resolveCircle({ ...q }, 0.25) || w.statics.raycast(bx, by, q.x, q.y, 0.5)) continue;
        let taken = false;
        w.pedsNear(q.x, q.y, 0.45, (o) => { if (o !== p && o !== body && !o.dead && !o.vehicle) taken = true; });
        if (taken) continue;
        const d = dist(p.body.x, p.body.y, q.x, q.y);
        if (d < best - 0.05) { best = d; a = c; }
      }
      const x = bx + Math.cos(a) * k.side, y = by + Math.sin(a) * k.side;
      // Run to them; down beside them (or across them) once there.
      p.grieving = dist(p.body.x, p.body.y, x, y) < 0.6 || dist(p.body.x, p.body.y, bx, by) < 0.9;
      goTo(p, x, y, a + Math.PI, true, true);
      return true;
    }
    case 'home':
      if (w.time >= k.until) p.crying = false;
      return true;
    case 'choir': {
      const lead = w.peds.get(k.parent);
      if (!lead || lead.vehicle) return false;
      if (lead.dead) { k.parent = 0; k.mode = 'follow'; scare(w, k, p); return true; }
      // At a door, their place in the group singing; on the way, two by two behind the grown-up.
      const at = k.choir?.at;
      if (at) { goTo(p, at.x, at.y, at.angle, dist(p.body.x, p.body.y, at.x, at.y) > 3, true); return true; }
      const a = lead.body.angle, slot = k.choir?.slot ?? 0, row = 1 + (slot >> 1), side = slot & 1 ? 1 : -1;
      const x = lead.body.x - Math.cos(a) * 1.1 * row - Math.sin(a) * 0.45 * side, y = lead.body.y - Math.sin(a) * 1.1 * row + Math.cos(a) * 0.45 * side;
      goTo(p, x, y, a, dist(p.body.x, p.body.y, x, y) > 2.2);
      return true;
    }
  }
}
