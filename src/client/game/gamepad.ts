// Gamepad (browser standard mapping): analog sticks and triggers, rebindable buttons, edge detection.
// No package: the Gamepad API is polled once per frame.
import { type Context, overlaps } from './controls';
import { DEFAULT_PAD, type Layout, layoutOf, setLayout } from './layouts';
import { readPad } from './padGuard';

const DPAD = ['D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick click', 'Right stick click', ...DPAD, 'Guide'];
const PLAYSTATION = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', ...DPAD, 'PS', 'Touchpad'];
/** Button names follow the pad in use (PlayStation or Xbox-style). */
let names = XBOX;
export const padButtonName = (i: number): string => (i < 0 ? 'unbound' : names[i] ?? `Button ${i}`);

/** Sony's USB vendor id, or the names its pads report. */
// A DualShock 4 calls itself "Wireless Controller"; so does an Xbox Series pad over Bluetooth ("Xbox
// Wireless Controller", Microsoft's vendor id 045e), so Xbox is ruled out first.
const isPlayStation = (id: string) => !/xbox|045e/i.test(id) && /054c|dualshock|dualsense|wireless controller/i.test(id);

/** Raw button indices used to drive menus (fixed, so menus always work). */
export const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, up: 12, down: 13, left: 14, right: 15 } as const;

export type PadAction = 'coverHold' | 'jump' | 'sprint' | 'crouch' | 'call' | 'handbrake' | 'horn' | 'gallop' | 'hitch' | 'climb' | 'descend'
  | 'fire' | 'reload' | 'prevWeapon' | 'nextWeapon' | 'action' | 'radio' | 'radioPrev' | 'map' | 'scores' | 'menu' | 'phone' | 'inventory'
  | 'view' | 'precisionHead' | 'precisionLegs';

/** Button actions, each its own setting, grouped by where they apply; the same button can do
 *  different jobs in different groups (A: jump / handbrake / climb). Sticks and triggers are
 *  fixed (see padAxes). `button`: the classic layout, Custom's starting point (Default's is
 *  game/layouts.ts DEFAULT_PAD). */
export const PAD_ACTIONS: { id: PadAction; label: string; context: Context; group: string; button: number }[] = [
  // No unused standard button: exposed for rebinding without replacing an existing action.
  { id: 'coverHold', label: 'Shelter (hold; Aim to peek)', context: 'foot', group: 'Weapons', button: -1 },
  { id: 'crouch', label: 'Crouch', context: 'foot', group: 'On foot', button: -1 },
  { id: 'precisionHead', label: 'Top view: aim at head (hold)', context: 'foot', group: 'Weapons', button: -1 },
  { id: 'precisionLegs', label: 'Top view: aim at legs (hold)', context: 'foot', group: 'Weapons', button: -1 },
  { id: 'jump', label: 'Jump, climb, vault', context: 'foot', group: 'On foot', button: 0 },
  // On a stick click, sprint is click to run, until the stick's let go (game/input.ts).
  { id: 'sprint', label: 'Sprint', context: 'foot', group: 'On foot', button: 10 },
  { id: 'call', label: 'Call your car / horse',context: 'foot', group: 'On foot', button: 1 },
  { id: 'handbrake', label: 'Handbrake', context: 'car', group: 'Car', button: 0 },
  { id: 'horn', label: 'Horn / siren / music', context: 'car', group: 'Car', button: 10 },
  { id: 'gallop', label: 'Gallop (on horseback) / nitrous', context: 'car', group: 'Car', button: 1 },
  { id: 'hitch', label: 'Hitch / unhitch trailer or wagon (stopped)', context: 'car', group: 'Car', button: 2 },
  // In a vehicle it has D-pad down from Scores (game/input.ts).
  { id: 'radioPrev', label: 'Previous radio station', context: 'car', group: 'Car', button: 13 },
  { id: 'climb', label: 'Climb', context: 'air', group: 'Helicopter', button: 0 },
  { id: 'descend', label: 'Descend', context: 'air', group: 'Helicopter', button: 1 },
  { id: 'fire', label: 'Fire / swing', context: 'any', group: 'Weapons', button: 5 },
  // Everywhere: in a vehicle too (a driver fires one-handed).
  { id: 'reload', label: 'Reload', context: 'any', group: 'Weapons', button: 2 },
  { id: 'prevWeapon', label: 'Previous weapon (Snotify playing: previous song)', context: 'any', group: 'Weapons', button: 14 },
  { id: 'nextWeapon', label: 'Next weapon (Snotify playing: next song)', context: 'any', group: 'Weapons', button: 15 },
  { id: 'action', label: 'Action: get in/out, talk, shops, property (on foot, hold: info card)', context: 'any', group: 'General', button: 3 },
  { id: 'radio', label: 'Next radio station', context: 'car', group: 'Car', button: 12 },
  { id: 'map', label: 'City map', context: 'any', group: 'General', button: 8 },
  { id: 'scores', label: 'Scores (hold)', context: 'any', group: 'General', button: 13 },
  { id: 'menu', label: 'Menu', context: 'any', group: 'General', button: 9 },
  { id: 'phone', label: 'Phone', context: 'any', group: 'General', button: 4 },
  // A PlayStation pad's touchpad, the big button in the middle (an Xbox-style pad has none: rebind it).
  { id: 'inventory', label: 'Inventory', context: 'any', group: 'General', button: 17 },
  { id: 'view', label: 'View: top-down, first person, chase', context: 'any', group: 'General', button: 11 },
];

