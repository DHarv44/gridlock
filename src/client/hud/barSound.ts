// The bars' sounds (ASSETS.md): the cue on the cue ball, balls knocking, the break, a ball dropping
// into a pocket, a dart going into the board. Real recordings, played at the table (you're at it, so
// no distance), as loud as the knock was hard, at the game volume (Settings); silent with ?mute, and
// until the browser lets the page play sound (the first click or key, long done by the time you sit).
import { VOLUME } from '../audio/sound';
import breakUrl from '../sfx/pool_break.ogg?url';
import clackUrl from '../sfx/pool_clack.ogg?url';
import cueUrl from '../sfx/pool_cue.ogg?url';
import pocketUrl from '../sfx/pool_pocket.ogg?url';
import dartUrl from '../sfx/dart_hit.ogg?url';

export type BarSound = 'cue' | 'clack' | 'break' | 'pocket' | 'dart';
const VOICES: Record<BarSound, { url: string; gain: number; vary: number }> = {
  cue: { url: cueUrl, gain: 0.5, vary: 0.04 },
  clack: { url: clackUrl, gain: 0.45, vary: 0.08 },
  break: { url: breakUrl, gain: 0.6, vary: 0.03 },
  pocket: { url: pocketUrl, gain: 0.45, vary: 0.06 },
  dart: { url: dartUrl, gain: 0.5, vary: 0.06 },
};
const muted = new URLSearchParams(location.search).has('mute');
let ctx: AudioContext | null = null;
const buffers = new Map<BarSound, AudioBuffer>();

function ready(): AudioContext | null {
  if (muted) return null;
  if (ctx) return ctx;
  try {
    const c = new AudioContext();
    ctx = c;
    for (const [k, v] of Object.entries(VOICES) as [BarSound, typeof VOICES[BarSound]][]) {
      fetch(v.url).then((r) => r.arrayBuffer()).then((a) => c.decodeAudioData(a)).then((b) => buffers.set(k, b)).catch(() => { /* stays silent */ });
    }
  } catch { ctx = null; }
  return ctx;
}

function level(): number {
  let p = VOLUME.game.def;
  try { p = Number(localStorage.getItem(VOLUME.game.key)) || p; } catch { /* the default */ }
  return Math.max(0, Math.min(1, p / 100)) * 0.6;
}

/** Plays one, `loud` 0..1 (how hard: a gentle kiss is quiet). */
export function barSound(s: BarSound, loud = 1): void {
  const c = ready(), buf = buffers.get(s);
  if (!c || !buf || loud <= 0.02) return;
  if (c.state === 'suspended') void c.resume();
  const v = VOICES[s], src = c.createBufferSource(), gain = c.createGain();
  src.buffer = buf;
  src.playbackRate.value = 1 + (Math.random() * 2 - 1) * v.vary;
  gain.gain.value = v.gain * Math.min(1, loud) * level();
  src.connect(gain).connect(c.destination);
  src.onended = () => { src.disconnect(); gain.disconnect(); };
  src.start();
}

/** Warm up (decode the recordings) as the table screen opens, so the first knock isn't lost. */
export function barSoundsReady(): void { ready(); }
