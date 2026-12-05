// Headless checks of the gamepad guard (src/client/game/padGuard.ts): the first press on a pad as it
// turns up counts (browsers list a pad only once something on it is pressed), even beside a stray;
// a flight stick posing as a standard pad, its stick held over and its trigger fully in from the start
// and reporting all the time, counts while on trial and then never; a button held as a pad turns up
// and held on with nothing else changing is a stray till let go; a thumb holding a stick over wobbles
// and keeps counting; a throttle bumped once and left at full doesn't stay the pad read; unplugged
// and back, a pad's on trial again.
// `npx tsx scripts/pad-guard.ts`
export {};

type Btn = { pressed: boolean; value: number };
const btns = (n = 17): Btn[] => Array.from({ length: n }, () => ({ pressed: false, value: 0 }));
const pad = (index: number, id: string, axes = [0, 0, 0, 0], mapping = 'standard') =>
  ({ index, id, connected: true, mapping, axes: [...axes], buttons: btns(), timestamp: 0 });
let pads: ReturnType<typeof pad>[] = [];
let clock = 0;
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true });

const { readPad } = await import('../src/client/game/padGuard');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const still = (r: ReturnType<typeof readPad>) => !!r && r.axes.every((a) => a === 0) && r.lt === 0 && r.rt === 0 && !r.buttons.some(Boolean);
const press = (p: ReturnType<typeof pad>, b: number, on = true) => { p.buttons[b] = { pressed: on, value: on ? 1 : 0 }; };
/** Lets `ms` go by a frame (16 ms) at a time, `each` run before every frame; the last frame's read. */
const pass = (ms: number, each = () => {}) => { let r = readPad(); for (const end = clock + ms; clock < end;) { clock += 16; each(); r = readPad(); } return r; };

// The page loads; the player presses A, and the browser lists the real pad and a flight stick at once
// (the stick held right over, its trigger in): the press counts, on the real pad.
const stray = pad(0, 'Flight stick (Vendor: 044f)', [1, 0, 0, -0.6]);
press(stray, 7);
const real = pad(1, 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c)');
press(real, 0);
pads = [stray, real];
let r = readPad();
check(r?.id === real.id && r.buttons[0], `the first press, as the pad turns up beside a stray, counts (${r?.id})`);
press(real, 0, false);
r = pass(2000, () => { stray.timestamp++; });
check(r?.id === real.id && still(r), 'let go, the real pad stays the one read and the stray never comes through');

// A stray alone (its own trial): it counts at first, then, parked, it's a stray.
pads = [];
readPad();
const lone = pad(2, 'Throttle quadrant (STANDARD GAMEPAD)', [0, 0, 0, 1]);
press(lone, 6);
pads = [lone];
r = readPad();
check(!!r && r.axes[3] === 1 && r.buttons[6], 'a device over as it turns up counts at first (on trial)');
r = pass(1600, () => { lone.axes[3] = 1 - (clock % 32 ? 0.01 : 0); });
check(still(r), 'parked (a hair of noise) through the trial, its stick and trigger stop counting');
lone.axes[3] = 0.5;
r = readPad();
check(!!r && r.axes[3] === 0.5, '...till it really moves');

// A button held as a pad turns up and held on with nothing else changing: a stray till let go.
pads = [stray, real];
readPad();
const third = pad(3, 'Xbox Controller (STANDARD GAMEPAD)');
press(third, 0);
pads = [stray, real, third];
r = readPad();
check(r?.id === third.id && r.buttons[0], 'a button down as a pad turns up counts at once');
r = pass(1600);
check(r?.id === third.id && !r.buttons[0], 'held on through the trial with nothing else changing, it stops counting');
press(third, 0, false); readPad();
press(third, 0);
r = readPad();
check(r?.id === third.id && r.buttons[0], 'let go and pressed again, it counts');
press(third, 0, false);
pass(100);

// A thumb holding a stick over as the pad turns up wobbles: it keeps counting.
const fourth = pad(4, 'DualSense (STANDARD GAMEPAD)', [0.9, 0, 0, 0]);
pads = [stray, real, third, fourth];
r = pass(1600, () => { fourth.axes[0] = 0.9 + 0.05 * Math.sin(clock / 90); });
check(r?.id === fourth.id && Math.abs(r.axes[0]) > 0.8, `a thumb holding the stick over keeps it counting (${r?.axes[0].toFixed(2)})`);
fourth.axes[0] = 0;

// A throttle bumped once and left at full: touched once, not every frame.
real.axes[0] = 0.8;
r = readPad();
check(r?.id === real.id && r.axes[0] === 0.8, 'the real pad\'s stick moved: it\'s read');
real.axes[0] = 0;
const throttle = pad(5, 'Throttle (STANDARD GAMEPAD)');
pads = [stray, real, third, fourth, throttle];
pass(1600);
throttle.buttons[7] = { pressed: true, value: 1 };
r = readPad();
check(r?.id === throttle.id, 'a throttle pushed to full is touched: it\'s read');
press(real, 1);
r = readPad();
check(r?.id === real.id && r.buttons[1], 'the real pad pressed: it\'s read');
press(real, 1, false);
r = pass(500);
check(r?.id === real.id && still(r), 'let go, it stays read: the throttle left at full is no new touch');

// Unplugged and back with its stick held over: on trial again.
pads = [stray, real]; readPad();
const back = pad(3, 'Xbox Controller (STANDARD GAMEPAD)', [-1, 0, 0, 0]);
pads = [stray, real, back];
r = readPad();
check(r?.id === back.id && r.axes[0] === -1, 'unplugged and back with its stick held over, it counts at first');
r = pass(1600);
check(r?.id === back.id && still(r), '...and held parked through the trial, it stops');

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
