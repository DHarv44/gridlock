// Out of the front end and into a game: connects (creating, joining or reopening a game), and on
// the server's welcome hands the backdrop's built city to the game (front/backdrop.ts), so going in
// doesn't build Bayhaven again.
import type { CharacterSave } from '../../shared/packs';
import type { Game } from '../game/game';
import { Connection } from '../net/connection';
import { setDaysPerMonth } from '../../shared/calendar';
import type { Backdrop } from './backdrop';
import type { NewGame } from './context';
import { gamesOf } from '../lobby/characterStore';
import { exitHeld } from '../lobby/checkOutExit';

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
/** A fetch that failed is forgotten, so the next one tries again. */
const loadGame = () => (gameCode ??= import('../game/game').catch((e: unknown) => { gameCode = null; throw e; }));
export const preloadGame = (): void => { loadGame().catch(() => { /* fetched again on the way in */ }); };

/** The page reloaded for a game chunk that wouldn't load: marked in its address (?reloaded=<time>),
 *  so it never reloads for that twice (however long a failure takes, storage blocked or not), and
 *  cleared once a game has loaded. */
const RELOADED = 'reloaded';
const withMark = (on: boolean): string => {
  const u = new URL(location.href);
  if (on) u.searchParams.set(RELOADED, String(Date.now())); else u.searchParams.delete(RELOADED);
  return u.href;
};

/** The game's code wouldn't load (most often a new version went up while you sat in the menus, and
 *  the old chunk is gone): out of the room, and the page reloads once, with the game's code still in
 *  the hash, so the menu offers it first. Failing again after that reload, it says so instead. */
function gameGone(d: LaunchDeps, conn: Connection, e: unknown): void {
  console.error('The game failed to load', e);
  conn.close();
  if (!new URLSearchParams(location.search).has(RELOADED)) {
    history.replaceState(null, '', withMark(true));
    location.reload();
    return;
  }
  d.loading.textContent = "The game couldn't load. Check your connection and reload the page.";
}

/** `who`: the character, or a guest's name (?play=Name). */
export function launch(d: LaunchDeps, who: CharacterSave | string, trip: Trip): void {
  if (busy) return;
  busy = true;
  const g = trip.create;
  // A game reopened (Continue, Your games) keeps the name it had, and comes back public unless it
  // was private last time: it's in the character's list.
  const was = typeof who === 'string' ? undefined : gamesOf(who).find((x) => x.code === trip.room);
  const conn = new Connection(who, trip.room ?? '', !!g, g?.mode, !!trip.resume,
    g ? { public: g.public, slots: g.slots, settings: g.settings, gameName: g.name, month: g.month, days: g.days } : { gameName: was?.name, public: !was?.private });
  let started = false;
  conn.onClose = (reason) => {
    busy = false;
    // No reason: the server ended this character's game (dead for good, or inside): back to the front,
    // where their card says so.
    // (Checked out: once the card's been shown, lobby/checkOutExit.ts.)
    if (started && !reason) { void exitHeld().then(() => { location.hash = ''; location.reload(); }); return; }
    if (started) { alert(reason); location.reload(); return; }
    d.error(reason);
  };
  const off = conn.on((m) => {
    if (m.t === 'reject') { busy = false; conn.close(); off(); d.error(m.reason); }
    if (m.t !== 'welcome') return;
    started = true;
    setDaysPerMonth(m.dpm); // this game's months (shared/calendar.ts): the date, seasons and weather shown

    off();
    d.leaving();
    history.replaceState(null, '', `#${m.room}`);
    d.loading.textContent = `Joining ${m.room}…`;
    d.loading.hidden = false;
    d.front.hidden = true;
    // Let the loading screen paint (and the models arrive) before the game sets up.
    Promise.all([loadGame(), d.modelsReady]).then(([{ Game }]) => setTimeout(() => {
      history.replaceState(null, '', withMark(false));
      const game = new Game(conn, m.id, m.room, m.seed, () => { location.hash = ''; location.reload(); }, d.backdrop?.handOver());
      game.setVoice(typeof who === 'string' ? undefined : who.voice);
      (window as unknown as { __game: Game }).__game = game; // dev/debug hook
      // The loading screen stays up until the first snapshot arrives (Game hides it).
    }, 30), (e: unknown) => gameGone(d, conn, e));
  });
}
