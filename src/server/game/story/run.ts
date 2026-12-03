// A story mission being played (game/story/story.ts runs it): who's in it, which step it's on and
// what that step keeps, who and what it spawned, and what the player's told to do now.
import { PEDS, PROPERTIES, SERVICES, VEHICLES } from '../../../shared/packs';
import type { StoryBubble } from '../../../shared/protocol';
import type { SpotRef, StoryLine, StoryMission } from '../../../shared/story/types';
import type { Ped, Player, Vehicle } from '../entities';
import { findSpot, type Spot } from '../missions/helpers';
import type { World } from '../world';

export interface Run {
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
  point: { x: number; y: number } | null;
  /** Waiting for everyone to have seen panels or a scene (storyAck id), until a time at most. */
  ack: { id: number; waiting: Set<number>; until: number } | null;
  /** Why it failed, when a verb fails it. */
  failed?: string;
  /** What was last sent for the job panel. */
  sent: string;
}

export const hostPed = (w: World, run: Run): Ped | undefined => w.peds.get(run.host.pid);
export const actorPed = (w: World, run: Run, id: string): Ped | undefined => { const n = run.actors.get(id); return n ? w.peds.get(n) : undefined; };
export const runVehicle = (w: World, run: Run, id: string): Vehicle | undefined => { const n = run.vehicles.get(id); return n ? w.vehicles.get(n) : undefined; };

/** The nearest place of a kind (a service's or property's pack id) to a point. */
function nearestPlace(w: World, id: string, x: number, y: number): { x: number; y: number } | null {
  const all = [
    ...w.city.services.filter((p) => SERVICES[p.spec]?.id === id),
    ...w.city.properties.filter((p) => PROPERTIES[p.spec]?.id === id),
  ];
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (const p of all) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}

/** Where a spot is for this player (and run, for its cast and vehicles); null: nowhere yet. */
export function spotOf(w: World, pl: Player, ref: SpotRef, run?: Run): Spot | null {
  const me = w.peds.get(pl.pid);
  const at = me ? w.pedPos(me) : { x: 0, y: 0 };
  const [kind, id] = ref.split(':');
  if (kind === 'you') return me ? { x: at.x, y: at.y, angle: me.body.angle } : null;
  if (kind === 'place') { const p = nearestPlace(w, id, at.x, at.y); return p ? { ...p, angle: 0 } : null; }
  if (kind === 'actor' && run) { const p = actorPed(w, run, id); return p ? { ...w.pedPos(p), angle: p.body.angle } : null; }
  if (kind === 'vehicle' && run) { const v = runVehicle(w, run, id); return v ? { x: v.body.x, y: v.body.y, angle: v.body.angle } : null; }
  return null;
}

/** A spot on the pavement within `near` m of a point. */
export const pavementNear = (w: World, x: number, y: number, near: number): Spot => findSpot(w, x, y, 0.5, near);

/** Lines as bubbles: who's named and where each hangs (over a cast member, or beside you). */
export function bubbles(w: World, run: Run, lines: StoryLine[]): StoryBubble[] {
  return lines.map(([who, text]) => {
    if (who === 'you') return ['', text, 0, ''];
    const cast = run.mission.cast[who];
    return [cast?.name ?? who, text, run.actors.get(who) ?? 0, cast?.color ?? '#5a6470'];
  });
}

/** A ped archetype or vehicle by pack id (throws on a typo: the lint catches these first). */
export const archOf = (id: string): number => { const i = PEDS.findIndex((p) => p.id === id); if (i < 0) throw new Error(`story: no ped "${id}"`); return i; };
export const modelOf = (id: string): number => { const i = VEHICLES.findIndex((v) => v.id === id); if (i < 0) throw new Error(`story: no vehicle "${id}"`); return i; };

/** Seconds to read lines with no voice to time them (as hud/talk.ts reads them), plus slack. */
export const readSeconds = (texts: string[]): number => texts.reduce((t, s) => t + 1.2 + s.length * 0.055, 0) + 8;
