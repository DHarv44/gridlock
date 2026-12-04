// Esc → Controls: tabs for Keyboard / Mouse (two key slots per action) and Controller (one button
// per action, plus the fixed stick and trigger layout), both grouped by where the action applies.
// Each tab picks its layout (game/layouts.ts): Default, fixed, or Custom, your own (click a slot,
// then press the new key or button). Switching keeps Custom as it was.
import { type Action, ACTIONS, CONTROL_GROUPS as GROUPS, FIXED_KEYS, keyName, MAX_KEYS } from '../game/controls';
import { PAD_ACTIONS, padAxes, padButtonName, type PadAction } from '../game/gamepad';
import type { Input } from '../game/input';
import type { Layout } from '../game/layouts';
import type { MenuModal, MenuRow } from './menuModal';

type Tab = 'keys' | 'pad';
const CLEAR = new Set(['Backspace', 'Delete']);

export function openControls(menu: MenuModal, input: Input, back: () => void, tab: Tab = input.pad.active ? 'pad' : 'keys'): void {
  let waitKey: { a: Action; slot: number } | null = null;
  let waitPad: PadAction | null = null;
  const stop = () => { waitKey = null; waitPad = null; input.capture = null; input.pad.capture = null; };
  const goBack = () => { stop(); back(); };
  const show = (t: Tab) => { stop(); tab = t; menu.refresh(); };
  const layout = (): Layout => (tab === 'keys' ? input.bindings.layout : input.pad.layout);
  const choose = (l: Layout) => { stop(); if (tab === 'keys') input.bindings.setLayout(l); else input.pad.setLayout(l); menu.refresh(); };

  const listenKey = (a: Action, slot: number) => {
    stop();
    waitKey = { a, slot };
    input.capture = (code) => {
      if (code !== 'Escape') input.bindings.setSlot(a, slot, CLEAR.has(code) ? '' : code);
      stop();
      menu.refresh();
    };
    menu.refresh();
  };

  const listenPad = (a: PadAction) => {
    stop();
    waitPad = a;
    input.pad.capture = (b) => { input.pad.bind(a, b); stop(); menu.refresh(); };
    // The keyboard can still cancel (Esc) or unbind (Delete) while waiting.
    const keyCancel = (code: string) => {
      if (CLEAR.has(code)) input.pad.bind(a, -1);
      else if (code !== 'Escape') { input.capture = keyCancel; return; }
      stop();
      menu.refresh();
    };
    input.capture = keyCancel;
    menu.refresh();
  };

  // Default can't be changed: its rows show, but only Custom's take a click.
  const custom = () => layout() === 'custom';

  // Each group: its rebindable keys, then the inputs every layout has.
  const keyRows = (): MenuRow[] => GROUPS.flatMap((group) => [
    ...ACTIONS.filter((d) => d.group === group).map((def): MenuRow => ({
      name: def.label,
      group,
      slots: input.bindings.slots(def.id).slice(0, MAX_KEYS).map((code, i) => {
        const on = waitKey?.a === def.id && waitKey.slot === i;
        return { text: on ? 'press a key…' : code ? keyName(code) : '—', active: on, empty: !code && !on, onClick: custom() ? () => listenKey(def.id, i) : undefined };
      }),
    })),
    ...FIXED_KEYS.filter((k) => k.group === group).map((k): MenuRow => ({ name: k.use, group, price: k.input, affordable: true })),
  ]);

  // Each group: its rebindable buttons, then its fixed sticks and triggers, in the keyboard's order.
  const padRows = (): MenuRow[] => GROUPS.flatMap((group) => [
    ...PAD_ACTIONS.filter((d) => d.group === group).map((def): MenuRow => {
      const b = input.pad.buttonFor(def.id);
      const on = waitPad === def.id;
      return { name: def.label, group, slots: [{ text: on ? 'press a button…' : padButtonName(b), active: on, empty: b < 0 && !on, onClick: custom() ? () => listenPad(def.id) : undefined }] };
    }),
    ...padAxes().filter((a) => a.group === group).map((a): MenuRow => ({ name: a.use, group, price: a.input, affordable: true })),
  ]);

  menu.onClose = stop;
  menu.open(() => {
    const keys = tab === 'keys', l = layout();
    const what = keys ? 'keys' : 'buttons';
    const lead: MenuRow = {
      name: 'Layout', group: 'Layout',
      slots: (['default', 'custom'] as const).map((x) => ({ text: x === 'default' ? 'Default' : 'Custom', active: l === x, onClick: () => choose(x) })),
    };
    const rows = keys ? keyRows() : padRows();
    if (l === 'custom') rows.push(
      { name: `Copy the Default ${what} into Custom`, sub: `Replaces your custom ${what}`, group: 'Done', onClick: () => { stop(); if (keys) input.bindings.copyDefault(); else input.pad.copyDefault(); menu.refresh(); } },
      { name: `Reset Custom to the classic ${what}`, sub: `Replaces your custom ${what}`, group: 'Done', onClick: () => { stop(); if (keys) input.bindings.reset(); else input.pad.reset(); menu.refresh(); } },
    );
    rows.push({ name: 'Back', group: 'Done', onClick: goBack });
    const device = keys ? '' : input.pad.connected ? ' Controller connected.' : ' No controller found: plug one in and press any button.';
    const subtitle = l === 'default'
      ? `Default layout, as the big open-world games have it. Choose Custom to change ${what}: yours are kept.${device}`
      : `${keys ? 'Your keys, two per action. Delete clears a slot, Esc cancels.' : 'Your buttons.'}${device}`;
    return {
      title: 'Controls',
      subtitle,
      closeText: 'Back',
      tabs: [
        { label: 'Keyboard / Mouse', active: keys, onClick: () => show('keys') },
        { label: 'Controller', active: !keys, onClick: () => show('pad') },
      ],
      leadingRows: [lead],
      rows,
      back: goBack,
    };
  });
}
