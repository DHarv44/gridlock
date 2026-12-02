// "What's new" in the lobby: the changelog entries (client/changelog.ts) this browser hasn't seen,
// shown after an update reloads the game, until they're dismissed. A first visit shows only the
// latest. Nothing new, nothing shown.
import { CHANGELOG } from '../changelog';

const SEEN_KEY = 'gridlock.changelogSeen';

const seen = (): number | null => {
  try { const v = localStorage.getItem(SEEN_KEY); return v === null ? null : Number(v) || 0; } catch { return 0; }
};
const markSeen = (id: number) => { try { localStorage.setItem(SEEN_KEY, String(id)); } catch { /* private window */ } };

export function showWhatsNew(root: HTMLElement): void {
  const last = seen(), latest = CHANGELOG[0]?.id ?? 0;
  const fresh = last === null ? CHANGELOG.slice(0, 1) : CHANGELOG.filter((e) => e.id > last);
  if (!fresh.length) return;
  root.replaceChildren();
  const head = document.createElement('div');
  head.className = 'whats-new-head';
  const h = document.createElement('h2');
  h.textContent = 'What\'s new';
  const ok = document.createElement('button');
  ok.textContent = 'Got it';
  ok.addEventListener('click', () => { markSeen(latest); root.hidden = true; });
  head.append(h, ok);
  root.appendChild(head);
  for (const e of fresh) {
    const t = document.createElement('h3');
    t.textContent = `${e.title} · ${e.date}`;
    const ul = document.createElement('ul');
    for (const line of e.items) {
      const li = document.createElement('li');
      li.textContent = line;
      ul.appendChild(li);
    }
    root.append(t, ul);
  }
  root.hidden = false;
}
