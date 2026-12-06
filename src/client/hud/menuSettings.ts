// Menu › Settings: a tab for each page of the settings registry (game/settingsRegistry.ts), the
// same settings the front end's Settings lists, each a row with its value on the right (a toggle,
// selector or slider). Controls adds the bindings (hud/controlsScreen.ts) under its look settings;
// HUD opens the compass markers as a list of their own. Every page ends with Restore defaults,
// asked first.
import { compassPrefs } from '../game/compassSettings';
import { compassMarkers, PAGES, pageSettings, restorePage, type Setting, type SettingsHost, type SettingsPage } from '../game/settingsRegistry';
import type { ControlsPart } from './controlsScreen';
import type { MenuModal, MenuRow } from './menuModal';

/** A setting as a menu row. */
export function settingRow(s: Setting, group?: string): MenuRow {
  const name = s.label;
  switch (s.kind) {
    case 'toggle': return { name, group, value: { kind: 'toggle', on: s.get(), set: s.set } };
    case 'select': return { name, group, value: { kind: 'select', text: s.text(), step: s.step } };
    case 'slider': return { name, group, value: { kind: 'slider', min: s.min, max: s.max, nudge: s.nudge, get: s.get, set: s.set, format: s.format } };
  }
}

const restoreRow = (menu: MenuModal, what: string, restore: () => void): MenuRow =>
  ({ name: 'Restore defaults', gap: true, onClick: () => menu.ask(`Restore the default ${what}?`, 'Restore', restore) });

export interface SettingsPageDeps { menu: MenuModal; host: SettingsHost; controls: ControlsPart; markers: () => void }

/** A page's rows. */
export function settingsRows(page: SettingsPage, d: SettingsPageDeps): MenuRow[] {
  const { menu, host } = d;
  const label = PAGES.find(([p]) => p === page)![1];
  const rows: MenuRow[] = [];
  for (const s of pageSettings(page, host)) {
    rows.push(settingRow(s, page === 'controls' ? 'Look' : undefined));
    // The compass's markers, as a list of their own, while it's on.
    if (s.id === 'compass' && compassPrefs().on) rows.push({ name: 'Compass markers', fixed: '›', onClick: d.markers });
  }
  if (page === 'controls') rows.push(...d.controls.rows());
  rows.push(restoreRow(menu, `${label} settings`, () => restorePage(page, host)));
  return rows;
}

/** HUD › Compass markers: a toggle for each kind of marker on the compass. */
export function markerRows(menu: MenuModal): MenuRow[] {
  const markers = compassMarkers();
  return [...markers.map((s) => settingRow(s)), restoreRow(menu, 'compass markers', () => markers[0]?.reset())];
}
