// The helper's side of getting someone up (server/game/systems/revive.ts): a downed player, or anyone
// else lying revivable (PF.revivable), within reach of you on foot, and the line the action prompt
// shows for them.
import { PEDS, RULES } from '../../shared/packs';
import { EK, Mode, PF, type PlayerInfo, type YouState } from '../../shared/protocol';
import type { ViewEntity } from '../net/entities';

/** The prompt shows only inside the server's reach (where holding works); once up, it stays until
 *  this much past it, so it doesn't flicker on the edge with lag. */
const SLACK = 0.3;
/** Who the prompt is up for (ped id; 0: nobody). */
let shown = 0;

/** Someone down: their ped, and what to call them. */
export interface Patient { pid: number; name: string }

/** The one down nearest you, if they're close enough to get up (you on foot). Called once a frame. */
export function downedInReach(you: YouState, me: { x: number; y: number }, players: readonly PlayerInfo[], myId: number,
  at: (p: PlayerInfo) => { x: number; y: number }, all: Iterable<ViewEntity>): Patient | null {
  let best: Patient | null = null, bd = Infinity;
  const near = (pid: number, name: string, s: { x: number; y: number }) => {
    const d = Math.hypot(s.x - me.x, s.y - me.y);
    if (d <= RULES.revive.reach + (pid === shown ? SLACK : 0) && d < bd) { bd = d; best = { pid, name }; }
  };
  if (you.mode === Mode.Foot) {
    for (const p of players) if (p.down && p.id !== myId) near(p.pid, p.name, at(p));
    for (const e of all) {
      if (e.kind !== EK.Ped || !(e.data[6] & PF.revivable) || Math.abs(e.x - me.x) > 3 || Math.abs(e.y - me.y) > 3) continue;
      near(e.id, e.npcName?.split(' · ')[0] ?? PEDS[e.data[2]]?.name ?? 'them', e);
    }
  }
  shown = (best as Patient | null)?.pid ?? 0;
  return best;
}

/** "Hold to revive Name", then how far along you are once the key's held. */
export function revivePrompt(p: Patient, you: YouState): string {
  const rv = you.rv && you.rv[0] === p.pid ? you.rv[1] : 0;
  return rv > 0 ? `Reviving ${p.name} · ${Math.round(rv * 100)}%` : `Hold to revive ${p.name}`;
}
