// Mounts (vehicles with `stamina`: horses and teams). Their wind: spent galloping, got back at a
// canter or at rest, half as fast. AI riders gallop when they chase or run. And a horse comes to
// the whistle of whoever last rode it (`comesWhenCalled`): it canters, or gallops if it's far,
// along the roads to them; from far off, or getting no closer, it comes round the nearest corner.
import { VEHICLES } from '../../../shared/packs';
import { galloping } from '../../../shared/sim/physics';
import { newDrive, routeTo } from '../ai/driving';
import type { DriveState, Player, TaskName, Vehicle } from '../entities';
import type { World } from '../world';
import { laneSpawn } from './spawnPoints';
import { graze, grazing, keepPenned } from './graze';
import { bolting, isLame, updateSpook } from './spook';
import { followLeader, leadAtHand, rides } from './tack';
import { storedHorse, unboxHorse } from './horseboxes';

/** Tasks an AI rider gallops for. */
const HURRY = new Set<TaskName>(['pursue', 'respond', 'flee', 'attack']);
/** Wind comes back at this share of the rate it's spent, unless the mount says (stamina.recover). */
const RECOVER = 0.5;
/** A called horse stops this close (m). */
const ARRIVE = 4;

export function updateMounts(w: World, dt: number): void {
  for (const v of w.vehicles.values()) {
    const st = v.spec.stamina;
    if (!st) continue;
    const driver = v.seats[0] ? w.peds.get(v.seats[0]) : undefined;
    if (driver?.player && v.spec.comesWhenCalled) adopt(w, driver.player, v);
    if (driver && !driver.player && driver.ai) v.ctl.sprint = canGallop(v) && HURRY.has(driver.ai.task);
    if (v.calledBy && v.rearT <= 0 && !bolting(v)) lead(w, v, dt);
    if (v.ledBy && v.rearT <= 0 && !bolting(v)) followLeader(w, v); // led on foot (systems/tack.ts)
    // Livestock left to itself grazes (systems/graze.ts), unless it's rearing or bolting.
    if (grazing(v) && v.rearT <= 0 && !bolting(v)) graze(w, v, dt);
    updateSpook(w, v, dt); // rearing, bolting, limping (systems/spook.ts) override the above
    keepPenned(w, v); // a zoo animal stays in its pen, whatever it's doing
    // Its saddle (or none) says how fast a gallop spends its wind (systems/tack.ts).
    if (galloping(v.body, v.spec, v.ctl.sprint)) v.stamina = Math.max(0, v.stamina - dt * rides(v).wind);
    else v.stamina = Math.min(st.gallop, v.stamina + dt * (st.recover ?? RECOVER));
    if (v.stamina <= 0) v.blown = true;
    else if (v.blown && v.stamina >= st.gallop * WINDED) v.blown = false;
  }
}

/** A blown horse canters until it has this share of its wind back. */
const WINDED = 0.3;

/** Whether a mount can be asked for a gallop now. */
export const canGallop = (v: Vehicle): boolean => !v.blown && v.stamina > 0 && !isLame(v);

/** The horse a player is riding becomes theirs to whistle for (kept in the world while it is). */
function adopt(w: World, pl: Player, v: Vehicle): void {
  if (pl.mount === v.id) return;
  const old = pl.mount ? w.vehicles.get(pl.mount) : undefined;
  if (old && !old.owner) old.persistent = false;
  pl.mount = v.id;
  v.persistent = true;
}

/** The whistle (BTN.call, on foot): their last horse sets off toward them. With it already at
 *  their side they take it by the lead instead, and whistling again lets it go (systems/tack.ts). */
export function callMount(w: World, pl: Player): void {
  if (!VEHICLES.some((s) => s.comesWhenCalled) || w.time < (pl.callT ?? 0)) return;
  pl.callT = w.time + 1.5;
  if (leadAtHand(w, pl)) return;
  let v = pl.mount ? w.vehicles.get(pl.mount) : undefined;
  // None about: one riding in a trailer nearby comes down the ramp, else one in storage is brought
  // around (systems/horseboxes.ts).
  if (!v || v.wrecked) v = unboxHorse(w, pl) ?? storedHorse(w, pl);
  if (!v) { w.notify('info', 'No horse answers your whistle.', pl); return; }
  come(w, pl, v, 'You whistle for your horse.');
}

