// Steer assist (GTA2's): on the gas with the wheel let go, a car on a road within 25° of the road's
// line is eased straight along it (shared/sim/physics.ts). It's made for driving top-down on the
// keys; out of your own eyes or in the chase view it fights the stick, so there it's off unless the
// player turns it on for every view (Settings). Sent with each tick's input as BTN.assist.

export const STEER_ASSIST_KEY = 'gridlock.steerAssist';

/** On in every view (the setting), not only top-down (the default). */
export function assistEveryView(): boolean {
  try { return localStorage.getItem(STEER_ASSIST_KEY) === 'all'; } catch { return false; }
}

export function setAssistEveryView(on: boolean): void {
  try { if (on) localStorage.setItem(STEER_ASSIST_KEY, 'all'); else localStorage.removeItem(STEER_ASSIST_KEY); } catch { /* private window */ }
}

/** What the setting does, for the menus. */
export const STEER_ASSIST_ABOUT = 'Let go of the steering on the gas and your car eases straight along the road. Top-down it always does; on, it does in first person and the chase view too.';
