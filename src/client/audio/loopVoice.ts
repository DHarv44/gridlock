// One looping recording that follows something (the nearest siren, the hardest skid, a burst
// hydrant): started when it's wanted, faded to the gain asked for each frame, stopped once silent.

export class LoopVoice {
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;

  /** `want`: the gain now (0 fades it out); `rate`: playback rate; `attack`/`release`: how fast
   *  (time constants, s) it comes up and dies away. */
  set(ctx: AudioContext, master: AudioNode, buf: AudioBuffer, want: number, rate = 1, attack = 0.15, release = attack): void {
    if (want > 0 && !this.src) {
      this.src = ctx.createBufferSource();
      this.src.buffer = buf;
      this.src.loop = true;
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.src.connect(this.gain).connect(master);
      this.src.start(ctx.currentTime, Math.random() * buf.duration);
    }
    if (!this.src || !this.gain) return;
    this.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.08);
    this.gain.gain.setTargetAtTime(want, ctx.currentTime, want > 0 ? attack : release);
    if (want === 0 && this.gain.gain.value < 0.003) {
      this.src.stop();
      this.src.disconnect(); this.gain.disconnect();
      this.src = null; this.gain = null;
    }
  }
}