/** The phone's Cars app, for one horse of yours (`model`): that one comes to you, from wherever it
 *  is or out of storage, so one of several can be picked. */
export function callHorse(w: World, pl: Player, model: number): void {
  if (w.time < (pl.callT ?? 0)) return;
  pl.callT = w.time + 1.5;
  const p = w.peds.get(pl.pid);
  if (!p || p.dead || p.vehicle) return;
  const id = VEHICLES[model]?.id, mine = [...w.registry.owned('player:' + pl.ownerKey) ?? []].filter((r) => r.model === id);
  const v = mine.map((r) => w.registry.liveVehicle(r.vin)).find((o) => o && !o.wrecked) ?? storedHorse(w, pl, id);
  if (!v) { w.notify('info', mine.some((r) => r.boxedIn) ? 'It\'s riding in your trailer: whistle for it there.' : 'You don\'t own one of those.', pl); return; }
  pl.mount = v.id;
  v.persistent = true;
  come(w, pl, v, `Your ${v.spec.name} is on its way.`);
}

/** Sets `v` off toward `pl`, unless someone's riding or leading it. */
function come(w: World, pl: Player, v: Vehicle, say: string): void {
  if (v.seats.some((s) => s)) { w.notify('info', 'Someone is riding your horse.', pl); return; }
  if (v.ledBy) { w.notify('info', v.ledBy === pl.id ? 'You\'re leading it already.' : 'Someone is leading your horse.', pl); return; }
  v.calledBy = pl.id;
  progress.delete(v);
  routes.delete(v);
  w.notify('info', say, pl);
}

function stop(v: Vehicle): void {
  v.calledBy = 0;
  v.ctl.throttle = 0; v.ctl.steer = 0; v.ctl.sprint = false;
}

/** How close a called horse has got to its rider, and how long since it last got closer (s). */
const progress = new WeakMap<Vehicle, { best: number; t: number }>();
/** No closer in this long (against a building, a rock, circling a fence): it's stuck. */
const STUCK_S = 6;

/** A called horse heads for its rider. */
function lead(w: World, v: Vehicle, dt: number): void {
  const pl = w.players.get(v.calledBy);
  const p = pl ? w.peds.get(pl.pid) : undefined;
  if (!p || p.dead || p.vehicle || v.wrecked || v.seats.some((s) => s)) { stop(v); return; }
  const at = w.pedPos(p);
  let dx = at.x - v.body.x, dy = at.y - v.body.y, d = Math.hypot(dx, dy);
  let prog = progress.get(v);
  if (!prog) progress.set(v, (prog = { best: d, t: 0 }));
  if (d < prog.best - 1) { prog.best = d; prog.t = 0; } else prog.t += dt;
  // From far off, or stuck: it appears on a road nearby instead (round a corner if it was far,
  // closer in if it was already close).
  if (d > 220 || (d > ARRIVE + 1 && prog.t > STUCK_S)) {
    // Far off: round a corner well out. Stuck: round the nearest corner, closer in than it was.
    const s = d > 220 ? laneSpawn(w, at.x, at.y, 45, 80, at) : laneSpawn(w, at.x, at.y, 6, Math.max(12, Math.min(25, d * 0.6)), at);
    if (s) {
      v.body.x = s.x; v.body.y = s.y; v.body.angle = s.angle; v.body.vx = 0; v.body.vy = 0; v.body.av = 0; v.idleT = 0;
      dx = at.x - v.body.x; dy = at.y - v.body.y; d = Math.hypot(dx, dy);
    }
    progress.set(v, { best: d, t: 0 });
    routes.delete(v);
  }
  if (d < ARRIVE) { stop(v); return; }
  // Along the roads round the buildings, as a rider would take it, then straight up to them.
  let route = routes.get(v);
  if (!route) routes.set(v, (route = newDrive(w, v)));
  const gallop = d > 40 && canGallop(v);
  routeTo(w, v, route, at.x, at.y, dt, { stopAt: ARRIVE - 1, ram: false, speed: gallop ? undefined : v.spec.gaits?.canter });
  v.ctl.sprint = gallop;
}

/** A called horse's way along the roads. */
const routes = new WeakMap<Vehicle, DriveState>();
