// Down, not out. A player killed (not drowned: combat/damage.ts killPed) lies down for
// RULES.revive.window seconds before WASTED. While down nothing can hurt them (they're dead to the
// world: damagePed, the AI and the police leave a body be) and nothing is lost yet. Another player,
// crewed or not, standing over them with the action key held for RULES.revive.hold seconds gets them
// up with RULES.revive.hp of their health and everything they had; the helper gets nothing for it.
// A medic already working a scene gets them up too (ai/tasks.ts), for the hospital fee. The window
// running out, giving up, or leaving the game is WASTED: the cash and found gear fall, the death is
// counted, the job is over, and the respawn countdown runs (systems/players.ts). Under One Life only
// WASTED ends the life (server/fate.ts).
import { dist } from '../../../shared/math';
import { RULES } from '../../../shared/packs';
import { Mode } from '../../../shared/protocol';
import { reachable } from '../ai/medicalScene';
import { deathDrops, WASTED_S } from '../combat/damage';
import type { Ped, Player } from '../entities';
import type { World } from '../world';

/** A hit this recent (s) breaks off getting someone up. */
const HIT_BREAKS = 0.25;

/** WASTED: what a death costs, then the respawn countdown. */
export function wasted(w: World, pl: Player, p: Ped): void {
  const by = pl.downBy ?? null;
  pl.down = 0;
  pl.downBy = undefined;
  reachable(p);
  deathDrops(w, p);
  pl.deaths++;
  pl.respawnT = WASTED_S;
  w.notify('kill', `${pl.name} got wasted`);
  w.onWasted(pl);
  // The kill goes to whoever put them down last (frags, the round's score, a job's target): once a life.
  w.onKill(by, p);
}

/** Up again where they lay, with what they had (`fee`: a medic's doing, paid as at the hospital). */
export function getUp(w: World, pl: Player, p: Ped, fee: boolean): void {
  pl.down = 0;
  pl.downBy = undefined;
  reachable(p); // a medic who couldn't get to them before tries again next time
  pl.mode = Mode.Foot;
  pl.respawnT = 0;
  p.dead = false;
  p.deadT = 0;
  p.hp = p.spec.hp * RULES.revive.hp;
  p.lastHitT = w.time; // their health creeps back from now (systems/players.ts)
  if (fee) pl.cash = Math.max(0, pl.cash - RULES.hospitalFee);
}

/** The nearest downed player within reach of a ped (on its floor: floors are apart on the map). */
export function downedNear(w: World, p: Ped): { pl: Player; p: Ped } | null {
  let best: { pl: Player; p: Ped } | null = null, bd = RULES.revive.reach;
  for (const o of w.players.values()) {
    if (!o.down || o.pid === p.id) continue;
    const q = w.peds.get(o.pid);
    if (!q) continue;
    const d = dist(p.body.x, p.body.y, q.body.x, q.body.y);
    if (d <= bd) { bd = d; best = { pl: o, p: q }; }
  }
  return best;
}

/** A downed player's clock (each tick, while they're down): true while they're still down. Holding
 *  the action key RULES.revive.giveUp seconds gives up (WASTED now); letting go starts it over, so a
 *  tap, or a key still being mashed from the fight, throws nothing away. */
export function downTick(w: World, pl: Player, p: Ped, dt: number): boolean {
  if (!pl.down) { pl.givingUp = undefined; return false; }
  pl.givingUp = pl.actHeld ? (pl.givingUp ?? 0) + dt : undefined;
  pl.down -= dt;
  if (pl.down <= 0 || (pl.givingUp ?? 0) >= RULES.revive.giveUp) { pl.givingUp = undefined; wasted(w, pl, p); }
  return true;
}

/** A player on their feet with the action key held over someone down: getting them up. Letting go,
 *  moving off, getting in a car or taking a hit starts it over. */
export function helpUp(w: World, pl: Player, p: Ped, dt: number): void {
  const t = pl.actHeld && !p.dead && !p.vehicle && w.time - p.lastHitT > HIT_BREAKS ? downedNear(w, p) : null;
  if (!t) { pl.reviving = undefined; return; }
  if (pl.reviving?.pl !== t.pl.id) pl.reviving = { pl: t.pl.id, t: 0 };
  pl.reviving.t += dt;
  if (pl.reviving.t < RULES.revive.hold) return;
  pl.reviving = undefined;
  getUp(w, t.pl, t.p, false);
  w.notify('info', `${pl.name} got you up`, t.pl);
  w.notify('info', `You got ${t.pl.name} up`, pl);
}

/** Giving up (the downed player's choice): WASTED now. */
export function giveUp(w: World, pl: Player): void {
  const p = w.peds.get(pl.pid);
  if (pl.down && p) wasted(w, pl, p);
}
