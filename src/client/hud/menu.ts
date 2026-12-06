// The pause menu (Esc / Start), in the bar games' box (hud/menuModal.ts), in tabs: Game (resume,
// the map, leave), Character (money, cars, places, record), Settings (volume, graphics), Controls
// (what each key does, and changing them) and Online (the room's code, invites, public or private).
// LB / RB or a click changes tab.
import { FELONIES, UNIVERSE } from '../../shared/packs';
import { type RoomSettings, SETTINGS } from '../../shared/roomSettings';
import type { Sound } from '../audio/sound';
import type { Input } from '../game/input';
import type { QualityGovernor } from '../game/quality';
import { MIRROR_LABEL, MIRROR_ABOUT, mirrorReflections, setMirrorReflections } from '../game/mirrorSettings';
import { assistEveryView, setAssistEveryView, STEER_ASSIST_ABOUT } from '../game/steerAssist';
import { compassPrefs, compassRows } from '../game/compassSettings';
import { CHASE_ZOOM, TOP_ZOOM } from '../game/cameraZoom';
import { setInvert, VIEW_ABOUT, viewPrefs, viewSlider, viewSliders } from '../game/viewSettings';
import { RADAR_ABOUT, RADAR_LABEL, radarNorthUp, setRadarNorthUp } from '../game/radarSettings';
import { RADIO_DEFAULT_ABOUT, RADIO_DEFAULT_LABEL, radioDefaultName, stepRadioDefault } from '../audio/radioDefault';
import type { Quality } from '../render/scene';
import { openControls } from './controlsScreen';
import { controlsSummary } from './controlsSummary';
import { inviteRows } from './inviteLinks';
import type { MenuContent, MenuModal, MenuRow } from './menuModal';
import type { PerformancePanel } from './performancePanel';

const LEVELS: { q: Quality; label: string; sub: string }[] = [
  { q: 'high', label: 'High', sub: 'Sharp shadows, full resolution' },
  { q: 'medium', label: 'Medium', sub: 'Lighter shadows, reduced resolution' },
  { q: 'low', label: 'Low', sub: 'No shadows, lowest resolution' },
];

type Tab = 'game' | 'character' | 'settings' | 'controls' | 'online';
const TABS: [Tab, string][] = [['game', 'Game'], ['character', 'Character'], ['settings', 'Settings'], ['controls', 'Controls'], ['online', 'Online']];

export interface MenuDeps {
  menu: MenuModal; sound: Sound; quality: QualityGovernor; performance: PerformancePanel; input: Input; code: string; leave: () => void;
  /** What you've been busted for (the record), and everything you've done (stats). */
  record: () => Record<string, number>; stats: () => Record<string, number>;
  /** Opens the city map (the menu closes first). */
  map: () => void;
  /** What the Character tab shows. */
  character: () => { name: string; cash: number; bank: number; cars: number; places: number };
  /** Public or private, and whether you're the host (who can switch it). */
  privacy: () => { public: boolean; host: boolean } | null; setPublic: (pub: boolean) => void;
  /** The game's server settings (shared/roomSettings.ts): the host switches them. */
  settings: () => RoomSettings | null; setSetting: (patch: Partial<RoomSettings>) => void;
}

/** One row per server setting: the host switches it; anyone else just sees it. */
function settingRows(d: MenuDeps): MenuRow[] {
  const s = d.settings(), host = !!d.privacy()?.host;
  if (!s) return [];
  return SETTINGS.map((spec, i) => ({
    name: `${spec.label} · ${s[spec.key] ? spec.on : spec.off}`, group: i ? undefined : 'Server settings', disabled: !host,
    sub: host ? spec.about : `${spec.about} Only the host can change it.`,
    onClick: host ? () => d.setSetting({ [spec.key]: !s[spec.key] }) : undefined,
  }));
}

/** The game's Public / Private row: the host switches it; anyone else just sees which. */
function privacyRow(d: MenuDeps): MenuRow[] {
  const p = d.privacy();
  if (!p) return [];
  return [{
    name: p.public ? 'Public game' : 'Private game', group: 'This game', disabled: !p.host,
    sub: p.public ? 'Listed in Multiplayer: anyone can join' : 'Only with the code or an invite link',
    onClick: p.host ? () => d.setPublic(!p.public) : undefined,
  }];
}

/** Counts by crime, in CRIMES pack order, leaving out the ones at none (`none`: what an empty list says). */
function tallyHtml(counts: Record<string, number>, none: string): string {
  const rows = FELONIES.filter((f) => counts[f.kind]).map((f) => `<kbd>${counts[f.kind]}</kbd><span>${f.label}</span>`);
  return rows.length ? `<div class="keys">${rows.join('')}</div>` : `<div class="field">${none}</div>`;
}

const escape = (s: string) => s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

function characterHtml(d: MenuDeps): string {
  const c = d.character();
  const stat = (k: string, v: string, cls = '') => `<div><small>${k}</small><b class="${cls}">${v}</b></div>`;
  return `<div class="mm-who"><h3>${escape(c.name)}</h3><div class="mm-stats">${stat('Cash', money(c.cash), 'cash')}${stat('Bank', money(c.bank))}${stat('Cars', String(c.cars))}${stat('Places', String(c.places))}</div></div>
    <div class="mm-group">Record</div>${tallyHtml(d.record(), 'Clean: never busted for anything')}
    <div class="mm-group">Stats</div>${tallyHtml(d.stats(), 'Nothing yet')}`;
}

