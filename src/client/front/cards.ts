// The front end's two cards (front.css): who you're playing as, and the latest update.
// Who: on most screens a small card bottom right, under the figure; on the title screen no card at
// all but an opening-titles credit beside the figure ("Starring", then their name). The update: on
// the title screen, bottom left under the menu.
import '@fontsource/bebas-neue/latin-400.css';
import type { CharacterSave } from '../../shared/packs';
import { NEWS } from '../changelog';
import { figureCanvas } from '../lobby/figure';
import { el } from './context';
import { unseen } from './screens/whatsNew';

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

export function drawWho(who: HTMLElement, c: CharacterSave | null): void {
  who.replaceChildren();
  who.hidden = !c;
  if (!c) return;
  who.appendChild(figureCanvas(c.look, 22, 44));
  const t = who.appendChild(el('span', 'fr-who-text'));
  const felonies = Object.values(c.felonies ?? {}).reduce((a, n) => a + n, 0);
  const stat = (label: string, value: string, cls = '') => { const s = el('span', cls); s.append(el('em', '', label), value); return s; };
  const stats = el('span', 'fr-who-stats');
  stats.append(
    stat('Cash', money(c.cash), 'cash'), stat('Bank', money(c.bank ?? 0)),
    stat('Cars', String(c.garage?.length ?? 0)), stat('Record', felonies ? String(felonies) : 'Clean', felonies ? 'hot' : ''),
  );
  t.append(el('b', '', c.name), stats);
  // The title screen's credit: each word of the name its own line.
  const credit = who.appendChild(el('span', 'fr-credit'));
  credit.append(el('small', '', 'Starring'));
  for (const w of c.name.trim().split(/\s+/)) credit.append(el('b', '', w));
}

export function drawNews(news: HTMLElement): void {
  // A pinned update stays here, ahead of the latest.
  const e = NEWS[0];
  news.hidden = !e;
  if (!e) return;
  const tag = el('small', 'fr-news-tag', `${e.pinned ? 'Pinned' : 'Latest update'} · ${new Date(`${e.date}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`);
  if (unseen()) tag.append(el('i', '', 'New'));
  const items = el('ul');
  for (const line of e.items.slice(0, 3)) items.append(el('li', '', line));
  news.replaceChildren(tag, el('b', '', e.title), items);
}
