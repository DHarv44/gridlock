// A story mission being played (game/story/story.ts runs it): who's in it, which step it's on and
// what that step keeps, who and what it spawned, and what the player's told to do now.
import { DISTRICTS, PEDS, PROPERTIES, SERVICES, VEHICLES, type VehicleSpec } from '../../../shared/packs';
import { parkingFits } from '../ai/parking';
import { buildingAt } from '../ai/doors';
import { laneOf } from '../ai/route';
import type { StoryBubble } from '../../../shared/protocol';
import type { MarkPoint } from '../../../shared/marks';
import type { SpotRef, StoryLine, StoryMission, StoryStep } from '../../../shared/story/types';
import type { Ped, Player, Vehicle } from '../entities';
import { findSpot, type Spot } from '../missions/helpers';
import { freeBay } from './bays';
import type { World } from '../world';

export interface Checkpoint {
  mission: StoryMission;
  step: number;
  vars: Record<string, number>;
  docked: number;
  route?: { state: Run['s']; remaining?: number; meters: Meter[] };
}

export interface Run {
  checkpoint?: Checkpoint;
  /** A retry regroups at the first boarding step before resuming. */
  resume?: Checkpoint;
  retrying?: boolean;
  mission: StoryMission;
  /** Whoever started it, and everyone playing it with them (the host first). */
  host: Player;
  members: Player[];
  step: number;
  /** The current step's own state: each verb keeps what it needs here. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  s: Record<string, any>;
  /** Cast id → ped id; vehicle id → vehicle id; everything spawned (let go at the end). */
  actors: Map<string, number>;
  vehicles: Map<string, number>;
  spawned: number[];
  objective: string;
  /** The objective and what it is (shared/marks.ts): one place, the one you're headed for. */
  point: MarkPoint | null;
  /** Waiting for everyone to have seen panels or a scene (storyAck id), until a time at most. */
  ack: { id: number; waiting: Set<number>; until: number } | null;
  /** Why it failed, when a verb fails it. */
  failed?: string;
  /** What was last sent for the job panel. */
  sent: string;
  /** What the run's kept (seconds late, seconds off task): steps' `if`, and "{name}" in lines. */
  vars: Record<string, number>;
  /** A clock on it (verbs/meter.ts): when it runs out (world s), and $ docked a minute over. */
  clock: { ends: number; dock: number } | null;
  /** Needs on the HUD that fill as you drive (verbs/meter.ts). */
  meters: Meter[];
  /** $ off the pay (late, time off task). */
  docked: number;
  /** A `street`'s houses' spots ("house:linda", "yard:linda"…), with the lot each is on. */
  spots?: Record<string, Spot & { lot?: number }>;
  /** Dogs guarding (verbs/guard.ts), and whoever's watching. */
  dogs?: Dog[];
  watch?: Watch | null;
  /** Vehicles the cast drive round (verbs/truck.ts). */
  loops?: Loop[];
  /** $ on top of the pay (what was handed in: verbs/heat.ts). */
  bonus?: number;
}

/** A vehicle one of the cast drives round part of town: it, its driver (a ped id), the points it
 *  picks from and the one it's heading for, and when its back doors were shot open (world s). */
export interface Loop { id: string; vid: number; pid: number; points: { x: number; y: number }[]; goal: { x: number; y: number }; opened: number; noticed: boolean; step: Extract<StoryStep, { do: 'loop' }> }

/** A dog on guard: the vehicle it is, where it guards, who it's after (a ped id), when it last bit. */
export interface Dog { id: string; vid: number; home: { x: number; y: number }; step: Extract<StoryStep, { do: 'dog' }>; after: number; bitT: number; barked: boolean }
/** Someone watching: their ped, the way they face (rad), and since when (world s: the sweep). */
export interface Watch { pid: number; face: number; t0: number; step: Extract<StoryStep, { do: 'watch' }> }

/** A need being kept (story step `meter`): how full (0–1), and whether its warning's been said. */
export interface Meter { id: string; label: string; v: number; warned: boolean; step: Extract<StoryStep, { do: 'meter' }> }

export const hostPed = (w: World, run: Run): Ped | undefined => w.peds.get(run.host.pid);
export const actorPed = (w: World, run: Run, id: string): Ped | undefined => { const n = run.actors.get(id); return n ? w.peds.get(n) : undefined; };
export const runVehicle = (w: World, run: Run, id: string): Vehicle | undefined => { const n = run.vehicles.get(id); return n ? w.vehicles.get(n) : undefined; };

/** The nearest place of a kind (a service's or property's pack id) to a point. */
function nearestPlace(w: World, id: string, x: number, y: number): { x: number; y: number; name: string; lot: number } | null {
  const all = [
    ...w.city.services.filter((p) => SERVICES[p.spec]?.id === id),
    ...w.city.properties.filter((p) => PROPERTIES[p.spec]?.id === id),
  ];
  let best: { x: number; y: number; name: string; lot: number } | null = null, bd = Infinity;
  for (const p of all) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}

/** What a spot's called, for "Go to …": a place's name (the nearest of its kind to this player). */
export function spotName(w: World, pl: Player, ref: SpotRef): string {
  const [kind, id] = ref.split(':'), me = w.peds.get(pl.pid);
  if (kind !== 'place' || !me) return '';
  const at = w.pedPos(me);
  return nearestPlace(w, id, at.x, at.y)?.name ?? '';
}

