// Headless checks of the gamepad guard (src/client/game/padGuard.ts): beside the real pad, a flight
// stick posing as a standard pad, its stick held over and its trigger fully in from the start and
// reporting all the time, is never read; the real pad is, from its first touch; a button held when a
// pad turns up counts once it's let go; unplugged and back, a pad's guarded again.
// `npx tsx scripts/pad-guard.ts`
export {};

type Btn = { pressed: boolean; value: number };
const btns = (n = 17): Btn[] => Array.from({ length: n }, () => ({ pressed: false, value: 0 }));
const pad = (index: number, id: string, axes = [0, 0, 0, 0], mapping = 'standard') =>
  ({ index, id, connected: true, mapping, axes: [...axes], buttons: btns(), timestamp: 0 });
let pads: ReturnType<typeof pad>[] = [];
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });

const { readPad } = await import('../src/client/game/padGuard');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const still = (r: ReturnType<typeof readPad>) => !!r && r.axes.every((a) => a === 0) && r.lt === 0 && r.rt === 0 && !r.buttons.some(Boolean);

// The flight stick turns up first, held right over with its trigger in; the real pad after, at rest.
const stray = pad(0, 'Flight stick (Vendor: 044f)', [1, 0, 0, -0.6]);
stray.buttons[7] = { pressed: true, value: 1 };
pads = [stray];
check(still(readPad()), 'a stray device held over from the start reads as untouched');
const real = pad(1, 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c)');
pads = [stray, real];
for (let i = 0; i < 5; i++) { stray.timestamp = real.timestamp + 10 + i; check(still(readPad()), `with the real pad at rest too, nothing moves or fires (${i + 1})`); }
const other = pad(2, 'Throttle', [0, 0, 0, 0], 'xinput-whatever');
other.axes = [1, 1, 1, 1];
pads = [stray, real, other];
check(still(readPad()), 'a device without the standard mapping is never read');

// The real pad's touched: it's the one read, however often the stray reports.
real.axes[0] = 0.8;
let r = readPad();
check(r?.id === real.id && r.axes[0] === 0.8, `the real pad's stick moved: it's read (${r?.id})`);
real.axes[0] = 0;
stray.timestamp += 100;
r = readPad();
check(r?.id === real.id && still(r), 'it stays the pad read after the stick comes back, though the stray reported since');
real.buttons[7] = { pressed: true, value: 0.9 };
r = readPad();
check(r?.id === real.id && r.rt === 0.9 && r.buttons[7], 'its trigger, pulled, fires');
real.buttons[7] = { pressed: false, value: 0 };

// A button held when a pad turns up counts once it's let go and pressed again.
const third = pad(3, 'Xbox Controller (STANDARD GAMEPAD)');
third.buttons[0] = { pressed: true, value: 1 };
pads = [stray, real, third];
r = readPad();
check(r?.id !== third.id || !r.buttons[0], 'a button held as a pad turns up is not a press');
third.buttons[0] = { pressed: false, value: 0 }; readPad();
third.buttons[0] = { pressed: true, value: 1 };
r = readPad();
check(r?.id === third.id && r.buttons[0], 'let go and pressed again, it is (and that pad is read)');

// Unplugged and back with its stick held over: guarded again.
third.buttons[0] = { pressed: false, value: 0 };
pads = [stray, real]; readPad();
const back = pad(3, 'Xbox Controller (STANDARD GAMEPAD)', [-1, 0, 0, 0]);
pads = [stray, real, back];
r = readPad();
check(!r || r.axes[0] === 0, 'unplugged and back with its stick held over, the stick does not count yet');

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
