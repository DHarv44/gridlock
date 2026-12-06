// Multiplayer: join with a code, and every public game going right now (filtered by mode), fullest
// first, live from the server. Private games aren't listed: they're joined by code or invite link.
import { MODES } from '../../../shared/packs';
import type { RoomListing } from '../../../shared/protocol';
import { age, card, type Front, isCode, list } from '../context';
import type { Row, Screen } from '../menu';
import { LiveRooms } from '../rooms';
import { gameName } from '../../../shared/roomSettings';
import { codePickerScreen } from './codePicker';

const modeName = (id: string) => MODES.find((m) => m.id === id)?.name ?? id;

export function multiplayerScreen(f: Front): Screen {
  const live = new LiveRooms();
  live.tick();
  /** -1: every mode. */
  let filter = -1;
  const n = MODES.length + 1;

  const gameRow = (r: RoomListing, first: boolean): Row => {
    const full = r.players >= r.max, name = gameName(r.name, r.host);
    return {
      group: first ? 'Public games' : undefined,
      label: name,
      sub: `${modeName(r.mode)} · ${full ? 'full' : `${r.players} of ${r.max}`} · ${age(r.since)}${r.cheats ? ' · Cheats used' : ''}`,
      off: full,
      act: () => f.join(r.code),
      detail: () => card(name, [`${modeName(r.mode)} · code ${r.code} · hosted by ${r.host}`, MODES.find((m) => m.id === r.mode)?.blurb ?? '',
        ...(r.cheats ? ['Cheats have been used in this game.'] : [])], list(r.names)),
    };
  };

  return {
    title: 'Multiplayer',
    rows() {
      const games = live.rooms.filter((r) => r.public && (filter < 0 || r.mode === MODES[filter]?.id));
      const rows: Row[] = [
        {
          label: 'Join with a code',
          input: { placeholder: 'CODE', max: 4, value: f.invite, enter: (t) => {
            const code = t.trim().toUpperCase();
            if (isCode(code)) f.join(code); else f.error('Game codes are 4 letters.');
          } },
          padAct: () => f.menu.push(codePickerScreen(f, f.invite)),
          detail: () => card('Join with a code', ['Every game has a 4-letter code: the host can find it on the menu\'s Online page, or send you an invite link.', 'Private games can only be joined this way.']),
        },
        {
          label: 'Show', value: () => (filter < 0 ? 'All modes' : modeName(MODES[filter].id)),
          step: (d) => { filter = ((filter + 1 + d + n) % n) - 1; },
          detail: () => card('Show', ['Only public games of one mode, or every mode.']),
        },
      ];
      if (games.length) rows.push(...games.map((r, i) => gameRow(r, i === 0)));
      else rows.push({
        group: 'Public games', off: true,
        label: live.loaded ? 'No public games right now' : 'Looking for games…',
        sub: live.loaded ? 'Start one from Games: public games show up here' : undefined,
      });
      return rows;
    },
    tick: () => live.tick(),
  };
}
