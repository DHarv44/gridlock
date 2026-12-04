// Jobs indoors: who keeps watch, and what they do when they see you (missions/kinds.ts posts them).
// Upstairs, a lookout (target.lookout) stands in the lobby by the stairs and the elevator, facing the
// front door; on the job's floor one guard faces the elevator (or the stairs' landing) and the rest stay
// by the mark. Each sees what's in front of him, clear of walls, and anyone right beside him; seeing
// you for a moment is enough. A guard who sees you shouts and goes for you, and the floor is up in
// arms. The lookout shouts too, and radios up a moment later unless he's down first. Up in arms, the
// guards come for you and the mark makes a run for it: down and out of the front door into the
// street, and far enough off, he's got away. Come in another way (down the stairs from the roof)
// and nobody's watching it.
import { angleDiff, dist, type Rect } from '../../../shared/math';
import { FACTIONS, MISSIONS } from '../../../shared/packs';
import type { StoryBubble } from '../../../shared/protocol';
import { floorOf } from '../../../shared/world/levels';
import { setTask } from '../ai/tasks';
import { liftOn } from '../systems/lifts';
import type { MissionState, Ped, Player } from '../entities';
import { removePed } from '../factory';
import type { World } from '../world';
import { floorPath, straight } from './floorPath';
import { castHand } from './crew';
import { factionName, type Spot } from './helpers';
import { clearNear, type Indoors } from './indoors';

export type Role = 'lookout' | 'guard' | 'mark';
export interface Watcher { id: number; role: Role; seen: number }
export interface Watch {
  list: Watcher[];
  /** When the floor went up in arms (world time; 0 not yet), and when the lookout's radio gets
   *  through (0: he hasn't seen you). */
  alarm: number; radioAt: number;
  /** Last tick's world time (for how long each has been looking at you). */
  t: number;
  /** The mark's way out once he runs, leg by leg (escapePath); empty once he's out. Where he was a
   *  moment ago, and when to look again (no further on: a fresh way out). */
  path?: Leg[];
  check?: { t: number; x: number; y: number };
  /** When he came out of the front door. */
  outAt?: number;
  /** A sit-down (missions/sitDown.ts): whether the doorman sent you up, and when the floor's warning
   *  to put your gun away runs out (0: no warning out). */
  meet?: { expected: boolean; gunAt: number };
  /** A stash (missions/stash.ts): the package where it was, the sitter running with it, or dropped
   *  where he fell. */
  stash?: 'there' | 'held' | 'dropped';
}
/** A point on the way out; `down`: the way down to the lobby (the elevator, the stairs' landing). */
export interface Leg { x: number; y: number; down?: boolean }

/** How far a watcher sees (m), how wide (each side of where he faces), how near he notices you
 *  whichever way he faces, and how long he has to see you for (s). */
const SIGHT = 15, CONE = 1.15, BESIDE = 2.2;
/** Further above or below him than this (m) and he doesn't see you (up on the roof over his head). */
const LEVEL = 1.5;
export const SEE_T = 0.6;
/** How long the lookout takes to get on the radio once he's seen you (s). */
const RADIO_T = 1.8;
/** How far from the front door the mark has to get to be gone (m), or how long out of it (s), with
 *  nobody on his heels (within CHASE, m); and who hears a shout (m). */
const GONE = 25, OUT_T = 4, CHASE = 20, HEAR = 40;
/** How near the way down a mark on the run has to get to take it (m). */
const TAKE_LIFT = 2.6;
/** Someone this near (m) on his floor and he stops running to fight them. */
const CORNERED = 6;
/** How often (s) a mark on the run is checked for getting nowhere. */
const REPLAN_T = 2;
/** On the run: this near a point on his way (m) and he's past it; how many points ahead he looks
 *  for one he can run straight at. */
const PASS = 0.4, LOOK = 8;

export const face = (from: { x: number; y: number }, to: { x: number; y: number }) => Math.atan2(to.y - from.y, to.x - from.x);

/** Posts the watch round a job upstairs: the mark already spawned, `guards` more on his floor
 *  (the first facing the way up), and a lookout in the lobby if the job has one. */
