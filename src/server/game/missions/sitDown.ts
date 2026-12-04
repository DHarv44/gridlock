// A sit-down (MissionSpec.target.guards): the rival's man waits for you up in an office, his crew on
// the floor and a doorman in the lobby, all under a truce (ai.truce). The way in matters: walk in the
// front door and the doorman sees you, sends you up and they're expecting you; turn up on the floor
// any other way (over the roof, the back stairs) and to them you're a hitman. A gun out where they
// can see it gets you one warning to put it away. A gun still out, a stranger on the floor, or anyone
// hurt, and they go for you and the meeting's off. Posted by missions/watch.ts postWatch; checked
// each tick from missions/meet.ts.
import { UNARMED } from '../../../shared/packs';
import type { MissionState, Ped, Player } from '../entities';
import type { World } from '../world';
import { face, raise, SEE_T, sees, shout } from './watch';

/** How long they give you to put a gun away (s). */
const GUN_T = 2.5;

const armed = (p: Ped) => { const h = p.weapons[p.wi]; return !!h && h.w !== UNARMED; };

/** Puts the sit-down's watch under the truce. */
export function truce(w: World, st: MissionState): void {
  for (const s of st.watch?.list ?? []) { const g = w.peds.get(s.id); if (g?.ai) g.ai.truce = true; }
  if (st.watch) st.watch.meet = { expected: false, gunAt: 0 };
}

/** Each tick of a sit-down: who's seen you and how you came. 'fail': it's off. */
export function sitDownTick(w: World, pl: Player, st: MissionState): 'fail' | null {
  const wt = st.watch, m = wt?.meet;
  if (!wt || !m) return null;
  if (wt.alarm) return 'fail';
  const dt = Math.max(0, w.time - wt.t);
  wt.t = w.time;
  for (const s of wt.list) {
    const g = w.peds.get(s.id);
    // Anyone of theirs hurt, down or fighting: it's off.
    if (!g || g.dead || g.ai?.task === 'attack' || w.peds.get(g.lastHitBy)?.player) return off(w, st, w.peds.get(pl.pid));
    const who = sees(w, g);
    if (!who) { s.seen = Math.max(0, s.seen - dt); continue; }
    s.seen += who.close ? SEE_T : dt;
    if (s.seen < SEE_T) continue;
    if (s.role === 'lookout') {
      if (!m.expected) { m.expected = true; shout(w, st, g, 'greet'); }
      continue;
    }
    // On his floor they watch you all the way in.
    if (s.role === 'guard') g.aim = face(g.body, who.p.body);
    if (!m.expected) { shout(w, st, g, 'spot'); return off(w, st, who.p); }
    if (!armed(who.p)) continue;
    if (!m.gunAt) { m.gunAt = w.time + GUN_T; shout(w, st, g, 'gun'); }
    else if (w.time >= m.gunAt) return off(w, st, who.p);
  }
  // Gun put away: the warning's done with.
  const me = w.peds.get(pl.pid);
  if (m.gunAt && me && !armed(me)) m.gunAt = 0;
  return null;
}

/** The meeting's off: the truce is over and the floor goes for whoever set it off. */
function off(w: World, st: MissionState, who: Ped | undefined): 'fail' {
  for (const s of st.watch!.list) { const g = w.peds.get(s.id); if (g?.ai) g.ai.truce = false; }
  raise(w, st, who);
  return 'fail';
}
