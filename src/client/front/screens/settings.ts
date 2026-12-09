// Settings: the same pages and settings as the game's menu (game/settingsRegistry.ts), saved where
// the game reads them, so a change here is there in the next game and the other way around. Each
// page lists its settings (◂ ▸ change one, the panel beside it says what it does) and ends with
// Restore defaults, held; Controls adds the keyboard and controller bindings, HUD the compass
// markers.
import { fullscreenText } from '../../game/fullscreen';
import { compassPrefs } from '../../game/compassSettings';
import { compassMarkers, PAGES, pageSettings, restorePage, type Setting, type SettingsPage } from '../../game/settingsRegistry';
import { card, type Front, list } from '../context';
import type { Row, Screen } from '../menu';
import { controllerScreen, keyboardScreen } from './controls';

/** A setting as a row of the front end's menu. */
function settingRow(s: Setting, group?: string): Row {
  const base = { group, label: s.label, detail: () => card(s.label, [s.about]) };
  switch (s.kind) {
    case 'toggle': return { ...base, value: () => (s.get() ? 'On' : 'Off'), step: () => s.set(!s.get()) };
    case 'select': return { ...base, value: s.text, step: (d) => s.step(d) };
    case 'slider': return {
      ...base, value: () => s.format(s.get()),
      step: (d) => s.set(Math.max(s.min, Math.min(s.max, s.get() + d * s.nudge))),
    };
  }
}

const restoreRow = (f: Front, what: string, restore: () => void): Row => ({
  group: ' ', label: 'Restore defaults', hold: true, act: () => { restore(); f.menu.refresh(); },
  detail: () => card('Restore defaults', [`Hold to put the ${what} back the way the game starts.`]),
});

function markersScreen(f: Front): Screen {
  return {
    title: 'Compass markers',
    rows: () => {
      const markers = compassMarkers();
      return [...markers.map((s) => settingRow(s)), restoreRow(f, 'compass markers', () => markers[0]?.reset())];
    },
  };
}

function pageScreen(f: Front, page: SettingsPage, title: string): Screen {
  let lastFullscreen = fullscreenText();
  return {
    title,
    tick: () => {
      if (page !== 'graphics' || lastFullscreen === fullscreenText()) return false;
      lastFullscreen = fullscreenText(); return true;
    },
    rows(): Row[] {
      const rows: Row[] = [];
      for (const s of pageSettings(page)) {
        rows.push(settingRow(s));
        if (s.id === 'compass' && compassPrefs().on) rows.push({
          label: 'Compass markers', act: () => f.menu.push(markersScreen(f)),
          detail: () => card('Compass markers', ['What sits on the compass: your waypoint, missions, other players, and kinds of place.']),
        });
      }
      if (page === 'controls') rows.push(
        {
          group: 'Bindings', label: 'Keyboard and mouse', act: () => f.menu.push(keyboardScreen(f)),
          detail: () => card('Keyboard and mouse', ['Two keys for every action. The same key can do different things on foot and in a car.']),
        },
        {
          label: 'Controller', act: () => f.menu.push(controllerScreen(f)),
          detail: () => card('Controller', ['A button for every action. The sticks and triggers keep their layout.']),
        },
      );
      rows.push(restoreRow(f, `${title} settings`, () => restorePage(page)));
      return rows;
    },
  };
}

export function settingsScreen(f: Front): Screen {
  return {
    title: 'Settings',
    rows: () => PAGES.map(([page, title]): Row => ({
      label: title, act: () => f.menu.push(pageScreen(f, page, title)),
      detail: () => card(title, [], list([...pageSettings(page).map((s) => s.label), ...(page === 'controls' ? ['Keyboard and mouse', 'Controller'] : [])])),
    })),
  };
}