export function postWatch(w: World, st: MissionState, ind: Indoors, mark: Ped, guards: number, lookout: boolean): void {
  const wt: Watch = { list: [{ id: mark.id, role: 'mark', seen: 0 }], alarm: 0, radioAt: 0, t: w.time };
  st.watch = wt;
  for (let k = 0; k < guards; k++) {
    const s = k === 0 ? clearNear(w, ind, ind.entry.x, ind.entry.y, 2.4) : clearNear(w, ind, ind.spot.x, ind.spot.y, 3);
    if (!s) continue;
    const g = castHand(w, st, ind, 'guard', k, { ...s, angle: k === 0 ? face(s, ind.entry) : face(ind.spot, s) });
    wt.list.push({ id: g.id, role: 'guard', seen: 0 });
  }
  const s = lookout && ind.floor > 0 ? lobbyPost(w, ind.building) : null;
  if (!s) return;
  const l = castHand(w, st, ind, 'lookout', 0, s);
  wt.list.push({ id: l.id, role: 'lookout', seen: 0 });
}

/** Where a lookout stands in a lobby: out between the way up (the elevator, the stairs) and the front
 *  door, where he can see in through the door, facing it. Null: nowhere in sight of it. */
function lobbyPost(w: World, i: Indoors['building']): Spot | null {
  const foot = i.lift ?? i.stairs?.landing, door = i.place;
  if (!foot) return null;
  const cx = (i.room.x0 + i.room.x1) / 2, cy = (i.room.y0 + i.room.y1) / 2, n = Math.hypot(cx - door.x, cy - door.y) || 1;
  const inDoor = { x: door.x + ((cx - door.x) / n) * 1.2, y: door.y + ((cy - door.y) / n) * 1.2 };
  const lobby = { rect: i.room, walls: i.walls, props: i.props };
  // Between the stairs and the door; failing that (a long lobby, a clutter of furniture), a few
  // steps in from the door, toward the stairs or into the room.
  const along = (a: { x: number; y: number }, d: number) => { const k = d / (dist(a.x, a.y, inDoor.x, inDoor.y) || 1); return { x: inDoor.x + (a.x - inDoor.x) * k, y: inDoor.y + (a.y - inDoor.y) * k }; };
  const tries = [0.45, 0.3, 0.6, 0.2, 0.75].map((t) => ({ x: foot.x + (inDoor.x - foot.x) * t, y: foot.y + (inDoor.y - foot.y) * t }));
  for (const d of [4, 6, 8, 3]) tries.push(along(foot, d), along({ x: cx, y: cy }, d));
  for (const p of tries) {
    const s = clearNear(w, lobby, p.x, p.y, 0.8);
    if (s && dist(s.x, s.y, inDoor.x, inDoor.y) < SIGHT - 2 && !w.statics.raycast(s.x, s.y, inDoor.x, inDoor.y, 1.2)) return { ...s, angle: face(s, inDoor) };
  }
  return null;
}

/** Each tick of the job: who's seen you, the radio, the alarm, the mark's run. 'fail': he got away. */
export function watchTick(w: World, pl: Player, st: MissionState): 'fail' | null {
  const wt = st.watch, ind = st.indoors;
  if (!wt || !ind) return null;
  const dt = Math.max(0, w.time - wt.t);
  wt.t = w.time;
  if (!wt.alarm) {
    for (const s of wt.list) {
      const g = w.peds.get(s.id);
      if (!g || g.dead) continue;
      const who = sees(w, g);
      if (!who) { s.seen = Math.max(0, s.seen - dt); continue; }
      s.seen += who.close ? SEE_T : dt;
      if (s.seen < SEE_T || g.ai!.task === 'attack') continue;
      // The mark doesn't stand and fight: he runs (raise).
      if (s.role !== 'mark') { shout(w, st, g, 'spot'); setTask(g, 'attack', who.p.id); }
      if (s.role !== 'lookout') { raise(w, st, who.p); break; }
      if (!wt.radioAt) wt.radioAt = w.time + RADIO_T;
    }
    // A fight on the floor already (one of them shot at, or down): they all know.
    const fight = wt.list.find((s) => s.role !== 'lookout' && (!w.peds.get(s.id) || w.peds.get(s.id)!.dead || w.peds.get(s.id)!.ai?.task === 'attack'));
    if (!wt.alarm && fight) raise(w, st, w.peds.get(pl.pid));
    if (!wt.alarm && wt.radioAt && w.time >= wt.radioAt) {
      const l = w.peds.get(wt.list.find((s) => s.role === 'lookout')?.id ?? 0);
      if (l && !l.dead) { shout(w, st, l, 'radio'); raise(w, st, w.peds.get(pl.pid)); } else wt.radioAt = 0;
    }
  }
  return wt.alarm ? run(w, pl, st) : null;
}

