// The helper's side of getting someone up (server/game/systems/revive.ts): a downed player within
// reach of you on foot, and the line the action prompt shows for them.
import { RULES } from '../../shared/packs';
import { Mode, type PlayerInfo, type YouState } from '../../shared/protocol';

/** The prompt shows only inside the server's reach (where holding works); once up, it stays until
 *  this much past it, so it doesn't flicker on the edge with lag. */
const SLACK = 0.3;
/** Who the prompt is up for (player id; 0: nobody). */
let shown = 0;

/** The downed player nearest you, if they're close enough to get up (you on foot). Called once a frame. */
export function downedInReach(you: YouState, me: { x: number; y: number }, players: readonly PlayerInfo[], myId: number,
  at: (p: PlayerInfo) => { x: number; y: number }): PlayerInfo | null {
  let best: PlayerInfo | null = null, bd = Infinity;
  if (you.mode === Mode.Foot) {
    for (const p of players) {
      if (!p.down || p.id === myId) continue;
      const s = at(p);
      const d = Math.hypot(s.x - me.x, s.y - me.y);
      if (d <= RULES.revive.reach + (p.id === shown ? SLACK : 0) && d < bd) { bd = d; best = p; }
    }
  }
  shown = best?.id ?? 0;
  return best;
}

/** "Hold to revive Name", then how far along you are once the key's held. */
export function revivePrompt(p: PlayerInfo, you: YouState): string {
  const rv = you.rv && you.rv[0] === p.id ? you.rv[1] : 0;
  return rv > 0 ? `Reviving ${p.name} · ${Math.round(rv * 100)}%` : `Hold to revive ${p.name}`;
}
