// Keyboard, mouse buttons and gamepad buttons mapped through rebindable actions. Edge actions latch
// until the next sim tick consumes them; UI actions fire callbacks immediately. Analog sticks and
// triggers are read by Steering straight from `pad`.
import { BTN } from '../../shared/protocol';
import { type Action, ACTIONS, Bindings } from './controls';
import { PAD, Pad, PAD_ACTIONS, type PadAction } from './gamepad';
import { PadLook } from './padLook';
import { assistEveryView } from './steerAssist';
import { fromTouch, type TouchControls } from './touch';

export type UiAction = 'action' | 'chat' | 'map' | 'menu' | 'radio' | 'radioPrev' | 'scoreOn' | 'scoreOff' | 'phone' | 'songPrev' | 'songNext' | 'inventory' | 'view';
/** `use` (X / Square) and `turn` (Y / Triangle): the inventory's use and rotate. */
export type NavCmd = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'zoomIn' | 'zoomOut' | 'use' | 'turn';

const EDGE_BTN: Partial<Record<Action, number>> = { prevWeapon: BTN.prev, nextWeapon: BTN.next, horn: BTN.horn, call: BTN.call, hitch: BTN.hitch, reload: BTN.reload };
const KIND = new Map(ACTIONS.map((a) => [a.id, a.kind]));
const PAD_IDS = new Set<string>(PAD_ACTIONS.map((d) => d.id));
/** With the mouse this close (px) to your character, aiming doesn't turn you. */
const AIM_DEAD = 6;
/** First person: how far a pixel of mouse turns your head (rad), and how far up or down it goes. */
const FP_MOUSE = 0.0025, FP_PITCH = 1.2;
/** The left trigger pulled this far is Aim held, on foot. */
const PAD_AIM = 0.3;
const NAV: [number, NavCmd][] = [[PAD.up, 'up'], [PAD.down, 'down'], [PAD.left, 'left'], [PAD.right, 'right'], [PAD.a, 'ok'], [PAD.b, 'back'], [PAD.rb, 'zoomIn'], [PAD.lb, 'zoomOut'], [PAD.x, 'use'], [PAD.y, 'turn']];

export class Input {
  readonly bindings = new Bindings();
  readonly pad = new Pad();
  /** On foot the right trigger fires (in vehicles it is the gas); set by Steering each tick. */
  triggerFires = true;
  onInspect: (x: number, y: number) => void = () => {};
  private mouseFireTap = false;
  onNav: (c: NavCmd) => void = () => {};
  private navRepeat = -1;
  private down = new Set<string>();
  private edges = 0;
  private pressed = new Set<Action>(); // held actions pressed since the last tick (taps shorter than a tick)
  weaponWish = -1;
  /** Which of your weapons number key `d` (1-9, 0) picks, -1 none: the inventory's slots
   *  (hud/inventory). Unset: the d-th weapon. */
  digitWish: ((d: number) => number) | null = null;
  private on = true;
  /** Off while a menu, a game or a chat is over the view. In first person it lets the mouse go for
   *  it, and takes it back after, so the mouse turns your head again without a click. */
  get enabled(): boolean { return this.on; }
  set enabled(v: boolean) {
    if (v === this.on) return;
    this.on = v;
    if (!v && document.pointerLockElement) document.exitPointerLock();
    else if (v && this.fp && this.inVehicle) this.takeMouse();
  }
  /** On foot in first person or the chase view, the right button is held on the game: the mouse is
   *  locked and turns you. On its own that's never aiming (footButton). */
  private turning = false;
  /** Your gun raised with the mouse on foot: the left button pressed while turning (footButton). */
  private raised = false;
  /** Set by steering each tick: aiming on purpose (Aim held, or the right stick). */
  aimingNow = false;
  /** When set, the next key or mouse button is handed to this callback instead of the game. */
  capture: ((code: string) => void) | null = null;
  onUi: (a: UiAction) => void = () => {};
  /** True while Snotify is what's playing: Previous / Next weapon skip songs instead. */
  skipsSongs: () => boolean = () => false;
  /** You're in a vehicle (the pad's car buttons apply). */
  inVehicle = false;

  /** Previous / Next weapon, unless they're skipping songs: true if they did. */
  private songSkip(a: Action): boolean {
    if ((a !== 'prevWeapon' && a !== 'nextWeapon') || !this.skipsSongs()) return false;
    this.onUi(a === 'prevWeapon' ? 'songPrev' : 'songNext');
    return true;
  }