/** The nearest player a watcher can see right now, and whether they're right beside him. */
export function sees(w: World, g: Ped): { p: Ped; close: boolean } | null {
  for (const o of w.players.values()) {
    const t = w.peds.get(o.pid);
    // Not someone up on the roof over his head (or down in the street below it).
    if (!t || t.dead || Math.abs(t.body.alt - g.body.alt) > LEVEL) continue;
    const pos = w.pedPos(t), d = dist(g.body.x, g.body.y, pos.x, pos.y);
    if (d > SIGHT) continue;
    const close = d < BESIDE;
    if (!close && Math.abs(angleDiff(g.aim, face(g.body, pos))) > CONE) continue;
    if (w.statics.raycast(g.body.x, g.body.y, pos.x, pos.y, 1.2)) continue;
    return { p: t, close };
  }
  return null;
}

/** Up in arms: the guards go for whoever set it off, and the mark makes a run for it. */
export function raise(w: World, st: MissionState, who: Ped | undefined): void {
  const wt = st.watch!;
  wt.alarm = w.time;
  for (const s of wt.list) {
    const g = w.peds.get(s.id);
    if (!g || g.dead) continue;
    if (s.role === 'mark') { shout(w, st, g, 'run'); continue; }
    if (who && g.ai!.task !== 'attack') setTask(g, 'attack', who.id);
  }
}

/** The mark on the run: for the front door and out, then away from it down the street; gone once
 *  he's far enough off. A fight he's in he fights. */
