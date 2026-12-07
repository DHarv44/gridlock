// Menu › Online: this game's room code (choosing it copies it), who can join, invite links, and the
// game rules (shared/roomSettings.ts) the host switches and everyone else sees.
import { monthLengthLabel, nextMonthLength } from '../../shared/calendar';
import { UNIVERSE } from '../../shared/packs';
import { type RoomSettings, SETTINGS } from '../../shared/roomSettings';
import { copyText, inviteRows } from './inviteLinks';
import type { MenuRow } from './menuModal';

export interface OnlineDeps {
  code: string;
  /** Public or private, and whether you're the host (who can switch it). */
  privacy: () => { public: boolean; host: boolean } | null; setPublic: (pub: boolean) => void;
  /** The game's rules: the host switches them. */
  settings: () => RoomSettings | null; setSetting: (patch: Partial<RoomSettings>) => void;
  /** Cheats have been used in this game (for the rest of its life). */
  cheats?: () => boolean;
}

/** The page's rows; made once per menu, so the invite links and "Copied" keep between redraws. */
export function onlineRows(d: OnlineDeps): () => MenuRow[] {
  const invites = inviteRows(d.code, UNIVERSE.id);
  let copiedUntil = 0;
  const copyCode = async () => { if (await copyText(d.code)) copiedUntil = Date.now() + 3000; };
  return () => {
    const p = d.privacy(), host = !!p?.host;
    const rows: MenuRow[] = [{ group: 'This game', name: 'Room code', fixed: Date.now() < copiedUntil ? 'Copied' : d.code, onClick: () => void copyCode() }];
    // (The words the front end's new game uses: front/screens/games.ts.)
    if (p) rows.push({ group: 'This game', name: 'Who can join', disabled: !host,
      value: { kind: 'select', text: p.public ? 'Anyone' : 'Invite only', step: () => d.setPublic(!p.public) } });
    // Marked for good once anyone's used a cheat, as the Multiplayer list shows it.
    if (d.cheats?.()) rows.push({ group: 'This game', name: 'Cheats', fixed: 'Cheats used' });
    rows.push(...invites());
    const s = d.settings();
    if (s) rows.push({ group: 'Game rules', name: 'Days per month', disabled: !host,
      value: { kind: 'select', text: monthLengthLabel(s.daysPerMonth),
        step: (dir) => d.setSetting({ daysPerMonth: nextMonthLength(s.daysPerMonth, dir) }) } });
    if (s) for (const spec of SETTINGS) {
      const on = s[spec.key], flip = () => d.setSetting({ [spec.key]: !on });
      // On / Off is a toggle; any other pair of choices (Everyone / Their choice) a selector.
      const toggle = spec.on === 'On' && spec.off === 'Off';
      rows.push({ group: 'Game rules', name: spec.label, disabled: !host,
        value: toggle ? { kind: 'toggle', on, set: flip } : { kind: 'select', text: on ? spec.on : spec.off, step: flip } });
    }
    return rows;
  };
}
