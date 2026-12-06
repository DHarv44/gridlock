// What each control does, for the pause menu's Controls tab: the keyboard's keys, the controller's
// buttons and sticks (when one is in use), or touch play's thumbs and taps.
import { type Action, keyName } from '../game/controls';
import { PAD_ACTIONS, padAxes, padButtonName, type PadAction } from '../game/gamepad';
import type { Input } from '../game/input';

const SUMMARY: [Action[], string][] = [
  [['footUp', 'footLeft', 'footDown', 'footRight'], 'Move'], [['jump'], 'Jump / climb'], [['sprint'], 'Sprint'],
  [['gas', 'brake'], 'Accelerate / brake'], [['steerLeft', 'steerRight'], 'Steer'], [['handbrake'], 'Handbrake'],
  [['fire'], 'Fire / swing (auto-aims ahead)'], [['aim'], 'Aim: hold, then the mouse turns you'],
  [['action'], 'Action: get in/out, carjack, shops, property'], [['prevWeapon', 'nextWeapon'], 'Switch weapon'],
];
const SUMMARY_PAD: PadAction[] = ['action', 'jump', 'sprint', 'handbrake', 'fire', 'prevWeapon', 'nextWeapon'];

/** Touch play (game/touch.ts): what each thumb and tap does. */
const TOUCH: [string, string][] = [
  ['Left thumb', 'Point where to go, on foot or driving'], ['Push it far', 'Run (on a horse, gallop)'],
  ['Point behind', 'Driving: handbrake turn; slow: reverse'], ['Let go', 'Stop'],
  ['Right thumb', 'Drag to aim and fire; tap to fire once'], ['Hold it still', 'Driving: handbrake'],
  ['Yellow button', 'Get in or out, doors, shops, talk'], ['Weapon', 'Tap for the next weapon'],
  ['Radar', 'City map'], ['Phone button', 'Phone; tap the bar at its foot to go back'],
];

const rows = (list: string[][]) => list.map(([k, label]) => `<kbd>${k}</kbd><span>${label}</span>`).join('');

function keys(input: Input): string {
  const keysOf = (acts: Action[]) => acts.map((a) => keyName(input.bindings.keys(a)[0] ?? '—')).join(' / ');
  return rows(SUMMARY.map(([a, label]) => [keysOf(a), label])) + rows([['1–9 · wheel', 'Pick weapon']]);
}

function pad(input: Input): string {
  const btn = PAD_ACTIONS.filter((p) => SUMMARY_PAD.includes(p.id)).map((p) => [padButtonName(input.pad.buttonFor(p.id)), p.label]);
  const sticks = padAxes().filter((a) => a.group === 'On foot' || a.group === 'Car').map((a) => [a.input, `${a.use} (${a.group.toLowerCase()})`]);
  return rows([...sticks, ...btn]);
}

export function controlsSummary(input: Input, touch: boolean): string {
  return touch ? rows(TOUCH) : input.pad.active ? pad(input) : keys(input);
}
