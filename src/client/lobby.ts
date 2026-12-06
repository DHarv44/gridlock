// The front end (docs/FRONTEND.md): Bayhaven live behind a menu column (front/backdrop.ts,
// front/menu.ts), the screens in front/screens, the chosen character in the corner, and out into a
// game through front/launch.ts. Loaded by the boot (main.ts) once the universe is installed.
import { MODES, RULES } from '../shared/packs';
import { lockedBy } from '../shared/hardcore';
import { CHANGELOG } from './changelog';
import { Backdrop } from './front/backdrop';
import { drawNews as drawNewsCard, drawWho as drawWhoCard } from './front/cards';
import { type Front, isCode } from './front/context';
import './front/front.css';
import { launch, type LaunchDeps, preloadGame, type Trip } from './front/launch';
import { Menu } from './front/menu';
import { Portrait } from './front/portrait';
import { charactersScreen } from './front/screens/characters';
import { mainScreen } from './front/screens/main';
import { checkGames } from './front/screens/gameList';
import { whatsNewScreen } from './front/screens/whatsNew';
import { uiSound } from './front/uiSound';
import { builderScreen } from './front/builder/builder';
import { deleteCharacter, loadCharacters, startOverCharacter } from './lobby/characterStore';
import { createNext } from './lobby/checkOutExit';
import { loadModels } from './render/models';

// The Blender-built models load while you're in the menus: the city's scenery first (the backdrop
// waits for it), then the vehicles, weapons and furniture (a game waits for all of it).
const models = loadModels();
const modelsReady = models.all;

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
// The character beside every menu (front/portrait.ts), following the screens.
const portrait = new Portrait(front, menu, () => f.character());
menu.onScreen = () => portrait.update();
const resized = () => portrait.update();
window.addEventListener('resize', resized);
const deps: LaunchDeps = { backdrop, front, loading: $('loading'), modelsReady, error: showError,
  leaving: () => { window.removeEventListener('resize', resized); menu.stop(); portrait.dispose(); } };

const f: Front = {
  menu,
  invite: isCode(hash) ? hash : '',
  characters,
  character() {
    // Never one who's dead for good (shared/hardcore.ts): the next one who can play.
    const all = characters().filter((c) => !lockedBy(c.fate));
    return all.find((c) => c.id === pref.get(SEL_KEY)) ?? all[0] ?? null;
  },
  select(id) { pref.set(SEL_KEY, id); drawWho(); menu.refresh(); portrait.update(); pruneGames(); },
  preview: (c) => portrait.preview(c),
  join(code, resume = false) { go({ room: code, resume }); },
  create(g) { go({ create: g }); },
  newCharacter,
  remove(id) {
    deleteCharacter(id);
    drawWho();
    if (characters().length) menu.refresh(); else menu.home();
    portrait.update();
  },
  async startOver(id) {
    const c = characters().find((x) => x.id === id);
    if (!c) return;
    try {
      const r = await fetch('/api/start-over', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, universe: c.universe }) });
      const m = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) { showError(m.error ?? `${c.name} couldn't be started over just now.`); return; }
    } catch {
      showError(`${c.name} couldn't be started over: the server can't be reached.`);
      return;
    }
    startOverCharacter(id);
    drawWho();
    menu.refresh();
    portrait.update();
  },
  error: showError,
};

function go(trip: Trip): void {
  const c = f.character();
  if (!c) { showError(characters().length ? 'Nobody you have can play right now. Make a new character.' : 'Make a character first.'); return; }
  errorEl.textContent = '';
  launch(deps, c, trip);
}

/** The character you'll play as (choosing it opens Characters), and the latest update (What's new):
 *  front/cards.ts. */
const drawWho = () => drawWhoCard(who, f.character());
const drawNews = () => drawNewsCard(news);

/** Games the chosen character's hosts deleted come off their list and Continue (front/screens/gameList.ts). */
function pruneGames(): void {
  const c = f.character();
  if (c) void checkGames(c).then(() => menu.refresh());
}

/** The character builder (front/builder). */
function newCharacter(): void {
  menu.push(builderScreen(f));
}

if (guest) {
  front.hidden = true;
  launch(deps, guest, isCode(hash) ? { room: hash } : { create: { mode: MODES[0]?.id ?? 'free', public: true, slots: RULES.maxPlayers } });
} else {
  drawWho();
  drawNews();
  who.addEventListener('click', () => { if (menu.screen?.title !== 'Characters') menu.push(charactersScreen(f)); });
  news.addEventListener('click', () => { menu.push(whatsNewScreen(menu)); drawNews(); });
  menu.push(mainScreen(f));
  pruneGames();
  // Load-time marks (scripts/front-load.ts, docs/PLAN.md "Performance pass"): the menus are up,
  // the city's scenery models are in, the city's first frame (front/backdrop.ts).
  performance.mark('front:menu');
  (window as unknown as { __front: unknown }).__front = { menu, backdrop, f }; // dev/debug hook
  // The city once its scenery's in (the game takes it over; its rooms wait for the furniture), and
  // the game's own code fetched in the background once everything's in.
  void models.scenery.then(() => { performance.mark('front:models'); return backdrop!.start(RULES.citySeed, modelsReady); });
  void modelsReady.then(() => setTimeout(preloadGame, 1500));
  // No characters yet, or one just checked out (lobby/checkOutExit.ts): straight to the creator.
  if (createNext() || !characters().length) newCharacter();
}
