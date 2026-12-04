// The people of a job upstairs are the city's own (census.ts), not made up for it
// (MissionSpec.target.crew):
// - the {target} lives in the building or works there: a receptionist keeping a gang's books on
//   the side, a tenant sitting on a package in his apartment (nobody there who fits: the nearest who does);
// - the neighbors out at their doors are the floor's tenants;
// - the lookout and the guards are hired for the day, each onto a post of their own on the city's
//   roster (serviceRoster.ts addPost) as a profession (a doorman, a security guard, gang muscle):
//   work on the side for someone nearby whose own shift is clear of it ("Office worker & Gang
//   muscle"), one hand per household. The posts go when the job does (helpers.ts release).
// Each is who they are in the census: inspected, "Name · Gang muscle". Killed, they're dead in the
// census, and their family mourns them (lifeEvents.ts). With no census (a bare world), the rival's
// own turn out instead.
import { MISSIONS, PEDS, PROFESSIONS, pedWith, type CrewJob } from '../../../shared/packs';
import { outAlone, scheduledLot, type Resident } from '../census';
import type { MissionState, Ped } from '../entities';
import { setTask } from '../ai/tasks';
import { spawnPed } from '../factory';
import { GIG } from '../serviceRoster';
import type { World } from '../world';
import { archetypeOf, ON_JOB, spawnMark, type Spot } from './helpers';
import type { Indoors } from './indoors';

let gigs = 0;

const crewOf = (st: MissionState) => MISSIONS[st.spec].target?.crew;
const dressOf = (arch: string | undefined) => {
  const i = arch === undefined ? -1 : PEDS.findIndex((p) => p.id === arch);
  return i >= 0 ? i : Math.max(0, pedWith('civilian'));
};

/** Out on a job already, at the wheel, or (as a corpse) beyond hiring. */
function busy(w: World, r: Resident): boolean {
  const p = w.services?.pool?.live(r);
  return !!p && (!!p.duty || p.persistent || !!p.vehicle || p.dead);
}

/** Someone grown who lives at `lot` ('home') or works there ('work'), the first of `from` with
 *  anyone, and is free to be had; with `near`, failing those, whoever fits who lives nearest.
 *  Undefined: nobody (no census, or nobody there). */
export function local(w: World, lot: number, from: ('home' | 'work')[], gender?: 'male' | 'female', near = false): Resident | undefined {
  const census = w.services?.census;
  if (!census || !w.services?.pool) return;
  const lives = (r: Resident) => { const h = census.households[r.household - 1]; return h.lot === lot && !h.gone && !h.owner; };
  const works = (r: Resident) => r.job?.lot === lot || r.side?.lot === lot;
  const free = census.residents.filter((r) => !r.deceased && outAlone(r) && !r.commuteVin && !r.pickupVin &&
    !!r.identity?.name && (!gender || r.identity.gender === gender) && !busy(w, r));
  // Whoever's day has them there now first (at home, at work), else anyone who lives or works there.
  const now = (r: Resident) => scheduledLot(census, r, w.gameMinutes) === lot;
  for (const there of from) {
    const all = free.filter(there === 'home' ? lives : works), here = all.filter(now), list = here.length ? here : all;
    if (list.length) return list[Math.floor(w.rng.next() * list.length)];
  }
  if (!near) return;
  const mid = (l: number) => { const r = w.city.lots[l].rect; return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 }; };
  const at = mid(lot), d = (r: Resident) => { const m = mid(census.households[r.household - 1].lot); return Math.hypot(m.x - at.x, m.y - at.y); };
  let best: Resident | undefined, nearest = Infinity;
  for (const r of free) if (d(r) < nearest && !census.households[r.household - 1].owner) { nearest = d(r); best = r; }
  return best;
}

/** Puts a resident in the world for the job, standing at `at` in `dress` (their own clothes if not
 *  given), on `duty` so the street's routines leave them be till it's over. */
function cast(w: World, st: MissionState, r: Resident, at: Spot, dress?: number, duty = ON_JOB): Ped {
  const pool = w.services!.pool;
  const was = pool.live(r);
  if (was) pool.unload(was);
  const p = spawnPed(w, dress ?? dressOf(r.archetype), at.x, at.y, at.angle);
  p.duty = duty;
  pool.bind(r, p);
  p.persistent = true;
  p.ai!.post = { x: at.x, y: at.y, angle: at.angle };
  setTask(p, 'stand');
  st.targets.push(p.id);
  return p;
}

/** The job's {target} at `at`: someone who lives or works in the building, in the rival's colors or
 *  their own clothes; the job's called after them. */
export function castTarget(w: World, st: MissionState, ind: Indoors, at: Spot, hpMul: number): Ped {
  const crew = crewOf(st);
  const r = crew && local(w, ind.building.place.lot, crew.target === 'home' ? ['home', 'work'] : ['work', 'home'], crew.gender, true);
  if (!crew || !r) return spawnMark(w, st, st.rival, at, hpMul);
  const p = cast(w, st, r, at, crew.colours ? archetypeOf(st.rival) : undefined);
  p.hp *= hpMul;
  st.name = r.identity!.name;
  return p;
}

/** A neighbor out at their door at `at`: one of the building's tenants. Null: nobody lives there. */
export function castNeighbour(w: World, st: MissionState, ind: Indoors, at: Spot): Ped | null {
  const r = local(w, ind.building.place.lot, ['home']);
  return r ? cast(w, st, r, at) : null;
}

/** One of the watch (`role` 'lookout' or 'guard', the `n`th) at `at`: hired for the job as the
 *  profession it says. */
export function castHand(w: World, st: MissionState, ind: Indoors, role: 'lookout' | 'guard', n: number, at: Spot): Ped {
  const crew = crewOf(st), job: CrewJob | undefined = role === 'lookout' ? crew?.lookout : crew?.guards;
  const roster = w.services, spec = job && PROFESSIONS.find((p) => p.id === job.profession);
  if (!job || !spec || !roster?.pool) return spawnMark(w, st, st.rival, at, 1);
  const lot = ind.building.place.lot, key = `${GIG}${++gigs}/${role}/${n}`;
  // Not all one family: the households already giving this job a hand are hired from last.
  const hands = (st.crew ?? []).flatMap((c) => roster.posts.get(c.lot + '/' + c.key)?.staff ?? []);
  const families = new Set(hands.flatMap((h) => (h ? [h.household] : [])));
  // A day's work on the side: whoever's free of their own shift for it (a town where everyone grown
  // works has nobody idle), else someone out of work.
  const post = roster.addPost(lot, key, spec.id, [Math.floor(w.gameMinutes / 60) * 60], true, families);
  (st.crew ??= []).push({ lot, key });
  const r = post.staff[0];
  if (!r || r.deceased || busy(w, r)) return spawnMark(w, st, st.rival, at, 1);
  return cast(w, st, r, at, job.colours ? archetypeOf(st.rival) : dressOf(spec.arch), key);
}
