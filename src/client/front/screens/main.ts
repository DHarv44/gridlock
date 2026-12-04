// The front end's first screen (docs/FRONTEND.md): Continue (when the character has a game to go
// back to), Games, Multiplayer, Characters, What's new. Until there's a character, only Characters.
import { inside, jailUniform, uniformLook } from '../../../shared/hardcore';
import { NEWS } from '../../changelog';
import { card, type Front } from '../context';
import { Stage } from '../builder/stage';
import type { Screen } from '../menu';
import { charactersScreen } from './characters';
import { gamesScreen } from './games';
import { multiplayerScreen } from './multiplayer';
import { settingsScreen } from './settings';
import { unseen, whatsNewScreen } from './whatsNew';

/** The figure's center across the window: 56 px margin plus 30% of the height in from the right. */
const FIGURE_X = (w: number, h: number) => w - 56 - 0.3 * h;

export function mainScreen(f: Front): Screen {
  // The character you're playing as, bottom right from mid-stomach up, lit like the builder (their
  // name stands to its left as an opening credit: front.css body.fr-title .fr-credit).
  let stage: Stage | null = null;
  let shown = '';
  const portrait = () => {
    const c = f.character();
    document.body.classList.toggle('fr-title', !!c);
    if (!c) { stage?.dispose(); stage = null; shown = ''; return; }
    const front = document.getElementById('front')!;
    stage ??= new Stage(front, front.querySelector('.fr-top'), { view: 'bust', facing: -0.3, anchor: FIGURE_X, idle: true });
    // Doing time (shared/hardcore.ts): in the uniform, behind their cell's bars.
    const jailed = inside(c.fate), look = jailed ? uniformLook(c.look, jailUniform()) : c.look;
    const key = c.id + JSON.stringify(look);
    if (key !== shown) { shown = key; stage.show(look); }
    stage.bars(jailed);
    stage.pause(false);
  };
  const off = () => document.body.classList.remove('fr-title');
  return {
    title: '',
    enter: portrait,
    cover: () => { stage?.pause(true); off(); },
    leave: () => { stage?.dispose(); stage = null; shown = ''; off(); },
    rows() {
      const c = f.character();
      const later = 'Make a character first';
      const fresh = unseen();
      return [
        ...(f.invite && c ? [{
          label: `Join ${f.invite}`, sub: 'The game your invite link is for',
          act: () => f.join(f.invite),
          detail: () => card(`Game ${f.invite}`, ['You followed an invite to this game.', `You'll go in as ${c.name}.`]),
        }] : []),
        ...(c?.last?.room ? [{
          label: 'Continue', sub: `${c.name} in game ${c.last.room}`,
          act: () => f.join(c.last!.room, true),
          detail: () => card('Continue', [`Back into game ${c.last!.room}, where ${c.name} left off.`, 'If everyone has left, the game opens again (private) with you in it.']),
        }] : []),
        {
          label: 'Games', sub: c ? 'Start a game, or go back to a recent one' : later, off: !c,
          act: () => f.menu.push(gamesScreen(f)),
          detail: () => card('Games', ['Start a game of your own: pick the mode, who can join, and how many.', 'Your recent games are here too.']),
        },
        {
          label: 'Multiplayer', sub: c ? 'Public games, or join with a code' : later, off: !c,
          act: () => f.menu.push(multiplayerScreen(f)),
          detail: () => card('Multiplayer', ['Every public game going right now, and who is in it.', 'Got a code from a friend? Join with it here.']),
        },
        {
          // Everyone dead for good or inside (shared/hardcore.ts): the roster, with their cards.
          label: 'Characters', sub: c ? `Playing as ${c.name}` : f.characters().length ? 'Nobody free to play: make someone new' : 'Make your first character',
          act: () => (c || f.characters().length ? f.menu.push(charactersScreen(f)) : f.newCharacter()),
          detail: () => card('Characters', ['Up to five characters, each with their own cash, cars, record and respect.']),
        },
        {
          label: 'Settings', sub: 'Audio, graphics and controls',
          act: () => f.menu.push(settingsScreen(f)),
          detail: () => card('Settings', ['Volume, graphics quality, and your keys and controller buttons.', 'The pause menu in a game changes the same settings.']),
        },
        {
          label: 'What\'s new', sub: fresh ? `${fresh} new update${fresh === 1 ? '' : 's'}` : NEWS[0]?.title ?? '',
          act: () => f.menu.push(whatsNewScreen()),
          detail: () => card('What\'s new', NEWS.slice(0, 3).map((e) => `${e.title} · ${e.pinned ? 'pinned' : e.date}`)),
        },
      ];
    },
  };
}
