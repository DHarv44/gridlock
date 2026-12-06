// Settings: audio, graphics and controls, saved where the game reads them (the same keys as the
// pause menu's), so a change here is there in the next game and the other way round.
import { VOLUME } from '../../audio/sound';
import { RADIO_DEFAULT_ABOUT, RADIO_DEFAULT_LABEL, radioDefaultName, stepRadioDefault } from '../../audio/radioDefault';
import { QUALITY_KEY } from '../../game/quality';
import { PERFORMANCE_KEY } from '../../hud/performancePanel';
import { MIRROR_LABEL, MIRROR_ABOUT, mirrorReflections, setMirrorReflections } from '../../game/mirrorSettings';
import { assistEveryView, setAssistEveryView, STEER_ASSIST_ABOUT } from '../../game/steerAssist';
import { compassPrefs, compassRows } from '../../game/compassSettings';
import { CHASE_ZOOM, TOP_ZOOM } from '../../game/cameraZoom';
import { fovLabel, setFov, setInvert, setSens, VIEW_ABOUT, viewPrefs } from '../../game/viewSettings';
import { RADAR_ABOUT, RADAR_LABEL, radarNorthUp, setRadarNorthUp } from '../../game/radarSettings';
import { card, type Front } from '../context';
import type { Row, Screen } from '../menu';
import { controllerScreen, keyboardScreen } from './controls';

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private window */ }
};

const QUALITIES: { id: string | null; name: string; about: string }[] = [
  { id: null, name: 'Automatic', about: 'Starts high and steps down by itself if frames run slow.' },
  { id: 'high', name: 'High', about: 'Sharp shadows, full resolution.' },
  { id: 'medium', name: 'Medium', about: 'Lighter shadows, reduced resolution.' },
  { id: 'low', name: 'Low', about: 'No shadows, lowest resolution.' },
];

function volumeRow(label: string, v: { key: string; def: number }, about: string, group?: string): Row {
  const get = () => Math.max(1, Math.min(100, Number(read(v.key)) || v.def));
  return {
    group, label, value: () => `${get()}`,
    step: (d) => write(v.key, String(Math.max(1, Math.min(100, Math.round((get() + d * 5) / 5) * 5)))),
    detail: () => card(label, [about]),
  };
}

export function settingsScreen(f: Front): Screen {
  return {
    title: 'Settings',
    rows(): Row[] {
      const q = Math.max(0, QUALITIES.findIndex((x) => x.id === read(QUALITY_KEY)));
      const perf = read(PERFORMANCE_KEY) === 'on';
      const assistAll = assistEveryView();
      return [
        volumeRow('Game volume', VOLUME.game, 'Everything you hear in the street: engines, guns, people, the city.', 'Audio'),
        volumeRow('Music volume', VOLUME.music, 'Car radios, Snotify, and music in clubs and bars.'),
        {
          // The station a car comes on to when you get in (audio/radioDefault.ts).
          label: RADIO_DEFAULT_LABEL, value: radioDefaultName,
          step: (d) => stepRadioDefault(d), detail: () => card(RADIO_DEFAULT_LABEL, [RADIO_DEFAULT_ABOUT]),
        },
        {
          group: 'Graphics', label: 'Quality', value: () => QUALITIES[q].name,
          step: (d) => write(QUALITY_KEY, QUALITIES[(q + d + QUALITIES.length) % QUALITIES.length].id),
          detail: () => card(`Quality: ${QUALITIES[q].name}`, [QUALITIES[q].about]),
        },
        {
          label: MIRROR_LABEL, value: () => mirrorReflections() ? 'On' : 'Off',
          step: () => setMirrorReflections(!mirrorReflections()),
          detail: () => card(MIRROR_LABEL, [MIRROR_ABOUT]),
        },
        {
          label: 'Performance monitor', value: () => (perf ? 'On' : 'Off'),
          step: () => write(PERFORMANCE_KEY, perf ? 'off' : 'on'),
          detail: () => card('Performance monitor', ['Frame rate, memory, network and the game server\'s ticks, in a corner while you play.']),
        },
        {
          group: 'Controls', label: 'Keyboard and mouse', act: () => f.menu.push(keyboardScreen(f)),
          detail: () => card('Keyboard and mouse', ['Two keys for every action. The same key can do different things on foot and in a car.']),
        },
        {
          label: 'Controller', act: () => f.menu.push(controllerScreen(f)),
          detail: () => card('Controller', ['A button for every action. The sticks and triggers keep their layout.']),
        },
        {
          label: 'Steer assist in every view', value: () => (assistAll ? 'On' : 'Off'),
          step: () => setAssistEveryView(!assistAll),
          detail: () => card('Steer assist in every view', [STEER_ASSIST_ABOUT]),
        },
        // The camera zooms (game/cameraZoom.ts), the field of view and look sensitivities
        // (game/viewSettings.ts): the pause menu's View and look group.
        {
          group: 'View and look', label: 'Chase camera distance', value: CHASE_ZOOM.label,
          step: (d) => CHASE_ZOOM.step(d), detail: () => card('Chase camera distance', [CHASE_ZOOM.about()]),
        },
        {
          label: 'Top camera height', value: TOP_ZOOM.label,
          step: (d) => TOP_ZOOM.step(d), detail: () => card('Top camera height', [TOP_ZOOM.about()]),
        },
        {
          label: 'Field of view', value: fovLabel,
          step: (d) => setFov(Math.round(viewPrefs().fov) + d * 2), detail: () => card('Field of view', [VIEW_ABOUT.fov]),
        },
        ...([['look', 'Mouse look'], ['aim', 'Aiming'], ['pad', 'Controller look']] as const).map(([k, label]): Row => ({
          label, value: () => `${viewPrefs()[k]}%`,
          step: (d) => setSens(k, Math.round(viewPrefs()[k] / 10) * 10 + d * 10), detail: () => card(label, [VIEW_ABOUT[k]]),
        })),
        {
          label: 'Invert up and down', value: () => (viewPrefs().invert ? 'On' : 'Off'),
          step: () => setInvert(!viewPrefs().invert), detail: () => card('Invert up and down', [VIEW_ABOUT.invert]),
        },
        {
          // The radar turns with you unless held north-up (game/radarSettings.ts).
          group: 'Radar', label: RADAR_LABEL, value: () => (radarNorthUp() ? 'Off' : 'On'),
          step: () => setRadarNorthUp(!radarNorthUp()),
          detail: () => card(RADAR_LABEL, [RADAR_ABOUT]),
        },
        // The compass bar, and what sits on it (game/compassSettings.ts).
        ...compassRows().filter((r) => r.kind === null || compassPrefs().on).map((r, i): Row => ({
          group: i === 0 ? 'Compass' : undefined, label: r.label, value: () => (r.on() ? 'On' : 'Off'),
          step: () => r.flip(), detail: () => card(r.label, [r.about]),
        })),
      ];
    },
  };
}
