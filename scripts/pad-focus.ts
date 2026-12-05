// Headless check that a controller is only read while the game's window has the focus
// (game/gamepad.ts): the browser goes on reporting a pad that's driving another app, and the game
// mustn't fire, walk or talk on it. A fake pad and a fake focus, no browser.
// `npx tsx scripts/pad-focus.ts`
let hasFocus = true;
const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
const axes = [0, 0, 0, 0];
const pad = { id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', connected: true, mapping: 'standard', timestamp: 1, buttons, axes };
// (Node has a navigator of its own, read-only: the fake goes on over it.)
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
Object.defineProperty(globalThis, 'document', { value: { hasFocus: () => hasFocus }, configurable: true });
const { Pad, PAD } = await import('../src/client/game/gamepad');
export {};

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const press = (i: number, on: boolean) => { buttons[i].pressed = on; buttons[i].value = on ? 1 : 0; pad.timestamp++; };

const p = new Pad();
p.poll();
check(p.connected && !p.active, 'a pad sitting there is connected, not in use');

// In another app: its trigger held, a stick pushed, A pressed. None of it reaches the game.
hasFocus = false;
press(7, true); axes[0] = 0.9; press(PAD.a, true);
p.poll();
check(p.connected && !p.active && p.rt === 0 && p.lx === 0 && !p.rawHeld(PAD.a) && !p.pressed('fire'),
  `unfocused, the pad reads as untouched (rt ${p.rt}, lx ${p.lx}, active ${p.active})`);
p.poll();
check(!p.rawPressed(PAD.a) && !p.held('fire'), 'still nothing on the next frame');

// Back in the game's window: the pad works straight away.
press(7, false); axes[0] = 0; press(PAD.a, false);
hasFocus = true;
p.poll();
press(PAD.a, true); axes[0] = -0.8;
p.poll();
check(p.rawPressed(PAD.a) && p.lx < -0.5 && p.active, `focused again, a press and the stick read at once (lx ${p.lx.toFixed(2)})`);

// Held when the window loses the focus: let go then and there (once), nothing stuck.
p.release();
check(p.rawReleased(PAD.a) && !p.rawHeld(PAD.a) && p.lx === 0, 'losing the focus lets go of what was held');
hasFocus = false;
p.poll();
check(!p.rawHeld(PAD.a) && !p.rawReleased(PAD.a), '...and it stays let go while away');

console.log(failures ? `${failures} check(s) failed` : 'all pad focus checks passed');
process.exit(failures ? 1 : 0);
