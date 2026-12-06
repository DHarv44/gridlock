// The station a car's radio comes on to when you get in (audio/radio.ts): the car's own (each car
// comes tuned to its own station, the default), any station, or Off. It tunes only a car nobody's
// tuned yet; one somebody has keeps its station (the server's call, room.ts). Kept on this device;
// the front end's Settings and the game menu's Audio tab list the same row.
import { RADIO } from '../../shared/packs';
import { onDial } from './radioDial';

export const RADIO_DEFAULT_KEY = 'gridlock.radioDefault';
const OFF = 'off';

export const RADIO_DEFAULT_LABEL = 'Car radio';
export const RADIO_DEFAULT_ABOUT = 'The station a car\'s radio is on when you get in, or Off. Car\'s own: every car comes tuned to a station of its own. A car someone has already tuned keeps its station.';

/** The setting: null for the car's own station, -1 for Off, else an index into RADIO. */
export function radioDefault(): number | null {
  let id: string | null = null;
  try { id = localStorage.getItem(RADIO_DEFAULT_KEY); } catch { /* private window */ }
  if (id === OFF) return -1;
  const i = id ? RADIO.findIndex((s) => s.id === id) : -1;
  return i >= 0 ? i : null;
}

/** The row's value. */
export function radioDefaultName(): string {
  const i = radioDefault();
  return i === null ? 'Car\'s own' : i < 0 ? 'Off' : RADIO[i].name;
}

/** Back to the car's own station (the default). */
export function resetRadioDefault(): void {
  try { localStorage.removeItem(RADIO_DEFAULT_KEY); } catch { /* private window */ }
}

/** The next choice (`d` 1) or the one before (-1): the car's own, each station on the dial this
 *  month (radioDial.ts), Off, and around. */
export function stepRadioDefault(d = 1): void {
  const cur = radioDefault();
  const choices: (number | null)[] = [null, ...RADIO.flatMap((s, i) => (onDial(s.id) || i === cur ? [i] : [])), -1];
  const next = choices[(choices.indexOf(cur) + d + choices.length) % choices.length];
  try {
    if (next === null) localStorage.removeItem(RADIO_DEFAULT_KEY);
    else localStorage.setItem(RADIO_DEFAULT_KEY, next < 0 ? OFF : RADIO[next].id);
  } catch { /* private window */ }
}
