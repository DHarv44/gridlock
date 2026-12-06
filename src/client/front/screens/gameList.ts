// Delete or remove games (Games › Delete or remove games): the games you host, held to delete for
// everyone once nobody's in them (server/deleteGame.ts); anyone else's, off your own list only. Games
// their hosts deleted drop off every list they're in (checkGames: the Games screen, and the front
// end's start for Continue).
import type { CharacterSave, PlayedGame } from '../../../shared/packs';
import { card, type Front } from '../context';
import type { Row, Screen } from '../menu';
import { fetchAbout, LiveRooms, requestDelete } from '../rooms';
import { gameName } from '../../../shared/roomSettings';
import { forgetGames, gamesOf } from '../../lobby/characterStore';

/** Drops the character's games their hosts deleted, off their list and Continue; which they host
 *  (null when the server can't be reached). */
export async function checkGames(c: CharacterSave): Promise<Set<string> | null> {
  const codes = [...new Set([...gamesOf(c).map((g) => g.code), ...(c.last?.room ? [c.last.room] : [])])];
  const about = await fetchAbout(c.id, codes);
  if (!about) return null;
  forgetGames(c.id, about.gone);
  return new Set(about.hosted);
}

export function gameListScreen(f: Front): Screen {
  const mine = (): PlayedGame[] => { const c = f.character(); return c ? gamesOf(c) : []; };
  const live = new LiveRooms(() => mine().map((x) => x.code));
  let hosted: Set<string> | null = null;
  const who = f.character();
  if (who) void checkGames(who).then((h) => { hosted = h ?? new Set(); f.menu.refresh(); });
  /** Waiting on the server for a game (deleting it). */
  let busy = '';

  const row = (x: PlayedGame): Row => {
    const r = live.rooms.find((y) => y.code === x.code);
    const name = r ? gameName(r.name, r.host) : x.name || `Game ${x.code}`;
    if (!hosted) return { label: name, sub: 'Checking…', off: true };
    if (!hosted.has(x.code)) {
      return {
        label: `Remove ${name}`, sub: 'From your games only',
        act: () => { if (who) forgetGames(who.id, [x.code]); f.menu.refresh(); },
        detail: () => card(`Remove ${name}`, [`Takes ${name} (code ${x.code}) off your games.`, 'It stays for its host and everyone who plays in it. You can join it again with its code.']),
      };
    }
    const players = r?.players ?? 0;
    return {
      label: `Delete ${name}`,
      sub: busy === x.code ? 'Deleting…' : players ? `${players} there now: once everyone has left` : 'Hold to delete. This can\'t be undone.',
      hold: true, off: players > 0 || !!busy,
      act: () => {
        if (!who || busy) return;
        busy = x.code;
        f.menu.refresh();
        void requestDelete(x.code, who.id, name).then((why) => {
          busy = '';
          if (why) f.error(why); else forgetGames(who.id, [x.code]);
          f.menu.refresh();
        });
      },
      detail: () => card(`Delete ${name}`, [
        `${name} (code ${x.code}) and its world go for good, for everyone who plays in it.`,
        'What anyone bought there is kept: places refunded into the bank, things in a safe deposit box at any bank, their own cars in storage. They find it in the next game they join.',
        'This can\'t be undone.',
      ]),
    };
  };

  return {
    title: 'Delete or remove games',
    rows: () => {
      const games = mine();
      return games.length ? games.map(row) : [{ label: 'No games left on your list.', text: true }];
    },
    tick: () => live.tick(),
  };
}
