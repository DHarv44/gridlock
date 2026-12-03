// Settings › Controls: every action's keys (two each: ‹ › picks which, choose it and press the new
// key or mouse button) and the controller's buttons (choose, then press the button). Esc cancels a
// change, Backspace or Delete clears it. Saved where the game reads them (game/controls.ts,
// game/gamepad.ts).
import { type Action, ACTIONS, Bindings, CONTROL_GROUPS, keyName, MAX_KEYS } from '../../game/controls';
import { Pad, PAD_ACTIONS, padAxes, padButtonName, type PadAction } from '../../game/gamepad';
import { card, type Front, list } from '../context';
import type { Row, Screen } from '../menu';

const CLEAR = new Set(['Backspace', 'Delete']);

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

export function keyboardScreen(f: Front): Screen {
  const b = new Bindings();
  const slot = new Map<Action, number>();
  let waiting: Action | null = null;
  return {
    title: 'Keyboard and mouse',
    rows(): Row[] {
      const rows: Row[] = [];
      for (const g of CONTROL_GROUPS) ACTIONS.filter((a) => a.group === g).forEach((a, i) => {
        const at = slot.get(a.id) ?? 0;
        rows.push({
          group: i === 0 ? g : undefined, label: a.label,
          value: () => waiting === a.id ? 'Press a key…'
            : b.slots(a.id).map((k, s) => { const n = k ? keyName(k) : '—'; return s === at ? `[${n}]` : n; }).join('  '),
          step: (d) => { slot.set(a.id, (at + d + MAX_KEYS) % MAX_KEYS); },
          act: () => { waiting = a.id; listen(f, (code) => { waiting = null; if (code !== null) b.setSlot(a.id, at, code); }); },
          detail: () => card(a.label, ['Choose it, then press the new key or mouse button. Esc cancels; Backspace clears it.', '‹ › pick which of its two keys to change.']),
        });
      });
      rows.push({ group: ' ', label: 'Reset to defaults', sub: 'Hold', hold: true, act: () => { b.reset(); f.menu.refresh(); } });
      return rows;
    },
  };
}

export function controllerScreen(f: Front): Screen {
  const pad = new Pad();
  let waiting: PadAction | null = null;
  const groups = [...new Set(PAD_ACTIONS.map((a) => a.group))];
  return {
    title: 'Controller',
    rows(): Row[] {
      const rows: Row[] = [{
        label: 'Sticks and triggers', sub: 'Fixed layout',
        detail: () => card('Sticks and triggers', [], list(padAxes().map((a) => `${a.group}: ${a.input}, ${a.use.toLowerCase()}`))),
      }];
      for (const g of groups) PAD_ACTIONS.filter((a) => a.group === g).forEach((a, i) => rows.push({
        group: i === 0 ? g : undefined, label: a.label,
        value: () => (waiting === a.id ? 'Press a button…' : padButtonName(pad.buttonFor(a.id))),
        act: () => {
          waiting = a.id;
          listen(f, (code) => { waiting = null; if (code === '') pad.bind(a.id, -1); else if (code !== null) pad.bind(a.id, Number(code)); }, pad);
        },
        detail: () => card(a.label, ['Choose it, then press the new button. Esc cancels; Delete unbinds it.']),
      }));
      rows.push({ group: ' ', label: 'Reset to defaults', sub: 'Hold', hold: true, act: () => { pad.reset(); f.menu.refresh(); } });
      return rows;
    },
  };
}