/** The fixed stick and trigger layout per group, named for the pad in use. */
export const padAxes = (): { group: string; input: string; use: string }[] => [
  { group: 'On foot', input: 'Left stick', use: 'Move (any direction; push further to run)' },
  { group: 'On foot', input: 'Right stick', use: `Aim (chase view, ${viewButtonName()} held: zoom in and out)` },
  { group: 'On foot', input: padButtonName(7), use: 'Fire' },
  { group: 'On foot', input: padButtonName(6), use: 'Aim (hold: closes in, crosshair; in every view)' },
  { group: 'Car', input: 'Left stick', use: 'Steer' },
  { group: 'Car', input: padButtonName(7), use: 'Accelerate' },
  { group: 'Car', input: padButtonName(6), use: 'Brake / reverse' },
  { group: 'Car', input: 'Right stick', use: 'Aim out of the window (drive-by)' },
  { group: 'Helicopter', input: 'Left stick', use: 'Turn' },
  { group: 'Helicopter', input: padButtonName(7), use: 'Fly forward' },
  { group: 'Helicopter', input: padButtonName(6), use: 'Fly back' },
  { group: 'Helicopter', input: 'Right stick', use: 'Aim the guns (around the nose)' },
  { group: 'Tank', input: 'Right stick', use: 'Point the turret' },
];

// Bumped when defaults change (v2: every action its own setting, grouped by context).
const STORE = 'gridlock.pad.v2';
/** Classic buttons moved since a Custom map may have been saved: each action still on one of its
 *  old buttons takes its new one (sprint to L3, the view to R3, the horn to L3, calling your car to
 *  B). Done once per browser (MOVED_KEY). */
const MOVED_KEY = 'gridlock.pad.moved.1';
const MOVED: [PadAction, (number | undefined)[]][] = [['sprint', [1]], ['view', [10, undefined]], ['horn', [10, 11]], ['call', [10, 11]]];
const DEAD = 0.16;

/** Radial deadzone rescaled to 0..1 so small stick motions still move smoothly. */
function stick(x: number, y: number): [number, number] {
  const m = Math.hypot(x, y);
  if (m < DEAD) return [0, 0];
  const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
  return [x * k, y * k];
}

const trigger = (v: number) => (v < 0.06 ? 0 : Math.min(1, (v - 0.06) / 0.9));

