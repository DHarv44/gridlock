// Out of the front end and into a game: connects (creating, joining or reopening a game), and on
// the server's welcome hands the backdrop's built city to the game (front/backdrop.ts), so going in
// doesn't build Bayhaven again.
import type { CharacterSave } from '../../shared/packs';
import type { Game } from '../game/game';
import { Connection } from '../net/connection';
import type { Backdrop } from './backdrop';
import type { NewGame } from './context';
import { gamesOf } from '../lobby/characterStore';

export interface LaunchDeps {
  backdrop: Backdrop | null;
  front: HTMLElement;
  loading: HTMLElement;
  modelsReady: Promise<unknown>;
  error: (text: string) => void;
  /** The menu stops taking input once a game is starting. */
  leaving: () => void;
}

export interface Trip { create?: NewGame; room?: string; resume?: boolean }

let busy = false;

/** The game's own code (everything past the menus), a chunk of its own: the front screen comes up
 *  without it, and it's fetched in the background once the menus have settled (preloadGame), or on
 *  the way in at the latest. */
let gameCode: Promise<typeof import('../game/game')> | null = null;
const loadGame = () => (gameCode ??= import('../game/game'));
export const preloadGame = (): void => { void loadGame(); };

/** `who`: the character, or a guest's name (?play=Name). */
export function launch(d: LaunchDeps, who: CharacterSave | string, trip: Trip): void {
  if (busy) return;
  busy = true;
  const g = trip.create;
  // A game reopened (Continue, Your games) keeps the name it had: it's in the character's list.
  const named = typeof who === 'string' ? undefined : gamesOf(who).find((x) => x.code === trip.room)?.name;
  const conn = new Connection(who, trip.room ?? '', !!g, g?.mode, !!trip.resume,
    g ? { public: g.public, slots: g.slots, settings: g.settings, gameName: g.name } : { gameName: named });
  let started = false;
  conn.onClose = (reason) => {
    busy = false;
    // No reason: the server ended this character's game (dead for good, or inside): back to the front,
    // where their card says so.
    if (started && !reason) { location.hash = ''; location.reload(); return; }
    if (started) { alert(reason); location.reload(); return; }
    d.error(reason);
  };
  const off = conn.on((m) => {
    if (m.t === 'reject') { busy = false; conn.close(); off(); d.error(m.reason); }
    if (m.t !== 'welcome') return;
    started = true;
    off();
    d.leaving();
    history.replaceState(null, '', `#${m.room}`);
    d.loading.textContent = `Joining ${m.room}…`;
    d.loading.hidden = false;
    d.front.hidden = true;
    // Let the loading screen paint (and the models arrive) before the game sets up.
    void Promise.all([loadGame(), d.modelsReady]).then(([{ Game }]) => setTimeout(() => {
      const game = new Game(conn, m.id, m.room, m.seed, () => { location.hash = ''; location.reload(); }, d.backdrop?.handOver());
      game.setVoice(typeof who === 'string' ? undefined : who.voice);
      (window as unknown as { __game: Game }).__game = game; // dev/debug hook
      // The loading screen stays up until the first snapshot arrives (Game hides it).
    }, 30));
  });
}
