// A bottle smashing (a molotov bursting: protocol BOOM.fire), made in code rather than recorded:
// a hard crack of bright noise, then a scatter of shards ringing out high and dying fast. Built
// once per audio context; audio/sound.ts keeps it as the `glass` buffer.

/** How long the smash rings (s), and over how much of it the shards keep falling. */
const LENGTH = 0.6, SCATTER = 0.35;
/** How many shards ring, and how high (Hz). */
const SHARDS = 26, LOW = 2500, HIGH = 7000;

export function glassBuffer(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, len = Math.floor(rate * LENGTH);
  const buf = ctx.createBuffer(1, len, rate), out = buf.getChannelData(0);
  // The crack: white noise with its lows taken out (each sample less the one before), gone in
  // a few tens of milliseconds.
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const n = Math.random() * 2 - 1;
    out[i] += (n - prev) * Math.exp(-i / rate / 0.035);
    prev = n;
  }
  // The shards: short ringing tones, each with an inharmonic overtone (glass, not a bell), most of
  // them early, the later ones quieter.
  for (let k = 0; k < SHARDS; k++) {
    const at = Math.floor(rate * SCATTER * Math.random() ** 1.6);
    const f = LOW + Math.random() * (HIGH - LOW), over = f * 2.76 < rate * 0.45 ? f * 2.76 : 0;
    const decay = 0.02 + Math.random() * 0.06, amp = (0.12 + Math.random() * 0.22) * (1 - at / (rate * SCATTER));
    for (let i = at; i < len; i++) {
      const t = (i - at) / rate, e = Math.exp(-t / decay);
      if (e < 0.002) break;
      out[i] += amp * e * (Math.sin(2 * Math.PI * f * t) + (over ? 0.4 * Math.sin(2 * Math.PI * over * t) : 0));
    }
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < len; i++) out[i] *= 0.9 / peak;
  return buf;
}
