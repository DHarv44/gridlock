// The front end's sounds: real switch clicks (ASSETS.md), quiet, at the game volume (Settings).
// Moving between rows, choosing, going back. Silent with ?mute, and until the browser lets the
// page play sound (the first click or key).
import { VOLUME } from '../audio/sound';
import back from '../sfx/ui_back.ogg?url';
import choose from '../sfx/ui_choose.ogg?url';
import move from '../sfx/ui_move.ogg?url';

export type UiSound = 'move' | 'choose' | 'back';
const URLS: Record<UiSound, string> = { move, choose, back };
/** Each against the game volume: the move tick quietest, as it's heard most. */
const GAIN: Record<UiSound, number> = { move: 0.22, choose: 0.38, back: 0.3 };
const muted = new URLSearchParams(location.search).has('mute');
const loaded = new Map<UiSound, HTMLAudioElement>();

export function uiSound(s: UiSound): void {
  if (muted) return;
  let level = VOLUME.game.def;
  try { level = Number(localStorage.getItem(VOLUME.game.key)) || level; } catch { /* default */ }
  const base = loaded.get(s) ?? new Audio(URLS[s]);
  loaded.set(s, base);
  const a = base.cloneNode() as HTMLAudioElement;
  a.volume = Math.min(1, GAIN[s] * level / 100);
  void a.play().catch(() => { /* not allowed yet */ });
}