/** Where a spot is for this player (and run, for its cast and vehicles); null: nowhere yet. */
export function spotOf(w: World, pl: Player, ref: SpotRef, run?: Run): Spot | null {
  const me = w.peds.get(pl.pid);
  const at = me ? w.pedPos(me) : { x: 0, y: 0 };
  const [kind, id] = ref.split(':');
  if (kind === 'you') return me ? { x: at.x, y: at.y, angle: me.body.angle } : null;
  if (kind === 'place') { const p = nearestPlace(w, id, at.x, at.y); return p ? { x: p.x, y: p.y, angle: 0 } : null; }
  // The free bay nearest you in that place's van lot (its door, if it has none).
  if (kind === 'bay') {
    const p = nearestPlace(w, id, at.x, at.y);
    if (!p) return null;
    return freeBay(w, p.lot, at, me?.vehicle ?? 0) ?? { x: p.x, y: p.y, angle: 0 };
  }
  if (kind === 'actor' && run) { const p = actorPed(w, run, id); return p ? { ...w.pedPos(p), angle: p.body.angle } : null; }
  if (kind === 'vehicle' && run) { const v = runVehicle(w, run, id); return v ? { x: v.body.x, y: v.body.y, angle: v.body.angle } : null; }
  // The middle of a district (its blocks').
  if (kind === 'district') {
    const d = DISTRICTS.findIndex((s) => s.name.toLowerCase() === id.toLowerCase());
    const blocks = w.city.blocks.filter((b) => b.district === d);
    if (!blocks.length) return null;
    const c = blocks.reduce((s, b) => ({ x: s.x + (b.rect.x0 + b.rect.x1) / 2 / blocks.length, y: s.y + (b.rect.y0 + b.rect.y1) / 2 / blocks.length }), { x: 0, y: 0 });
    return { ...c, angle: 0 };
  }
  // A street's houses (verbs/street.ts).
  return run?.spots?.[ref] ?? null;
}

/** Somewhere to stand within `near` m of a point (a place's door): clear ground in sight of it (not
 *  through a wall), facing it. */
export function standNear(w: World, x: number, y: number, near: number): Spot {
  for (let k = 0; k < 40; k++) {
    const a = w.rng.next() * Math.PI * 2, d = w.rng.range(Math.min(1.5, near), near);
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    if (w.map.isWater(px, py) || w.statics.resolveCircle({ x: px, y: py }, 0.5) || w.statics.raycast(x, y, px, py, 1.2, false)) continue;
    return { x: px, y: py, angle: Math.atan2(y - py, x - px) };
  }
  return findSpot(w, x, y, 0.5, near);
}

/** Where to leave a vehicle for someone at a point (a place's door): a free parking space close by
 *  (its yard, a parking lot, the curb), else pulled up in the outside lane of the nearest street, across
 *  from the door (as a depot's own vans wait: systems/stationFleet.ts). */
export function parkNear(w: World, spec: VehicleSpec, x: number, y: number): Spot {
  let best: Spot | null = null, bd = 25 ** 2;
  for (const p of w.city.parking) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d >= bd) continue;
    let taken = false;
    w.vehiclesNear(p.x, p.y, 3.5, () => { taken = true; });
    if (!taken) { bd = d; best = p; }
  }
  if (best) return best;
  const { seg, t } = w.map.nearestSegment(x, y);
  const dir = (seg.axis === 'h' ? y - seg.y0 : seg.x0 - x) >= 0 ? 1 : -1;
  const lane = laneOf(w, seg, dir, seg.lanes - 1);
  const length = Math.hypot(lane.ex - lane.sx, lane.ey - lane.sy);
  const along = ((seg.axis === 'h' ? seg.x0 : seg.y0) + t - (seg.axis === 'h' ? lane.sx : lane.sy)) * dir;
  for (const offset of [0, 10, -10, 20, -20, 30, -30]) {
    const s = Math.max(8, Math.min(length - 8, along + offset));
    const p = { x: lane.sx + s * lane.hx, y: lane.sy + s * lane.hy, angle: Math.atan2(lane.hy, lane.hx) };
    if (parkingFits(w, spec, p)) return p;
  }
  return findSpot(w, x, y, 4, 60);
}

/** Lines as bubbles: who's named and where each hangs (over a cast member, or beside you). */
export function bubbles(w: World, run: Run, lines: StoryLine[]): StoryBubble[] {
  return lines.map(([who, said]) => {
    const text = said.replace(/\{(\w+)\}/g, (_, k: string) => span(run.vars[k] ?? 0));
    if (who === 'you') return ['', text, 0, ''];
    const cast = run.mission.cast[who];
    return [cast?.name ?? who, text, run.actors.get(who) ?? 0, cast?.color ?? '#5a6470'];
  });
}

/** A var said as a time: "40 seconds", "1 minute", "4 minutes". */
function span(s: number): string {
  if (s < 60) { const n = Math.max(1, Math.round(s)); return `${n} second${n === 1 ? '' : 's'}`; }
  const n = Math.round(s / 60);
  return `${n} minute${n === 1 ? '' : 's'}`;
}

/** The pack id of the walk-in place a point is inside (a diner, a gas station's kiosk), if any. */
export function placeAt(w: World, x: number, y: number): string {
  const i = buildingAt(w, x, y);
  if (!i) return '';
  return (i.property ? PROPERTIES[i.place.spec] : SERVICES[i.place.spec])?.id ?? '';
}

/** A ped archetype or vehicle by pack id (throws on a typo: the lint catches these first). */
export const archOf = (id: string): number => { const i = PEDS.findIndex((p) => p.id === id); if (i < 0) throw new Error(`story: no ped "${id}"`); return i; };
export const modelOf = (id: string): number => { const i = VEHICLES.findIndex((v) => v.id === id); if (i < 0) throw new Error(`story: no vehicle "${id}"`); return i; };

/** Seconds to read lines with no voice to time them (as hud/talk.ts reads them), plus slack. */
export const readSeconds = (texts: string[]): number => texts.reduce((t, s) => t + 1.2 + s.length * 0.055, 0) + 8;
