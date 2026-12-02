// The weather you hear (render/weather.ts draws it): rain on the street, light or a storm's
// downpour, quieter indoors and drumming on the roof in a car; and after a lightning flash its
// thunder, a close crack soon after or a distant roll a few seconds on. Recordings: ASSETS.md.
import type { Sky } from '../../shared/world/weather';
import type { Sound } from './sound';

/** The rain beds' loudness (as the ambience beds, kept under the game). */
const RAIN = 0.2, DOWNPOUR = 0.26;
/** Rain heard indoors, and from inside a vehicle. */
const INDOORS = 0.3, IN_CAR = 0.6;
/** How often a strike is close (a crack, nearly at once) rather than far off (a roll, later). */
const CLOSE = 0.4;

export class WeatherSound {
  private seen = 0;
  private thunder: { at: number; voice: string } | null = null;
  private clock = 0;

  /** Every frame: `beds` (audio/ambience.ts) with the rain added; thunder `strikes` (a count) since
   *  last time get theirs a moment later. */
  update(dt: number, sky: Sky, strikes: number, where: 'out' | 'in' | 'car', beds: Map<string, number>, sound: Sound): Map<string, number> {
    this.clock += dt;
    if (strikes !== this.seen) {
      this.seen = strikes;
      const close = Math.random() < CLOSE;
      this.thunder = { at: this.clock + (close ? 0.2 + Math.random() * 0.8 : 1.5 + Math.random() * 3), voice: close ? 'thunder_close' : 'thunder_far' };
    }
    if (this.thunder && this.clock >= this.thunder.at) { sound.play(this.thunder.voice); this.thunder = null; }
    const k = where === 'in' ? INDOORS : where === 'car' ? IN_CAR : 1;
    const out = new Map(beds);
    out.set('rain_light', RAIN * sky.rain * (1 - sky.storm) * k);
    out.set('rain_heavy', DOWNPOUR * sky.rain * sky.storm * k);
    return out;
  }
}
