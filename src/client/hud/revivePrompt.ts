// The helper's side of getting someone up (server/game/systems/revive.ts): a downed player within
// reach of you on foot, and the line the action prompt shows for them.
import { RULES } from '../../shared/packs';
import { Mode, type PlayerInfo, type YouState } from '../../shared/protocol';

/** A little past the server's reach, so the prompt doesn't flicker on the edge of it with lag. */
const SLACK = 0.3;

/** The downed player nearest you, if they're close enough to get up (you on foot). */
export function downedInReach(you: YouState, me: { x: number; y: number }, players: readonly PlayerInfo[], myId: number,
  at: (p: PlayerInfo) => { x: number; y: number }): PlayerInfo | null {
  if (you.mode !== Mode.Foot) return null;
  let best: PlayerInfo | null = null, bd = RULES.revive.reach + SLACK;
  for (const p of players) {
    if (!p.down || p.id === myId) continue;
    const s = at(p);
    const d = Math.hypot(s.x - me.x, s.y - me.y);
    if (d <= bd) { bd = d; best = p; }
  }
  return best;
}

/** "Hold to revive Name", then how far along you are once the key's held. */
export function revivePrompt(p: PlayerInfo, you: YouState): string {
  const rv = you.rv && you.rv[0] === p.id ? you.rv[1] : 0;
  return rv > 0 ? `Reviving ${p.name} · ${Math.round(rv * 100)}%` : `Hold to revive ${p.name}`;
}