  /** Mouse aim: while Aim is held, the crosshair is where the mouse is on screen, and you face from
   *  your character (`anchorX/Y`, kept by the HUD each frame) toward it. */
  mouseX = 0;
  mouseY = 0;
  private mouseSeen = false;
  anchorX = 0;
  anchorY = 0;
  private aiming = false;
  /** Current facing, kept by Steering so a new aim starts where you already face. */
  facingHint = 0;
  /** First person and the chase view (\, render/seatView.ts): W/S walk the way you look and A/D
   *  sidestep, the left button fires, and the mouse, locked to the game, turns you and tips your
   *  head. On foot it's locked only while the right button is held: otherwise it's free, for the
   *  phone and the HUD. In a vehicle it's the game's all the time. */
  fp = false;
  /** Where you look in first person: the way (rad, as facings go) and how far down (rad, - up). */
  fpYaw = 0;
  fpPitch = 0;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => this.key(e, e.code, true));
    window.addEventListener('keyup', (e) => this.key(e, e.code, false));
    // Another window takes the focus: everything held is let go, the pad's too (it isn't read
    // again until this window has the focus back: game/gamepad.ts).
    window.addEventListener('blur', () => { this.release(); this.pad.release(); });
    window.addEventListener('mousemove', (e) => {
      if (fromTouch()) return; // a tap's made-up mouse events (game/touch.ts)
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.mouseSeen = true;
      // On foot the held right button turns you even if the browser refused the pointer lock.
      const turns = document.pointerLockElement === canvas || (!this.inVehicle && this.turning);
      if (this.fp && this.enabled && turns) this.turnHead(e.movementX * FP_MOUSE, e.movementY * FP_MOUSE);
      // Moving the mouse is back on keyboard and mouse (the crosshair shows again).
      if (e.movementX || e.movementY) this.pad.active = false;
    });
    // No pointer over the game: aiming shows the crosshair where the mouse is.
    canvas.style.cursor = 'none';
    window.addEventListener('mousedown', (e) => {
      if (fromTouch() && !this.capture) return;
      if (this.capture) { e.preventDefault(); this.takeCapture(`Mouse${e.button}`); return; }
      // First person and the chase view. On foot the mouse is free (footButton). In a vehicle a click
      // takes the mouse (after Esc let it go), then the left button fires. A click on the phone or
      // the HUD isn't on the game's canvas, so it never reaches the gun.
      if (this.fp && e.target === canvas && this.enabled) {
        if (!this.inVehicle) { this.footButton(e.button, true); return; }
        if (document.pointerLockElement !== canvas) { this.lock = canvas; canvas.requestPointerLock(); return; }
        this.press(`Mouse${e.button}`, true);
        return;
      }
      if (e.target === canvas && e.button === 0 && !this.down.has('Mouse2')) {
        if (this.enabled && !this.navMode) this.onInspect(e.clientX, e.clientY);
        return;
      }
      if (e.target === canvas) this.press(`Mouse${e.button}`, true);
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2 && this.turning) { this.footButton(2, false); return; }
      if (e.button === 2) { this.down.delete('Mouse0'); this.mouseFireTap = false; }
      this.press(`Mouse${e.button}`, false);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.lock = canvas;
    canvas.addEventListener('wheel', (e) => {
      if (this.enabled) this.edges |= e.deltaY > 0 ? BTN.next : BTN.prev;
    }, { passive: true });
  }

  /** The game's canvas, which holds the mouse in first person. */
  private lock: HTMLCanvasElement | null = null;

  /** First person on or off: on, you look the way you already face and the mouse is the game's;
   *  off, the mouse is let go. */
  setFirstPerson(on: boolean): void {
    this.fp = on;
    if (on) {
      this.fpYaw = this.facingHint; this.fpPitch = 0;
      if (this.inVehicle) this.takeMouse();
    } else if (document.pointerLockElement) document.exitPointerLock();
    this.syncPointer();
  }

  /** A mouse button on the game, on foot in first person or the chase view. The right button held
   *  locks the mouse and turns you; on its own it's never Aim (Aim warns people and starts hold-ups).
   *  When Aim is on the right button, the left one pressed while turning raises your gun instead of
   *  firing; raised, the left button fires, and letting go of the right lowers it. Anything else on
   *  the right button works as usual, and with Aim on a key that key aims. */
  private footButton(button: number, isDown: boolean): void {
    const code = `Mouse${button}`;
    if (button === 2) {
      this.turning = isDown;
      if (isDown) this.takeMouse();
      else if (this.raised) { this.raised = false; this.stopAim(); }
      this.press(code, isDown, 'aim');
      this.syncPointer();
      return;
    }
    if (button === 0 && isDown && this.turning && !this.raised && this.bindings.actionsFor('Mouse2').includes('aim')) {
      this.raised = true;
      this.startAim();
      return;
    }
    this.press(code, isDown);
  }

  /** Locks the mouse to the game (refused without a click when Esc let it go: then a click takes
   *  it, as ever). */
  private takeMouse(): void {
    if (!this.lock || document.pointerLockElement === this.lock) return;
    Promise.resolve(this.lock.requestPointerLock() as Promise<void> | undefined).catch(() => {});
  }

  private wasInVehicle = false;
  /** Each frame (and as the right button goes down or up), in first person and the chase view: on
   *  foot the mouse is free and shows over the game, except while the right button turns you; in a
   *  vehicle it's the game's (taken as you get in). In the top view nothing changes: the crosshair
   *  is the pointer. */
  syncPointer(): void {
    const lock = this.lock;
    if (!lock) return;
    if (this.fp && this.inVehicle && !this.wasInVehicle && this.on) this.takeMouse();
    this.wasInVehicle = this.inVehicle;
    const free = this.fp && !this.inVehicle && !this.turning;
    if (free && document.pointerLockElement === lock) document.exitPointerLock();
    lock.style.cursor = free ? 'default' : 'none';
  }

  /** Turns your head in first person (rad across, rad down). */
  turnHead(dx: number, dy: number): void {
    this.fpYaw += dx;
    this.fpPitch = Math.max(-FP_PITCH, Math.min(FP_PITCH, this.fpPitch + dy));
  }

  private takeCapture(code: string): void {
    const cb = this.capture!;
    this.capture = null;
    cb(code);
  }

  private key(e: KeyboardEvent, code: string, isDown: boolean): void {
    if (this.capture && isDown) {
      e.preventDefault();
      this.takeCapture(code); // the capturer treats 'Escape' as cancel
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (isDown) this.pad.active = false;
    if (isDown && code === 'Escape') { this.onUi('menu'); return; }
    const actions = this.bindings.actionsFor(code);
    // Keep the browser from acting on game keys (Ctrl+R reload, Space scroll, Tab focus...).
    if (actions.length || (e.ctrlKey && this.enabled)) e.preventDefault();
    if (isDown && !e.repeat && code.startsWith('Digit') && this.enabled) this.pickSlot(Number(code.slice(5)));
    if (e.repeat) return;
    this.press(code, isDown);
  }

  /** A key or button goes down or up: its actions, less `skip`. */
  private press(code: string, isDown: boolean, skip?: Action): void {
    if (isDown) this.down.add(code); else this.down.delete(code);
    for (const a of this.bindings.actionsFor(code)) {
      if (a === skip) continue;
      const kind = KIND.get(a);
      if (a === 'scores') { this.onUi(isDown ? 'scoreOn' : 'scoreOff'); continue; }
      if (a === 'aim') { if (isDown && this.enabled) this.startAim(); else if (!isDown) this.stopAim(); continue; }
      if (!isDown) continue;
      if (kind === 'ui') { this.onUi(a as UiAction); continue; }
      if (!this.enabled || this.songSkip(a)) continue;
      if (kind === 'edge') this.edges |= EDGE_BTN[a] ?? 0;
      else if (a === 'fire' && code === 'Mouse0') this.mouseFireTap = true;
      else this.pressed.add(a);
    }
  }

  /** Touch play (game/touch.ts), when the device has a touchscreen: its sticks are merged into the
   *  pad's each frame, its fire / handbrake / sprint read here. */
  touch: TouchControls | null = null;
  /** Touch in a vehicle: the screen direction the left thumb points (length = push), or null. */
  driveStick: { x: number; y: number } | null = null;
  /** Touch driving pulled the handbrake for a turn this tick (game/pointDrive.ts). */
  driveHandbrake = false;

  /** Is the action held (or was it tapped since the last tick)? */
  held(a: Action): boolean {
    if (!this.enabled) return false;
    if (a === 'fire' && this.mouseFireTap) return true;
    if (this.pressed.has(a)) return true;
    const t = this.touch;
    if (t?.active && !this.navMode && ((a === 'fire' && t.fire) || (a === 'handbrake' && (t.handbrake || this.driveHandbrake)) || (a === 'sprint' && t.sprint))) return true;
    if (a === 'sprint' && this.padRun && !this.navMode) return true;
    if (this.bindings.keys(a).some((k) => this.down.has(k))) return true;
    if (this.navMode) return false;
    if (a === 'fire' && this.triggerFires && this.pad.rt > 0.35) return true;
    return PAD_IDS.has(a) && this.pad.held(a as PadAction);
  }

  /** While a menu pane is open the pad drives it instead of the game. */
  private navMode = false;
  /** Sprint on a stick click: clicked, you run until the left stick's let go (or clicked again). */
  private padRun = false;
  private padLook = new PadLook();

  /** Polls the controller once per frame: buttons become actions (or menu navigation). */
  /** `callMode`: a call is ringing. The phone takes the D-pad, A and B to pick Answer or Decline
   *  (passed on as nav commands) while the sticks and triggers keep driving. */
  pollPad(dt: number, navMode: boolean, callMode = false): void {
    const pad = this.pad;
    pad.poll();
    this.mergeTouch();
    this.navMode = navMode;
    pad.taken.clear();
    for (const b of pad.kept) pad.taken.add(b);
    if (callMode && !navMode && pad.connected) {
      for (const [b, c] of NAV) {
        if (b === PAD.lb || b === PAD.rb) continue;
        pad.taken.add(b);
        if (pad.rawPressed(b)) this.onNav(c);
      }
    }
    const ly = pad.ly;
    // Sticks and triggers don't reach the game while a menu or chat has the controller.
    if (navMode || !this.enabled) { pad.lx = pad.ly = pad.rx = pad.ry = pad.lt = pad.rt = 0; this.driveStick = null; }
    if (!pad.connected || pad.capture) return;
    if (pad.pressed('menu')) { this.onUi('menu'); return; }
    if (pad.pressed('inventory')) { this.onUi('inventory'); return; }
    if (navMode) {
      for (const [b, c] of NAV) if (pad.rawPressed(b)) this.onNav(c);
      // Holding the stick or D-pad scrolls through the list after a short delay.
      const dir = ly < -0.6 || pad.rawHeld(PAD.up) ? 'up' : ly > 0.6 || pad.rawHeld(PAD.down) ? 'down' : null;
      if (!dir) this.navRepeat = -1;
      else if (this.navRepeat < 0) {
        if (!pad.rawPressed(PAD.up) && !pad.rawPressed(PAD.down)) this.onNav(dir);
        this.navRepeat = 0.4;
      } else if ((this.navRepeat -= dt) <= 0) { this.onNav(dir); this.navRepeat = 0.12; }
      return;
    }
    // In a vehicle the previous-station button wins a button it shares with Scores (D-pad down).
    const carDown = this.inVehicle && pad.buttonFor('radioPrev') === pad.buttonFor('scores');
    if (this.inVehicle && pad.pressed('radioPrev')) this.onUi('radioPrev');
    if (!carDown && pad.pressed('scores')) this.onUi('scoreOn');
    if (pad.released('scores')) this.onUi('scoreOff');
    if (pad.pressed('action')) this.onUi('action');
    if (pad.pressed('map')) this.onUi('map');
    if (this.inVehicle && pad.pressed('radio')) this.onUi('radio');
    if (pad.pressed('phone')) this.onUi('phone');
    if (pad.pressed('view')) this.onUi('view');
    // First person (and the chase view): the right stick turns your head, every frame; in a
    // vehicle's seat too (game/carEye.ts).
    if (this.fp && this.enabled) {
      const [dx, dy] = this.padLook.step(dt, pad.rx, pad.ry, this.scoped);
      if (dx || dy) this.turnHead(dx, dy);
    }
    const click = pad.buttonFor('sprint');
    if (click !== 10 && click !== 11 || !this.enabled || this.inVehicle || Math.hypot(pad.lx, pad.ly) < 0.25) this.padRun = false;
    else if (pad.pressed('sprint')) this.padRun = !this.padRun;
    if (!this.enabled) return;
    for (const d of PAD_ACTIONS) {
      if (!pad.pressed(d.id) || this.songSkip(d.id as Action)) continue;
      const kind = KIND.get(d.id as Action);
      if (kind === 'edge') this.edges |= EDGE_BTN[d.id as Action] ?? 0;
      else if (kind === 'held') this.pressed.add(d.id as Action);
    }
  }

  /** Touch sticks become the pad's: the left moves (on foot) or steers with gas and brake (in a
   *  vehicle, pushed up or down); the right aims. A real controller in use wins. */
  private mergeTouch(): void {
    const t = this.touch;
    this.driveStick = null;
    if (!t?.active || this.pad.active) return;
    const pad = this.pad;
    pad.rx = t.rx; pad.ry = t.ry;
    if (this.triggerFires) { pad.lx = t.lx; pad.ly = t.ly; return; } // on foot
    // In a vehicle the thumb points where to go, as on foot (game/steering.ts drives toward it).
    this.driveStick = { x: t.lx, y: t.ly };
  }

  /** Takes up the weapon in slot `d` (1-5: its number key, or a click on the hotbar). */
  pickSlot(d: number): void {
    if (this.enabled) this.weaponWish = this.digitWish ? this.digitWish(d) : (d + 9) % 10;
  }

  /** A tap that counts for one tick, as if the action's key was pressed and let go. */
  tap(a: Action): void {
    if (this.enabled) this.pressed.add(a);
  }

  nextWeapon(): void {
    if (this.enabled) this.edges |= BTN.next;
  }

  axis(neg: Action, pos: Action): number {
    return (this.held(pos) ? 1 : 0) - (this.held(neg) ? 1 : 0);
  }

  /** Buttons for this tick (held + latched edges); clears the latches. */
  takeButtons(): number {
    let b = this.edges;
    this.edges = 0;
    if (this.held('fire') && !this.fireBlocked) b |= BTN.fire;
    if (this.held('handbrake')) b |= BTN.handbrake;
    if (this.held('climb')) b |= BTN.up;
    if (this.held('jump')) b |= BTN.jump;
    if (this.held('sprint') || this.held('gallop')) b |= BTN.sprint;
    if (this.held('descend')) b |= BTN.down;
    if (this.aimingNow && this.enabled) b |= BTN.aim;
    if (!this.fp || assistEveryView()) b |= BTN.assist;
    this.mouseFireTap = false;
    this.pressed.clear();
    return this.enabled ? b : b & ~BTN.fire;
  }

  /** Queues a get-in/get-out for the next sim tick (the action key decides when). */
  pressEnter(): void {
    if (this.enabled) this.edges |= BTN.enter;
  }

  takeWeaponWish(): number {
    const w = this.weaponWish;
    this.weaponWish = -1;
    return w;
  }

  release(): void {
    this.mouseFireTap = false;
    this.turning = false;
    this.raised = false;
    this.down.clear();
    this.pressed.clear();
    this.stopAim();
    this.touch?.release();
  }

  /** Aim held (right mouse, or the left trigger on foot): the crosshair shows and the camera closes
   *  in, in every view. In a vehicle the left trigger is the brake. */
  get scoped(): boolean { return this.enabled && (this.aiming || (this.triggerFires && this.pad.lt > PAD_AIM)); }

  /** Whether the mouse is in use for the game: it has moved and the controller isn't in hand. */
  get mouseActive(): boolean { return this.mouseSeen && !this.pad.active; }

  /** Where the crosshair goes on screen: the mouse (or, before the mouse has moved at all, a little
   *  way out the way you face). */
  crosshair(): { x: number; y: number } {
    if (this.mouseActive) return { x: this.mouseX, y: this.mouseY };
    return { x: this.anchorX + Math.cos(this.facingHint) * 140, y: this.anchorY + Math.sin(this.facingHint) * 140 };
  }

  /** Where you look sat down (render/seatView.ts), -1..1 across and down: the right stick turns your
   *  head while it's held (back to the front on letting go); otherwise the mouse, from the middle of
   *  the screen out to its edges. */
  look(): { x: number; y: number } {
    if (!this.enabled) return { x: 0, y: 0 };
    if (this.pad.active) return { x: this.pad.rx, y: this.pad.ry };
    if (!this.mouseSeen) return { x: 0, y: 0 };
    const c = (v: number) => Math.max(-1, Math.min(1, v));
    return { x: c((this.mouseX / window.innerWidth) * 2 - 1), y: c((this.mouseY / window.innerHeight) * 2 - 1) };
  }

  /** Facing chosen with the mouse while Aim is held (from your character toward it), or null. */
  mouseAim(): number | null {
    return this.aiming ? this.mouseDirection() : null;
  }

  /** The way from your character (or your vehicle) to the mouse on screen, aiming or not, while
   *  the mouse is in use; null when it isn't or the mouse is right on you. */
  mouseDirection(): number | null {
    if (!this.enabled || !this.mouseActive) return null;
    const dx = this.mouseX - this.anchorX, dy = this.mouseY - this.anchorY;
    return Math.hypot(dx, dy) < AIM_DEAD ? null : Math.atan2(dy, dx);
  }

  /** Set by steering: you're riding and the mouse is behind you, where you can't shoot (the trigger
   *  does nothing, and the crosshair says so). */
  fireBlocked = false;

  private startAim(): void {
    this.aiming = true;
  }

  private stopAim(): void {
    this.aiming = false;
  }
}
