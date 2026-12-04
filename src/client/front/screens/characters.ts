// Characters: the roster (up to MAX_CHARACTERS, kept in this browser), the one you play as marked;
// the panel shows the focused one full length with their cash, cars and record. New character
// opens the creator; deleting is held.
import { type CharacterSave, FELONIES, MAX_CHARACTERS } from '../../../shared/packs';
import { levelOf } from '../../../shared/levels';
import { diedLine, hasRules, lockedBy, type Memorial, rulesLabel } from '../../../shared/hardcore';
import { figureCanvas } from '../../lobby/figure';
import { builderScreen } from '../builder/builder';
import { card, el, type Front, list } from '../context';
import type { Row, Screen } from '../menu';

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

// The record is what they've been busted for; the stats, everything they've done.
const lines = (counts: Record<string, number> = {}) => FELONIES.filter((f) => counts[f.kind]).map((f) => `${f.label}: ${counts[f.kind]}`);

/** A One Life character's card once they're gone: how they died, how long they lived, what they had. */
function memorial(c: CharacterSave, m: Memorial): HTMLElement {
  const fig = el('div', 'fr-figure');
  fig.appendChild(figureCanvas(c.look, 60, 120));
  const felonies = lines(m.felonies);
  return card(`${c.name} †`, [
    diedLine(m),
    `Lived ${m.days} day${m.days === 1 ? '' : 's'} · left ${money(m.cash)} on them`,
    `Level ${levelOf(c.xp ?? 0)} · ${c.garage.length} car${c.garage.length === 1 ? '' : 's'}`,
    `Rules: ${rulesLabel(c.rules) || 'One Life'}`,
  ], fig, el('h4', '', 'Record'), felonies.length ? list(felonies) : el('p', '', 'Clean'));
}

function profile(c: CharacterSave): HTMLElement {
  if (c.fate?.dead) return memorial(c, c.fate.dead);
  const felonies = lines(c.felonies), stats = lines(c.crimes);
  const fig = el('div', 'fr-figure');
  fig.appendChild(figureCanvas(c.look, 60, 120));
  return card(c.name, [
    `Level ${levelOf(c.xp ?? 0)} · ${(c.xp ?? 0).toLocaleString('en-US')} XP`,
    `${money(c.cash)} on hand · ${money(c.bank)} in the bank`,
    `${c.garage.length} car${c.garage.length === 1 ? '' : 's'} · ${c.deaths} death${c.deaths === 1 ? '' : 's'}`,
    `Last played ${new Date(c.lastPlayed).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`,
    ...(hasRules(c.rules) ? [`Rules: ${rulesLabel(c.rules)}`] : []),
    ...(lockedBy(c.fate) === 'jail' ? [`${lockedLine(c)}: ${c.fate!.jail!.days} day${c.fate!.jail!.days === 1 ? '' : 's'}, released at the station's gate`] : []),
  ], fig, el('h4', '', 'Record'), felonies.length ? list(felonies) : el('p', '', 'Clean'),
  ...(stats.length ? [el('h4', '', 'Stats'), list(stats)] : []));
}

/** Under a locked character's name: how they died, or when they're out. */
function lockedLine(c: CharacterSave): string {
  if (c.fate?.dead) return diedLine(c.fate.dead);
  const out = new Date(c.fate?.jail?.until ?? 0);
  return `Inside until ${out.toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`;
}

/** A dead or jailed character chosen: only their card to look at, and deleting it. */
function lockedScreen(f: Front, c: CharacterSave): Screen {
  const dead = !!c.fate?.dead;
  return {
    title: c.name,
    rows: () => [{
      label: `Delete ${c.name}`, sub: dead ? 'Hold to delete: the memorial goes' : 'Hold to delete: their cash, cars and record go too', hold: true,
      act: () => { f.menu.pop(); f.remove(c.id); },
      detail: () => profile(c),
    }],
  };
}

export function charactersScreen(f: Front): Screen {
  return {
    title: 'Characters',
    rows() {
      const all = f.characters(), sel = f.character();
      const felonies = (c: CharacterSave) => Object.values(c.felonies).reduce((a, n) => a + n, 0);
      const rows: Row[] = all.map((c) => {
        // Dead for good or inside: not to be played; choosing them offers to delete the card.
        const locked = lockedBy(c.fate);
        if (locked) return { label: locked === 'dead' ? `${c.name} †` : c.name, sub: lockedLine(c), act: () => f.menu.push(lockedScreen(f, c)), detail: () => profile(c) };
        return {
          label: c.name,
          sub: `${c.id === sel?.id ? 'Playing as · ' : ''}${money(c.cash)} · ${felonies(c)} ${felonies(c) === 1 ? 'felony' : 'felonies'}${hasRules(c.rules) ? ` · ${rulesLabel(c.rules)}` : ''}`,
          act: () => { f.select(c.id); f.menu.back(); },
          detail: () => profile(c),
        };
      });
      if (all.length < MAX_CHARACTERS) rows.push({
        label: 'New character', sub: `${all.length} of ${MAX_CHARACTERS}`, act: () => f.newCharacter(),
        detail: () => card('New character', ['Pick a name, a look and a voice, and whether they play by One Life or Jail Time. They start with a little cash and a clean record.']),
      });
      if (sel) rows.push({
        group: sel.name, label: 'Edit look', sub: 'Body, face, clothes, accessories and voice',
        act: () => f.menu.push(builderScreen(f, sel)),
        detail: () => card('Edit look', [`Change how ${sel.name} looks and sounds. Their cash, cars and record stay as they are.`]),
      }, {
        label: `Delete ${sel.name}`, sub: 'Hold to delete: their cash, cars and record go too', hold: true,
        act: () => f.remove(sel.id),
        detail: () => card(`Delete ${sel.name}`, ['This can\'t be undone.', 'Hold to delete.']),
      });
      return rows;
    },
  };
}