/** A 1–100 volume slider with its number. */
const slider = (id: string, label: string, value: number) =>
  `<div class="field volume"><span>${label}</span><input type="range" id="${id}" min="1" max="100" step="1" value="${value}"><b id="${id}-n">${value}</b></div>`;

export function openMenu(d: MenuDeps, start: Tab = 'game'): void {
  const { menu, sound, quality, input, code } = d;
  let tab = start;
  // Values as of opening: putting the live value in the markup would re-render the pane (and
  // drop the slider out from under the pointer) on every move. The numbers update in place.
  const game = sound.gamePercent, music = sound.musicPercent;
  const invites = inviteRows(code, UNIVERSE.id);
  const touch = document.body.classList.contains('touch');
  const body = (): Partial<MenuContent> => {
    switch (tab) {
      case 'game': return { rows: [
        { name: 'Resume', onClick: () => menu.close() },
        { name: 'City map', sub: 'Places, jobs and your waypoint', onClick: () => { menu.close(); d.map(); } },
        { name: 'Leave game', sub: 'Back to the title screen', onClick: d.leave },
      ] };
      case 'character': return { html: characterHtml(d), rows: [] };
      case 'settings': return {
        html: `<div class="mm-group">Volume</div>${slider('vol-game', 'Game', game)}${slider('vol-music', 'Music', music)}`
          + `<div class="mm-group">View and look</div>${viewSliders()}`,
        rows: [
          // (No group: these go on under the sliders' View and look heading.)
          { name: `Invert up and down · ${viewPrefs().invert ? 'On' : 'Off'}`, sub: VIEW_ABOUT.invert,
            onClick: () => { setInvert(!viewPrefs().invert); menu.refresh(); } },
          { name: `Chase camera distance · ${CHASE_ZOOM.label()}`, sub: CHASE_ZOOM.about(),
            onClick: () => { CHASE_ZOOM.step(); menu.refresh(); } },
          { name: `Top camera height · ${TOP_ZOOM.label()}`, sub: TOP_ZOOM.about(),
            onClick: () => { TOP_ZOOM.step(); menu.refresh(); } },
          ...LEVELS.map((l) => ({ name: `${l.label}${quality.current === l.q ? '  ✓' : ''}`, sub: l.sub, group: 'Graphics', onClick: () => quality.choose(l.q) })),
          { name: `${MIRROR_LABEL} · ${mirrorReflections() ? 'On' : 'Off'}`, sub: MIRROR_ABOUT, group: 'Graphics',
            onClick: () => { setMirrorReflections(!mirrorReflections()); menu.refresh(); } },
          { name: 'Performance monitor ' + (d.performance.enabled ? '· On' : '· Off'), sub: 'FPS, memory, network and room ticks', group: 'Graphics', onClick: () => d.performance.toggle() },
          { name: 'Steer assist in every view ' + (assistEveryView() ? '· On' : '· Off'), sub: STEER_ASSIST_ABOUT, group: 'Driving',
            onClick: () => { setAssistEveryView(!assistEveryView()); menu.refresh(); } },
          { name: `${RADIO_DEFAULT_LABEL} · ${radioDefaultName()}`, sub: RADIO_DEFAULT_ABOUT, group: 'Radio',
            onClick: () => { stepRadioDefault(); menu.refresh(); } },
          { name: `${RADAR_LABEL} ${radarNorthUp() ? '· Off' : '· On'}`, sub: RADAR_ABOUT, group: 'Radar',
            onClick: () => { setRadarNorthUp(!radarNorthUp()); menu.refresh(); } },
          // The compass bar, and what sits on it (game/compassSettings.ts); the markers only while it's on.
          ...compassRows().filter((r) => r.kind === null || compassPrefs().on).map((r) => ({
            name: `${r.label} ${r.on() ? '· On' : '· Off'}`, sub: r.about, group: 'Compass', onClick: () => { r.flip(); menu.refresh(); } })),
        ] };
      case 'controls': return {
        html: `<div class="keys">${controlsSummary(input, touch)}</div>`,
        rows: touch ? [] : [{ name: 'Change controls…', sub: 'Keyboard, mouse and controller', group: 'Rebind', onClick: () => openControls(menu, input, () => openMenu(d, 'controls')) }],
      };
      case 'online': return { leadingRows: invites(), rows: [...privacyRow(d), ...settingRows(d)] };
    }
  };
  menu.open(() => ({
    title: 'Paused',
    subtitle: `Room ${code} · the game keeps running`,
    closeText: 'Resume',
    tabs: TABS.map(([t, label]) => ({ label, active: t === tab, onClick: () => { tab = t; menu.refresh(); } })),
    rows: [],
    ...body(),
  }));
  // Delegated so it survives the menu re-rendering.
  menu.el.oninput = (e) => {
    const t = e.target as HTMLInputElement;
    // The view's sliders are live (game/viewSettings.ts): the field of view changes as you drag.
    const view = viewSlider(t.id, Number(t.value));
    if (t.id === 'vol-game') sound.setGame(Number(t.value));
    else if (t.id === 'vol-music') sound.setMusic(Number(t.value));
    else if (view === null) return;
    const n = menu.el.querySelector(`#${t.id}-n`);
    if (n) n.textContent = view ?? t.value;
  };
}
