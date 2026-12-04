// Settings › Controls: keyboard and controller each pick a layout (game/layouts.ts): Default, the
// way the big open-world games lay them out (fixed), or Custom, your own. Custom's keys are two per
// action (‹ › picks which, choose it and press the new key or mouse button); its buttons are one
// each. Esc cancels a change, Backspace or Delete clears it. Switching to Default and back finds
// Custom as you left it. Saved where the game reads them (game/controls.ts, game/gamepad.ts).
import { type Action, ACTIONS, Bindings, CONTROL_GROUPS, FIXED_KEYS, keyName, MAX_KEYS } from '../../game/controls';
import { Pad, PAD_ACTIONS, padAxes, padButtonName, type PadAction } from '../../game/gamepad';
import type { Layout } from '../../game/layouts';
import { card, type Front, list } from '../context';
import type { Row, Screen } from '../menu';

const CLEAR = new Set(['Backspace', 'Delete']);
const LAYOUT_NAME: Record<Layout, string> = { default: 'Default', custom: 'Custom' };

/** Waits for one key, mouse button or (with a pad) button, then hands it on; the menu sits still. */
function listen(f: Front, take: (code: string | null) => void, pad?: Pad): void {
  f.menu.paused = true;
  let raf = 0;
  const done = (code: string | null) => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('mousedown', onMouse, true);
    cancelAnimationFrame(raf);
    if (pad) pad.capture = null;
    take(code);
    // Let go of the button that was pressed before the menu listens again.
    setTimeout(() => { f.menu.paused = false; f.menu.refresh(); }, 250);
  };
  const onKey = (e: KeyboardEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') done(null); else done(CLEAR.has(e.code) ? '' : pad ? null : e.code);
  };
  const onMouse = (e: MouseEvent) => { if (pad) return; e.preventDefault(); e.stopPropagation(); done(`Mouse${e.button}`); };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousedown', onMouse, true);
  if (pad) {
    // Read the buttons before capturing: the press that chose this row is already down, and only a
    // new one counts.
    pad.poll(); pad.poll();
    pad.capture = (b) => done(String(b));
    const poll = () => { pad.poll(); raf = requestAnimationFrame(poll); };
    raf = requestAnimationFrame(poll);
  }
  f.menu.refresh();
}

/** The Layout row, and (in Custom) copying Default in or going back to the classic set. */
function layoutRow(f: Front, what: string, get: () => Layout, set: (l: Layout) => void): Row {
  const flip = () => { set(get() === 'default' ? 'custom' : 'default'); f.menu.refresh(); };
  return {
    label: 'Layout', value: () => LAYOUT_NAME[get()], step: flip, act: flip,
    detail: () => card('Layout', [
      `Default: the ${what} laid out the way the big open-world games have them. It can't be changed.`,
      `Custom: your own ${what}. Switching to Default and back finds them as you left them.`,
    ]),
  };
}

function customRows(f: Front, what: string, copy: () => void, reset: () => void): Row[] {
  return [
    { group: ' ', label: `Copy the Default ${what} into Custom`, sub: 'Hold', hold: true, act: () => { copy(); f.menu.refresh(); },
      detail: () => card('Copy Default', [`Replaces your custom ${what} with the Default ones, to change from there.`]) },
    { label: `Reset Custom to the classic ${what}`, sub: 'Hold', hold: true, act: () => { reset(); f.menu.refresh(); },
      detail: () => card('Reset Custom', [`Replaces your custom ${what} with the ones the game has always had.`]) },
  ];
}

const fixedCard = (label: string) => card(label, ['Part of the Default layout. Choose Custom (the Layout row) to change it.']);

/** An action's name as a row: what's in brackets or after a colon goes on the line under it
 *  ("Previous weapon (Snotify playing: previous song)": "Previous weapon", then the rest). */
function named(label: string): { label: string; sub?: string } {
  const m = /^(.+?) \((.+)\)$/.exec(label) ?? /^([^:]+): (.+)$/.exec(label);
  return m ? { label: m[1], sub: m[2][0].toUpperCase() + m[2].slice(1) } : { label };
}

export function keyboardScreen(f: Front): Screen {
  const b = new Bindings();
  const slot = new Map<Action, number>();
  let waiting: Action | null = null;
  return {
    title: 'Keyboard and mouse',
    rows(): Row[] {
      const custom = b.layout === 'custom';
      const rows: Row[] = [layoutRow(f, 'keys', () => b.layout, (l) => b.setLayout(l))];
      for (const g of CONTROL_GROUPS) ACTIONS.filter((a) => a.group === g).forEach((a, i) => {
        const at = slot.get(a.id) ?? 0;
        const show = (k: string, s: number) => { const n = k ? keyName(k) : '—'; return custom && s === at ? `[${n}]` : n; };
        rows.push({
          group: i === 0 ? g : undefined, ...named(a.label),
          value: () => (waiting === a.id ? 'Press a key…' : b.slots(a.id).map(show).join('  ')),
          step: custom ? (d) => { slot.set(a.id, (at + d + MAX_KEYS) % MAX_KEYS); } : undefined,
          act: custom ? () => { waiting = a.id; listen(f, (code) => { waiting = null; if (code !== null) b.setSlot(a.id, at, code); }); } : undefined,
          detail: () => (custom
            ? card(a.label, ['Choose it, then press the new key or mouse button. Esc cancels; Backspace clears it.', '‹ › pick which of its two keys to change.'])
            : fixedCard(a.label)),
        });
      });
      rows.push({
        group: ' ', label: 'Keys every layout has', sub: 'Fixed',
        detail: () => card('Keys every layout has', [], list(FIXED_KEYS.map((k) => `${k.input}: ${k.use}`))),
      });
      if (custom) rows.push(...customRows(f, 'keys', () => b.copyDefault(), () => b.reset()));
      return rows;
    },
  };
}

export function controllerScreen(f: Front): Screen {
  const pad = new Pad();
  let waiting: PadAction | null = null;
  return {
    title: 'Controller',
    rows(): Row[] {
      const custom = pad.layout === 'custom';
      const rows: Row[] = [layoutRow(f, 'buttons', () => pad.layout, (l) => pad.setLayout(l)), {
        label: 'Sticks and triggers', sub: 'Fixed in every layout',
        detail: () => card('Sticks and triggers', [], list(padAxes().map((a) => `${a.group}: ${a.input}, ${a.use.toLowerCase()}`))),
      }];
      for (const g of CONTROL_GROUPS) PAD_ACTIONS.filter((a) => a.group === g).forEach((a, i) => rows.push({
        group: i === 0 ? g : undefined, ...named(a.label),
        value: () => (waiting === a.id ? 'Press a button…' : padButtonName(pad.buttonFor(a.id))),
        act: custom ? () => {
          waiting = a.id;
          listen(f, (code) => { waiting = null; if (code === '') pad.bind(a.id, -1); else if (code !== null) pad.bind(a.id, Number(code)); }, pad);
        } : undefined,
        detail: () => (custom ? card(a.label, ['Choose it, then press the new button. Esc cancels; Delete unbinds it.']) : fixedCard(a.label)),
      }));
      if (custom) rows.push(...customRows(f, 'buttons', () => pad.copyDefault(), () => pad.reset()));
      return rows;
    },
  };
}