/** The button the view's changed with, as the player's layout has it (for help text). */
export const viewButtonName = (): string => padButtonName(new Pad().buttonFor('view'));

/** This window has the focus (the pad is ours to read). */
export const focused = (): boolean => typeof document === 'undefined' || document.hasFocus();

export class Pad {
  connected = false;
  /** The controller was the last thing touched (cleared by keyboard use). */
  active = false;
  lx = 0; ly = 0; rx = 0; ry = 0; lt = 0; rt = 0;
  private buttons: boolean[] = [];
  private prev: boolean[] = [];
  /** Custom: the player's own buttons (saved). Default is fixed (game/layouts.ts). */
  private map = new Map<PadAction, number>();
  private layoutNow: Layout = layoutOf('pad');
  /** When set, the next button press is handed to this callback instead of the game. */
  capture: ((button: number) => void) | null = null;

  constructor() {
    this.defaults();
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Record<string, number> | null;
      if (saved) {
        for (const a of PAD_ACTIONS) if (typeof saved[a.id] === 'number') this.map.set(a.id, saved[a.id]);
        // An action added since they saved takes its classic button; one of theirs on that button
        // that could clash moves to where the classic layout has it now (else goes unbound).
        for (const n of PAD_ACTIONS) {
          if (typeof saved[n.id] === 'number') continue;
          for (const d of PAD_ACTIONS) {
            if (d.id !== n.id && this.map.get(d.id) === n.button && overlaps(d.context, n.context)) this.map.set(d.id, d.button !== n.button ? d.button : -1);
          }
        }
        if (!localStorage.getItem(MOVED_KEY)) this.move(saved);
        this.offReload();
      }
      localStorage.setItem(MOVED_KEY, '1');
    } catch { /* defaults */ }
  }

  /** The MOVED buttons, onto a saved Custom map; anything else of theirs that could clash with one
   *  goes unbound. */
  private move(saved: Record<string, number>): void {
    const moving = MOVED.filter(([id, old]) => old.includes(saved[id]));
    if (!moving.length) return;
    for (const [id] of moving) {
      const n = PAD_ACTIONS.find((d) => d.id === id)!;
      for (const d of PAD_ACTIONS) {
        if (d.id !== id && !MOVED.some(([m]) => m === d.id) && this.map.get(d.id) === n.button && overlaps(d.context, n.context)) this.map.set(d.id, -1);
      }
      this.map.set(id, n.button);
    }
    this.save();
  }

  /** A Custom map copied from the old Default had the radio and descending on Reload's button (B):
   *  each takes Default's button now, and anything else of theirs that could clash there goes
   *  unbound (bar Scores, which a vehicle takes from the radio: game/input.ts). */
  private offReload(): void {
    let moved = false;
    for (const id of ['radio', 'descend'] as const) {
      const b = this.map.get(id), to = DEFAULT_PAD[id], ctx = PAD_ACTIONS.find((d) => d.id === id)!.context;
      if (b === undefined || b < 0 || b !== this.map.get('reload')) continue;
      for (const d of PAD_ACTIONS) {
        if (d.id !== id && d.id !== 'scores' && this.map.get(d.id) === to && overlaps(d.context, ctx)) this.map.set(d.id, -1);
      }
      this.map.set(id, to);
      moved = true;
    }
    if (moved) this.save();
  }

  /** The layout in use: Default (fixed) or Custom (yours). */
  get layout(): Layout { return this.layoutNow; }

  /** Switches layout; Custom's buttons are kept whatever's chosen. */
  setLayout(l: Layout): void {
    this.layoutNow = l;
    setLayout('pad', l);
  }

  buttonFor(a: PadAction): number {
    return this.buttonIn(this.layoutNow, a);
  }

  buttonIn(l: Layout, a: PadAction): number {
    return l === 'default' ? DEFAULT_PAD[a] : this.map.get(a) ?? -1;
  }

  /** Binds a button in Custom (Default can't be changed); actions that could clash with this one
   *  (same or overlapping group) lose it. */
  bind(a: PadAction, button: number): void {
    if (this.layoutNow !== 'custom') return;
    const ctx = PAD_ACTIONS.find((d) => d.id === a)!.context;
    for (const d of PAD_ACTIONS) if (d.id !== a && this.map.get(d.id) === button && overlaps(d.context, ctx)) this.map.set(d.id, -1);
    this.map.set(a, button);
    this.save();
  }

  /** Custom back to the classic buttons. */
  reset(): void {
    this.defaults();
    this.save();
  }

  /** Custom made a copy of Default (to change from there). */
  copyDefault(): void {
    for (const a of PAD_ACTIONS) this.map.set(a.id, DEFAULT_PAD[a.id]);
    this.save();
  }

  private defaults(): void {
    for (const a of PAD_ACTIONS) this.map.set(a.id, a.button);
  }

  private save(): void {
    try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(this.map))); } catch { /* ignore */ }
  }

  /** Name of the pad being read, or '' when none. */
  name = '';

  /** Reads the gamepad in use; call once per frame. Which pad, and which of its sticks, triggers
   *  and buttons to believe, is game/padGuard.ts's: only standard-mapped pads, the one last really
   *  touched, and nothing that's sat held over since the pad turned up (a flight stick or throttle
   *  posing as a pad). While another window has the focus the pad is someone else's (the browser
   *  still reports a pad driving another app): it reads as untouched, so nothing fires or sticks,
   *  and it's read again the moment this window has it. */
  poll(): void {
    const gp = readPad();
    this.connected = !!gp;
    if (gp && gp.id !== this.name) { this.name = gp.id; names = isPlayStation(gp.id) ? PLAYSTATION : XBOX; }
    if (!gp) this.name = '';
    this.prev = this.buttons;
    if (!gp || !focused()) { this.untouched(); return; }
    this.buttons = gp.buttons;
    [this.lx, this.ly] = stick(gp.axes[0], gp.axes[1]);
    [this.rx, this.ry] = stick(gp.axes[2], gp.axes[3]);
    this.lt = trigger(gp.lt);
    this.rt = trigger(gp.rt);
    if (this.buttons.some(Boolean) || this.lx || this.ly || this.rx || this.ry || this.lt || this.rt) this.active = true;
    if (this.capture) {
      const i = this.buttons.findIndex((b, k) => b && !this.prev[k]);
      if (i >= 0) { const cb = this.capture; this.capture = null; cb(i); }
    }
  }

  /** Nothing held, sticks and triggers at rest. */
  private untouched(): void { this.buttons = []; this.lx = this.ly = this.rx = this.ry = this.lt = this.rt = 0; }

  /** The window lost the focus: whatever was held is let go now (a release, once), not on the
   *  next poll. */
  release(): void { this.prev = this.buttons; this.untouched(); }

  rawHeld(i: number): boolean { return !!this.buttons[i]; }
  rawPressed(i: number): boolean { return !!this.buttons[i] && !this.prev[i]; }
  rawReleased(i: number): boolean { return !this.buttons[i] && !!this.prev[i]; }

  /** Buttons something on screen has taken for now (a ringing phone's D-pad, A and B): the game's
   *  actions don't see them, the sticks and triggers still drive. */
  readonly taken = new Set<number>();
  /** Buttons kept until they're given back (build mode's X and B, game/build.ts): taken again on
   *  every poll, which clears `taken`. */
  readonly kept = new Set<number>();

  held(a: PadAction): boolean { const b = this.buttonFor(a); return !this.taken.has(b) && this.rawHeld(b); }
  pressed(a: PadAction): boolean { const b = this.buttonFor(a); return !this.taken.has(b) && this.rawPressed(b); }
  released(a: PadAction): boolean { const b = this.buttonFor(a); return !this.taken.has(b) && this.rawReleased(b); }
}
