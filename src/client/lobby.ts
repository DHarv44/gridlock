// The front end (docs/FRONTEND.md): Bayhaven live behind a menu column (front/backdrop.ts,
// front/menu.ts), the screens in front/screens, the chosen character in the corner, and out into a
// game through front/launch.ts. Loaded by the boot (main.ts) once the universe is installed.
import { MODES, RULES } from '../shared/packs';
import { CHANGELOG } from './changelog';
import { Backdrop } from './front/backdrop';
import { el, type Front, isCode } from './front/context';
import './front/front.css';
import { launch, type LaunchDeps, type Trip } from './front/launch';
import { Menu } from './front/menu';
import { charactersScreen } from './front/screens/characters';
import { mainScreen } from './front/screens/main';
import { unseen, whatsNewScreen } from './front/screens/whatsNew';
import { uiSound } from './front/uiSound';
import { builderScreen } from './front/builder/builder';
import { deleteCharacter, loadCharacters } from './lobby/characterStore';
import { figureCanvas } from './lobby/figure';
import { loadModels } from './render/models';

// The Blender-built vehicles and weapons load while you're in the menus.
const modelsReady = loadModels();

const $ = (id: string) => document.getElementById(id)!;
const front = $('front'), errorEl = $('fr-error'), who = $('fr-who'), news = $('fr-news');
const SEL_KEY = 'gridlock.char';
const pref = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } },
};
// A first visit has nothing new to show: everything so far counts as seen.
if (pref.get('gridlock.changelogSeen') === null) pref.set('gridlock.changelogSeen', String(CHANGELOG[0]?.id ?? 0));

/** ?play=Name joins as an unsaved guest, straight away (dev and testing). */
const guest = new URLSearchParams(location.search).get('play');
const hash = location.hash.replace('#', '').toUpperCase();

const characters = () => loadCharacters().sort((a, b) => b.lastPlayed - a.lastPlayed);
let errTimer = 0;
const showError = (text: string) => {
  errorEl.textContent = text;
  clearTimeout(errTimer);
  errTimer = window.setTimeout(() => { errorEl.textContent = ''; }, 7000);
};

const backdrop = guest ? null : new Backdrop($('view') as HTMLCanvasElement, $('fr-veil'));
const menu = new Menu($('fr-col'), $('fr-detail'));
menu.sound = uiSound;
const deps: LaunchDeps = { backdrop, front, loading: $('loading'), modelsReady, error: showError, leaving: () => menu.stop() };

const f: Front = {
  menu,
  invite: isCode(hash) ? hash : '',
  characters,
  character() {
    const all = characters();
    return all.find((c) => c.id === pref.get(SEL_KEY)) ?? all[0] ?? null;
  },
  select(id) { pref.set(SEL_KEY, id); drawWho(); menu.refresh(); },
  join(code, resume = false) { go({ room: code, resume }); },
  create(g) { go({ create: g }); },
  newCharacter,
  remove(id) {
    deleteCharacter(id);
    drawWho();
    if (characters().length) menu.refresh(); else menu.home();
  },
  error: showError,
};

function go(trip: Trip): void {
  const c = f.character();
  if (!c) { showError('Make a character first.'); return; }
  errorEl.textContent = '';
  launch(deps, c, trip);
}

/** The character you'll play as, on a card bottom right (under their figure on the title screen);
 *  choosing it opens Characters. */
function drawWho(): void {
  const c = f.character();
  who.replaceChildren();
  who.hidden = !c;
  if (!c) return;
  who.appendChild(figureCanvas(c.look, 22, 44));
  const t = who.appendChild(el('span', 'fr-who-text'));
  const money = (n: number) => `$${n.toLocaleString('en-US')}`;
  const felonies = Object.values(c.felonies ?? {}).reduce((a, n) => a + n, 0);
  const stat = (label: string, value: string, cls = '') => { const s = el('span', cls); s.append(el('em', '', label), value); return s; };
  const stats = el('span', 'fr-who-stats');
  stats.append(
    stat('Cash', money(c.cash), 'cash'), stat('Bank', money(c.bank ?? 0)),
    stat('Cars', String(c.garage?.length ?? 0)), stat('Record', felonies ? String(felonies) : 'Clean', felonies ? 'hot' : ''),
  );
  t.append(el('small', 'fr-who-tag', 'Playing as'), el('b', '', c.name), stats);
}

/** The latest update, beside the character on the title screen; choosing it opens What's new. */
function drawNews(): void {
  const e = CHANGELOG[0];
  news.hidden = !e;
  if (!e) return;
  const tag = el('small', 'fr-news-tag', 'Latest update');
  if (unseen()) tag.append(el('i', '', 'New'));
  news.replaceChildren(tag, el('b', '', e.title), el('span', '', e.items[0] ?? ''));
}

/** The character builder (front/builder). */
function newCharacter(): void {
  menu.push(builderScreen(f));
}

if (guest) {
  front.hidden = true;
  launch(deps, guest, isCode(hash) ? { room: hash } : { create: { mode: MODES[0]?.id ?? 'free', public: false, slots: RULES.maxPlayers } });
} else {
  drawWho();
  drawNews();
  who.addEventListener('click', () => { if (menu.screen?.title !== 'Characters') menu.push(charactersScreen(f)); });
  news.addEventListener('click', () => { menu.push(whatsNewScreen()); drawNews(); });
  menu.push(mainScreen(f));
  (window as unknown as { __front: unknown }).__front = { menu, backdrop, f }; // dev/debug hook
  // After the models: the game takes this city over, and its tables need their furniture built.
  void modelsReady.catch(() => {}).then(() => backdrop!.start(RULES.citySeed));
  if (!characters().length) newCharacter();
}