function run(w: World, pl: Player, st: MissionState): 'fail' | null {
  const m = w.peds.get(st.focus), door = st.indoors!.building.place;
  if (!m || m.dead) return null;
  // Cornered (someone close on his floor he's fighting), he fights; anyone further off, he runs from.
  const foe = m.ai!.task === 'attack' ? w.peds.get(m.ai!.target) : undefined;
  if (foe && foe.player && !foe.dead && dist(m.body.x, m.body.y, foe.body.x, foe.body.y) < CORNERED) return null;
  const wt = st.watch!;
  // Held up somewhere (pushed off his line, someone in the way): a fresh way out from where he is.
  if (wt.path?.length && w.time >= (wt.check?.t ?? 0)) {
    if (wt.check && dist(m.body.x, m.body.y, wt.check.x, wt.check.y) < 0.5) wt.path = undefined;
    wt.check = { t: w.time + REPLAN_T, x: m.body.x, y: m.body.y };
  }
  wt.path ??= escapePath(w, st, m);
  if (wt.path.length) {
    // Leg by leg: on past one once he's at it, or once he can walk straight to one further on (never
    // past the way down, which he has to reach).
    for (;;) {
      const at = wt.path[0];
      if (wt.path.length > 1 && dist(m.body.x, m.body.y, at.x, at.y) < (at.down ? TAKE_LIFT : PASS)) {
        wt.path.shift();
        // The way down (the elevator, or the stairs' landing): down he goes, to the lobby's.
        if (at.down) { const d = liftOn(st.indoors!.building, 0) ?? at; m.body.x = d.x; m.body.y = d.y; m.body.vx = m.body.vy = 0; }
        continue;
      }
      let k = 0;
      while (k + 1 < Math.min(wt.path.length, LOOK) && !wt.path[k].down && straight(w, m.body, wt.path[k + 1])) k++;
      if (!k) break;
      wt.path.splice(0, k);
    }
    const to = wt.path[0];
    if (wt.path.length === 1 && dist(m.body.x, m.body.y, to.x, to.y) < 1.2) wt.path = [];
    else if (m.ai!.post?.x !== to.x || m.ai!.post.y !== to.y || m.ai!.task !== 'stand') { m.ai!.post = { x: to.x, y: to.y, angle: 0, exact: true, run: true, straight: true }; setTask(m, 'stand'); }
    return null;
  }
  // Out of the front door (his way spent): off down the street, the sidewalk, an alley, wherever.
  if (floorOf(m.body.x) > 0) return null;
  let chaser: { x: number; y: number } | undefined, near = CHASE;
  for (const o of w.players.values()) {
    const t = w.peds.get(o.pid), q = t && !t.dead ? w.pedPos(t) : undefined;
    if (q && dist(q.x, q.y, m.body.x, m.body.y) < near) { near = dist(q.x, q.y, m.body.x, m.body.y); chaser = q; }
  }
  wt.outAt ??= w.time;
  if (!chaser && (dist(m.body.x, m.body.y, door.x, door.y) > GONE || w.time - wt.outAt > OUT_T)) {
    removePed(w, m);
    w.notify('info', `${st.name} got away.`, pl);
    return 'fail';
  }
  // Away from whoever's on his heels; with nobody, away from the building (not just the door,
  // which would put him back against its wall).
  m.ai!.post = null;
  const r = st.indoors!.building.room, from = chaser ?? { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
  if (m.ai!.task !== 'flee') setTask(m, 'flee', 0, from.x, from.y);
  else { m.ai!.tx = from.x; m.ai!.ty = from.y; }
  return null;
}

/** The mark's way out from where he is, in straight legs (missions/floorPath.ts): round the floor
 *  to the way down (`down`: taking it puts him in the lobby), across the lobby, and out of the
 *  front door into the street. Where no way round is found, straight at each in turn. */
function escapePath(w: World, st: MissionState, m: Ped): Leg[] {
  const ind = st.indoors!, i = ind.building, door = i.place;
  const cx = (i.room.x0 + i.room.x1) / 2, cy = (i.room.y0 + i.room.y1) / 2, n = Math.hypot(cx - door.x, cy - door.y) || 1;
  const outside = { x: door.x - ((cx - door.x) / n) * 3, y: door.y - ((cy - door.y) / n) * 3 };
  const grow = (r: Rect, k: number): Rect => ({ x0: r.x0 - k, y0: r.y0 - k, x1: r.x1 + k, y1: r.y1 + k });
  const out: Leg[] = [];
  const fl = ind.floor > 0 && floorOf(m.body.x) > 0 ? i.floors[floorOf(m.body.x) - 1] : undefined;
  let from: { x: number; y: number } = m.body;
  if (fl) {
    out.push(...(floorPath(w, m.body, fl.lift, grow(fl.rect, 0.5)) ?? [fl.lift]));
    out[out.length - 1] = { x: fl.lift.x, y: fl.lift.y, down: true };
    from = liftOn(i, 0) ?? door;
  }
  out.push(...(floorPath(w, from, outside, grow(i.room, 4)) ?? [door, outside]));
  return out;
}

/** One of them says something (target.lines), over his head, to every player in earshot. */
export function shout(w: World, st: MissionState, g: Ped, kind: 'spot' | 'radio' | 'run' | 'greet' | 'gun'): void {
  const lines = MISSIONS[st.spec].target?.lines?.[kind];
  if (!lines?.length) return;
  const text = lines[Math.floor(w.rng.next() * lines.length)];
  const said: StoryBubble = [g.id === st.focus ? st.name : factionName(g.faction), text, g.id, FACTIONS.find((f) => f.id === g.faction)?.color ?? '#5a6470'];
  for (const o of w.players.values()) {
    const t = w.peds.get(o.pid);
    if (!t) continue;
    const q = w.pedPos(t);
    if (dist(q.x, q.y, g.body.x, g.body.y) < HEAR) o.send({ t: 'storyLines', lines: [said] });
  }
}
