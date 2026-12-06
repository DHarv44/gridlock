// The children's home's choir singing at a door (server kids/choir.ts; the snapshot's `ch`): their
// song, the radio's own recording of it, played from where it's got to on the radio clock (so
// everyone near hears the same moment), from the grown-up walking with them: full within a few
// meters, fading out with distance, gone past HEAR. A song that ends early (trouble: they're off
// home) fades out at once.
import type { ChoirSong } from '../../shared/protocol';
import { RadioClock } from './radioClock';
import { srcOf } from './radioItems';

/** How loud they are close up (before the music volume); full within NEAR m, silent from HEAR m. */
const LEVEL = 0.8, NEAR = 6, HEAR = 85;
/** How quickly it fades in and out (s). */
const FADE_S = 0.8;

export class ChoirSongs {
  private el = new Audio();
  private clock = new RadioClock();
  private synced = false;
  private playing: ChoirSong | null = null;
  private vol = 0;
  private gen = 0;
  private retryT = 0;

  constructor(private muted: boolean) {
    this.el.preload = 'auto';
    this.el.volume = 0;
  }

  /** Every frame: the song heard now (null: none), where it's sung from and where you hear from
   *  (null: not yet), and the music volume (0..1). */
  update(dt: number, song: ChoirSong | null, from: { x: number; y: number } | null, at: { x: number; y: number } | null, level: number): void {
    if (this.muted) return;
    const same = !!song && !!this.playing && song.file === this.playing.file && song.start === this.playing.start;
    if (song && !same && (this.retryT -= dt) <= 0) { this.retryT = 1; this.join(song); }
    const d = from && at ? Math.hypot(from.x - at.x, from.y - at.y) : Infinity;
    const near = d <= NEAR ? 1 : d >= HEAR ? 0 : (1 - (d - NEAR) / (HEAR - NEAR)) ** 2;
    const want = song && same ? LEVEL * level * near : 0;
    this.vol += Math.sign(want - this.vol) * Math.min(Math.abs(want - this.vol), dt / FADE_S);
    this.el.volume = Math.max(0, Math.min(1, this.vol));
    if (!song && this.vol <= 0 && this.playing) this.stop();
  }

  /** Joins their song where it's got to. */
  private join(song: ChoirSong): void {
    if (!this.synced) { this.synced = true; void this.clock.sync(); }
    const gen = ++this.gen;
    this.playing = song;
    this.el.src = srcOf({ station: song.st, file: song.file, ad: false, start: song.start / 1000, endsAt: song.start / 1000 + song.dur });
    this.el.addEventListener('loadedmetadata', () => {
      if (gen !== this.gen) return;
      this.el.currentTime = Math.max(0, Math.min(this.el.duration - 0.25, this.clock.now() - song.start / 1000));
      this.el.play().catch(() => { if (gen === this.gen) this.playing = null; }); // sound held back till the page is used: retry
    }, { once: true });
  }

  /** Silence at once (and leaving the game). */
  stop(): void {
    this.gen++;
    this.playing = null;
    this.vol = 0;
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
  }
}
