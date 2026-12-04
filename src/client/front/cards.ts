// The front end's two cards (front.css): who you're playing as, and the latest update.
// Who: on most screens a small card bottom right, under the figure; on the title screen a taller
// one standing to the figure's left, with the rest of their record (level, deaths, time played,
// days played, since when). The update: on the title screen, bottom left under the menu.
import type { CharacterSave } from '../../shared/packs';
import { levelProgress } from '../../shared/levels';
import { NEWS } from '../changelog';
import { figureCanvas } from '../lobby/figure';
import { playTime } from '../lobby/characterStore';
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
  // The title screen's card goes on: their level and how far into it, then the rest of the record.
  const lv = levelProgress(c.xp ?? 0);
  const level = el('span', 'fr-who-level');
  const bar = el('i');
  bar.style.setProperty('--p', String(lv.need ? lv.into / lv.need : 1));
  level.append(el('em', '', `Level ${lv.level}`), bar);
  const since = new Date(c.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const more = el('span', 'fr-who-stats fr-who-more');
  more.append(
    stat('Played', playTime(c.played)), stat('Days', String(c.days ?? 0)),
    stat('Deaths', String(c.deaths ?? 0)), stat('Since', since),
  );
  t.append(el('small', 'fr-who-tag', 'Playing as'), el('b', '', c.name), level, stats, more);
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
