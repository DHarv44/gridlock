// A vendor's music (an ice cream van's: VehicleSpec.songs): a music box playing its song on a loop
// out of the van, heard from the nearest one with its music on and fading with distance. The songs
// are written as notes (packs VendorSong) and played here on a synthesized music box: plucked
// tines that ring on, with a bass under the tune when the song has one (else the tune doubled an
// octave down, softly) and a little wobble like a tired loudspeaker.
import type { VendorSong } from '../../shared/packs/types';
import type { Sound } from './sound';

/** How loud the music is beside the van (before the game volume). */
const GAIN = 0.32;
/** Partials of a tine (frequency ratio, level): a bright fundamental and a few metallic overtones. */
const TINE: [number, number][] = [[1, 1], [2, 0.28], [3, 0.09], [4.2, 0.06]];
/** How long a frame may spend making a song's samples (ms). */
const MAKE_MS = 3;
/** The longest a tine rings (s). */
const RING_MAX = 2.5;
/** Loudspeaker wobble: rate (Hz) and depth (fraction of pitch). */
const WOBBLE_HZ = 5.5, WOBBLE = 0.004;

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "E5:2 r:1" → [frequency (0 = rest), units][]. */
export function parseNotes(s: string): [number, number][] {
  return s.trim().split(/\s+/).map((tok) => {
    const [n, len] = tok.split(':');
    const units = Number(len);
    const m = /^([A-G])(#|b)?(\d)$/.exec(n);
    if (!m) return [0, units];
    const midi = 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return [440 * 2 ** ((midi - 69) / 12), units];
  });
}

/** The sample rate songs are made at (a music box needs no more; the browser resamples). */
export const SONG_RATE = 22050;

/** A song rendered as one seamless loop of samples (notes still ringing at the end carry over to
 *  the start), peaking at 0.8: a step per note, so the game can spread the work over frames
 *  (renderSong does it all at once). The last step's value is the samples. */
export function* songSteps(song: VendorSong, rate = SONG_RATE): Generator<void, Float32Array<ArrayBuffer>> {
  const unitS = 60 / song.bpm * (4 / song.unit);
  const melody = parseNotes(song.melody);
  const units = melody.reduce((a, [, u]) => a + u, 0);
  const n = Math.round(units * unitS * rate);
  const out = new Float32Array(n);
  // The loudspeaker's wobble, as a pitch factor per sample of the loop.
  const wob = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    wob[i] = 1 + WOBBLE * Math.sin(2 * Math.PI * WOBBLE_HZ * i / rate);
    if (i % 65536 === 65535) yield;
  }
  const voices: [[number, number][], number, number][] = [[melody, 1, 0.9],
    song.bass ? [parseNotes(song.bass), 0.55, 1.3] : [melody.map(([f, u]) => [f / 2, u]), 0.3, 1.1]];
  for (const [notes, level, ring] of voices) {
    let t = 0;
    for (const [f, u] of notes) {
      if (f > 0) { pluck(out, wob, rate, Math.round(t * rate), f, level, ring * (440 / f) ** 0.3); yield; }
      t += u * unitS;
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.abs(out[i]);
    if (v > peak) peak = v;
    if (i % 262144 === 262143) yield;
  }
  const k = peak > 0 ? 0.8 / peak : 1;
  for (let i = 0; i < n; i++) {
    out[i] *= k;
    if (i % 262144 === 262143) yield;
  }
  return out;
}

export function renderSong(song: VendorSong, rate = SONG_RATE): Float32Array<ArrayBuffer> {
  const it = songSteps(song, rate);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

/** One plucked tine into the loop at sample `at`, ringing for about `ring` s (wrapping round). */
function pluck(out: Float32Array, wob: Float32Array, rate: number, at: number, f: number, level: number, ring: number): void {
  const n = out.length;
  const attack = Math.max(1, Math.round(0.003 * rate));
  for (const [k, a] of TINE) {
    const fk = f * k;
    if (fk > rate / 2.2) continue;
    // Overtones die away faster than the fundamental; it's done once down 40 dB, or after RING_MAX
    // (faded out over its last stretch, not cut off).
    const tau = ring * rate / k ** 0.7;
    const len = Math.min(n, Math.round(tau * 4.6), RING_MAX * rate);
    const fade = Math.max(1, len * 0.2);
    const fall = Math.exp(-1 / tau), step = 2 * Math.PI * fk / rate;
    let phase = 0, env = level * a;
    for (let i = 0; i < len; i++) {
      const j = (at + i) % n;
      phase += step * wob[j];
      out[j] += (i < attack ? i / attack : 1) * Math.min(1, (len - i) / fade) * env * Math.sin(phase);
      env *= fall;
    }
  }
}

/** Plays the music of the nearest van with its music on, following it. */
export class VendorMusic {
  private buffers = new Map<VendorSong, AudioBuffer>();
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private song: VendorSong | null = null;
  /** The song being made, a note at a time (make). */
  private making: { song: VendorSong; steps: Generator<void, Float32Array<ArrayBuffer>> } | null = null;

  constructor(private sound: Sound) {}

  /** Every frame: the nearest van playing (its position and song), or null. */
  update(at: { x: number; y: number; song: VendorSong } | null): void {
    const out = this.sound.out;
    if (!out) return;
    const { ctx, master } = out;
    if (at && at.song !== this.song) this.stop();
    const want = at ? GAIN * this.sound.falloff(at.x, at.y) : 0;
    if (at && want > 0.002 && !this.src) {
      const buf = this.buffers.get(at.song) ?? this.make(ctx, at.song);
      if (!buf) return; // still being made
      this.src = ctx.createBufferSource();
      this.src.buffer = buf;
      this.src.loop = true;
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.src.connect(this.gain).connect(master);
      // Joining a van that's been playing a while: somewhere in its song, not always the top.
      this.src.start(ctx.currentTime, (performance.now() / 1000) % buf.duration);
      this.song = at.song;
    }
    if (!this.src || !this.gain) return;
    this.gain.gain.setTargetAtTime(want, ctx.currentTime, 0.2);
    if (want === 0 && this.gain.gain.value < 0.003) this.stop();
  }

  /** Makes a song's samples a few milliseconds a frame (a whole song at once would stall the game);
   *  the buffer once it's done, null until then. */
  private make(ctx: AudioContext, song: VendorSong): AudioBuffer | null {
    if (this.making?.song !== song) this.making = { song, steps: songSteps(song) };
    const until = performance.now() + MAKE_MS;
    while (performance.now() < until) {
      const r = this.making.steps.next();
      if (!r.done) continue;
      const buf = ctx.createBuffer(1, r.value.length, SONG_RATE);
      buf.copyToChannel(r.value, 0);
      this.buffers.set(song, buf);
      this.making = null;
      return buf;
    }
    return null;
  }

  private stop(): void {
    if (!this.src || !this.gain) return;
    this.src.stop();
    this.src.disconnect(); this.gain.disconnect();
    this.src = null; this.gain = null; this.song = null;
  }
}
