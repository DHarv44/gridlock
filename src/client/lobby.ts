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
import { createCharacter, deleteCharacter, loadCharacters } from './lobby/characterStore';
import { Creator } from './lobby/creator';
import { figureCanvas } from './lobby/figure';
import { loadModels } from './render/models';

// The Blender-built vehicles and weapons load while you're in the menus.
const modelsReady = loadModels();

const $ = (id: string) => document.getElementById(id)!;
const front = $('front'), errorEl = $('fr-error'), who = $('fr-who');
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

/** The character you'll play as, in the corner; choosing it opens Characters. */
function drawWho(): void {
  const c = f.character();
  who.replaceChildren();
  who.hidden = !c;
  if (!c) return;
  who.appendChild(figureCanvas(c.look, 18, 36));
  const t = who.appendChild(el('span'));
  t.append(el('b', '', c.name), el('small', '', `$${c.cash.toLocaleString('en-US')}`));
}

/** The character creator, over the menu (the full builder is still to come: docs/FRONTEND.md). */
function newCharacter(): void {
  const sheet = front.appendChild(el('div', 'fr-sheet'));
  const box = sheet.appendChild(el('div', 'lobby-card wide'));
  menu.paused = true;
  const close = () => { creator.dispose(); sheet.remove(); menu.paused = false; drawWho(); menu.refresh(); };
  const creator = new Creator(box, characters().length > 0, (d) => {
    const c = createCharacter(d.name, d.look, d.voice);
    if (typeof c === 'string') { creator.error = c; creator.render(); return; }
    pref.set(SEL_KEY, c.id);
    close();
  }, close);
}

if (guest) {
  front.hidden = true;
  launch(deps, guest, isCode(hash) ? { room: hash } : { create: { mode: MODES[0]?.id ?? 'free', public: false, slots: RULES.maxPlayers } });
} else {
  drawWho();
  who.addEventListener('click', () => { if (!menu.paused && menu.screen?.title !== 'Characters') menu.push(charactersScreen(f)); });
  menu.push(mainScreen(f));
  (window as unknown as { __front: unknown }).__front = { menu, backdrop, f }; // dev/debug hook
  void backdrop!.start(RULES.citySeed);
  if (!characters().length) newCharacter();
}
