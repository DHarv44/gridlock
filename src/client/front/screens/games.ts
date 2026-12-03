// Games: start a game of your own (mode, public or private, how many can join) and the games
// you've been in lately, live from the server: who's there now, or that it's empty and reopens.
import { MODES, RULES } from '../../../shared/packs';
import type { RoomListing } from '../../../shared/protocol';
import { age, card, type Front, list, type NewGame } from '../context';
import type { Row, Screen } from '../menu';
import { LiveRooms, recentGames } from '../rooms';
import { cleanSettings, defaultSettings, type RoomSettings, SETTINGS } from '../../../shared/roomSettings';

const PREFS = 'gridlock.newGame';

function loadPrefs(): NewGame & { settings: RoomSettings } {
  const d = { mode: MODES[0]?.id ?? 'free', public: true, slots: RULES.maxPlayers, settings: defaultSettings() };
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}') as Partial<NewGame>;
    return {
      mode: MODES.some((m) => m.id === p.mode) ? p.mode! : d.mode,
      public: typeof p.public === 'boolean' ? p.public : d.public,
      slots: Math.max(2, Math.min(RULES.maxPlayers, Math.floor(Number(p.slots) || d.slots))),
      settings: cleanSettings(p.settings),
    };
  } catch { return d; }
}
const savePrefs = (g: NewGame) => { try { localStorage.setItem(PREFS, JSON.stringify(g)); } catch { /* private window */ } };

const modeOf = (id: string) => MODES.find((m) => m.id === id);
const wrap = (i: number, n: number) => ((i % n) + n) % n;

export function gamesScreen(f: Front): Screen {
  const g = loadPrefs();
  const recent = recentGames().slice(0, 6);
  const live = new LiveRooms(() => recent.map((r) => r.code));
  live.tick();
  const set = (patch: Partial<NewGame>) => { Object.assign(g, patch); savePrefs(g); };

  const newGame: Row[] = [
    {
      group: 'New game', label: 'Mode', value: () => modeOf(g.mode)?.name ?? g.mode,
      step: (d) => set({ mode: MODES[wrap(MODES.findIndex((m) => m.id === g.mode) + d, MODES.length)].id }),
      detail: () => card(modeOf(g.mode)?.name ?? 'Mode', [modeOf(g.mode)?.blurb ?? '']),
    },
    {
      label: 'Who can join', value: () => (g.public ? 'Anyone' : 'Invite only'),
      step: () => set({ public: !g.public }),
      detail: () => card(g.public ? 'Public game' : 'Private game', g.public
        ? ['Listed in Multiplayer: anyone can join while there\'s room.', 'You can make it private from the pause menu.']
        : ['Not listed. Players need the code or an invite link.', 'You can make it public from the pause menu.']),
    },
    {
      label: 'Players', value: () => `${g.slots}`,
      step: (d) => set({ slots: Math.max(2, Math.min(RULES.maxPlayers, g.slots + d)) }),
      detail: () => card('Players', [`Up to ${g.slots} in the game, you included.`]),
    },
    // Server settings (shared/roomSettings.ts): yours to change later from the pause menu, Online.
    ...SETTINGS.map((s): Row => ({
      label: s.label, value: () => (g.settings[s.key] ? s.on : s.off),
      step: () => set({ settings: { ...g.settings, [s.key]: !g.settings[s.key] } }),
      detail: () => card(s.label, [s.about, 'As host you can change it from the pause menu, Online.']),
    })),
    {
      label: 'Start game', sub: `${modeOf(g.mode)?.name ?? ''} · ${g.public ? 'public' : 'private'} · ${g.slots} players`,
      act: () => f.create({ ...g }),
      detail: () => card('Start game', ['A new game of Bayhaven with you as host.', 'Others join with its code, an invite link, or from Multiplayer if it\'s public.']),
    },
  ];

  const recentRow = (code: string, first: boolean): Row => {
    const r: RoomListing | undefined = live.rooms.find((x) => x.code === code);
    const sub = !live.loaded ? 'Checking…' : r && r.players
      ? `${modeOf(r.mode)?.name ?? r.mode} · ${r.players} of ${r.max} playing${r.public ? '' : ' · private'}`
      : 'Nobody there · opens again, private';
    return {
      group: first ? 'Recent' : undefined, label: code, sub,
      off: !!r && r.players >= r.max,
      act: () => f.join(code, true),
      detail: () => r && r.players
        ? card(`Game ${code}`, [`${modeOf(r.mode)?.name ?? r.mode} · going ${age(r.since)}`, `Hosted by ${r.host}`], list(r.names))
        : card(`Game ${code}`, ['Everyone has left this game.', 'Joining opens it again, private, with you in it.']),
    };
  };

  return {
    title: 'Games',
    rows: () => [...newGame, ...recent.map((r, i) => recentRow(r.code, i === 0))],
    tick: () => live.tick(),
  };
}
