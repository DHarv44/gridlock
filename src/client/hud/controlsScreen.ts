// Menu › Settings › Controls, under the look settings: the bindings for keyboard and mouse (two keys
// an action) or a controller (a button each), grouped by where the action applies, each list with
// its layout (game/layouts.ts): Default, fixed, or Custom, your own. Choosing a slot waits for the
// new key or button; Clear beside it empties it instead. A key or button taken from another action
// says so for a moment. Switching layouts keeps Custom as it was.
import { type Action, ACTIONS, CONTROL_GROUPS as GROUPS, FIXED_KEYS, keyName, MAX_KEYS, overlaps } from '../game/controls';
import { PAD_ACTIONS, padAxes, padButtonName, type PadAction } from '../game/gamepad';
import type { Input } from '../game/input';
import type { Layout } from '../game/layouts';
import type { MenuModal, MenuRow, MenuSlot } from './menuModal';

type Device = 'keys' | 'pad';

/** Names whose part before the note doesn't say what they do. */
const RENAME: Record<string, string> = { 'Chase view': 'Swap shoulder', 'Phone open, on foot': 'Work the phone', View: 'Change view' };

/** An action's name without its note: "Previous weapon (Snotify playing: …)" is "Previous weapon",
 *  "Action: get in/out, talk, shops, property (…)" is "Action". */
export function shortName(label: string): string {
  const s = label.replace(/ \(.*\)$/, '').split(/[:;]/)[0];
  return RENAME[s] ?? s;
}

export interface ControlsPart {
  rows(): MenuRow[];
  /** What the subtitle says for a moment after a binding moved from another action. */
  notice(): string;
  /** Stops waiting for a key or button (leaving the page, closing the menu). */
  stop(): void;
}

export function controlsPart(menu: MenuModal, input: Input): ControlsPart {
  let device: Device = input.pad.active ? 'pad' : 'keys';
  let waitKey: { a: Action; slot: number } | null = null;
  let waitPad: PadAction | null = null;
  let note = '', noteUntil = 0;
  const say = (s: string) => { note = s; noteUntil = Date.now() + 5000; };
  const stop = () => { waitKey = null; waitPad = null; input.capture = null; input.pad.capture = null; };
  const layout = (): Layout => (device === 'keys' ? input.bindings.layout : input.pad.layout);
  const setLayout = (l: Layout) => { stop(); if (device === 'keys') input.bindings.setLayout(l); else input.pad.setLayout(l); };
  const custom = () => layout() === 'custom';

  const bindKey = (a: Action, slot: number, code: string) => {
    if (code) {
      const ctx = ACTIONS.find((d) => d.id === a)!.context;
      const from = ACTIONS.filter((d) => d.id !== a && overlaps(d.context, ctx) && input.bindings.slots(d.id).includes(code));
      if (from.length) say(`${keyName(code)} moved here from ${from.map((d) => shortName(d.label)).join(', ')}`);
    }
    input.bindings.setSlot(a, slot, code);
  };
  const bindPad = (a: PadAction, b: number) => {
    if (b >= 0) {
      const ctx = PAD_ACTIONS.find((d) => d.id === a)!.context;
      const from = PAD_ACTIONS.filter((d) => d.id !== a && overlaps(d.context, ctx) && input.pad.buttonFor(d.id) === b);
      if (from.length) say(`${padButtonName(b)} moved here from ${from.map((d) => shortName(d.label)).join(', ')}`);
    }
    input.pad.bind(a, b);
  };

  const listenKey = (a: Action, slot: number) => {
    stop();
    waitKey = { a, slot };
    input.capture = (code) => {
      if (code !== 'Escape') bindKey(a, slot, code);
      stop();
      menu.refresh();
    };
  };
  const listenPad = (a: PadAction) => {
    stop();
    waitPad = a;
    input.pad.capture = (b) => { bindPad(a, b); stop(); menu.refresh(); };
    // The keyboard can still cancel while waiting.
    const keyCancel = (code: string) => { if (code !== 'Escape') { input.capture = keyCancel; return; } stop(); menu.refresh(); };
    input.capture = keyCancel;
  };
  const clear = (s: Omit<MenuSlot, 'text'>, onClear: () => void): MenuSlot => ({ ...s, text: 'Clear', onClick: () => { onClear(); stop(); } });

  const keyRows = (): MenuRow[] => GROUPS.flatMap((group) => [
    ...ACTIONS.filter((d) => d.group === group).map((def): MenuRow => {
      const slots = input.bindings.slots(def.id).slice(0, MAX_KEYS);
      const waiting = waitKey?.a === def.id ? waitKey.slot : -1;
      return {
        name: shortName(def.label), group,
        slots: slots.map((code, i): MenuSlot => {
          // While one slot waits, the other offers to clear it.
          if (waiting >= 0 && i !== waiting) return clear({}, () => input.bindings.setSlot(def.id, waiting, ''));
          const on = i === waiting;
          return { text: on ? 'Press a key…' : code ? keyName(code) : '—', active: on, empty: !code && !on, onClick: custom() ? () => listenKey(def.id, i) : undefined };
        }),
      };
    }),
    ...FIXED_KEYS.filter((k) => k.group === group).map((k): MenuRow => ({ name: shortName(k.use), group, fixed: k.input })),
  ]);

  const padRows = (): MenuRow[] => GROUPS.flatMap((group) => [
    ...PAD_ACTIONS.filter((d) => d.group === group).map((def): MenuRow => {
      const b = input.pad.buttonFor(def.id), on = waitPad === def.id;
      const slot: MenuSlot = { text: on ? 'Press a button…' : padButtonName(b), active: on, empty: b < 0 && !on, onClick: custom() ? () => listenPad(def.id) : undefined };
      return { name: shortName(def.label), group, slots: on ? [slot, clear({}, () => input.pad.bind(def.id, -1))] : [slot] };
    }),
    ...padAxes().filter((a) => a.group === group).map((a): MenuRow => ({ name: shortName(a.use), group, fixed: a.input })),
  ]);

  return {
    stop,
    notice: () => (Date.now() < noteUntil ? note : ''),
    rows: () => {
      const keys = device === 'keys', what = keys ? 'keys' : 'buttons';
      const rows: MenuRow[] = [
        { name: 'Device', group: 'Bindings', value: { kind: 'select', text: keys ? 'Keyboard and mouse' : 'Controller', step: () => { stop(); device = keys ? 'pad' : 'keys'; } } },
        { name: 'Layout', group: 'Bindings', value: { kind: 'select', text: custom() ? 'Custom' : 'Default', step: () => setLayout(custom() ? 'default' : 'custom') } },
      ];
      if (custom()) rows.push({ name: `Restore default ${what}`, group: 'Bindings', onClick: () => menu.ask(`Restore the default ${what}? Your custom ${what} are replaced.`, 'Restore', () => {
        stop();
        if (keys) input.bindings.copyDefault(); else input.pad.copyDefault();
      }) });
      rows.push({ name: '', head: keys ? ['Primary', 'Secondary'] : ['Button'] }, ...(keys ? keyRows() : padRows()));
      return rows;
    },
  };
}
