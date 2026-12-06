// A voice's sample line, played when it's picked in the builder (one at a time).
import { youLineId } from '../../../shared/packs';
import { savedVolume } from '../../audio/sound';
import { clipOf } from '../../audio/voiceClips';

let playing: HTMLAudioElement | null = null;

export function playSample(voice: string): void {
  const url = clipOf(youLineId(voice, 'sample'));
  if (!url) return;
  playing?.pause();
  playing = new Audio(url);
  // At the master volume (Settings); ?mute (testing): silent.
  playing.volume = new URLSearchParams(location.search).has('mute') ? 0 : 0.8 * savedVolume('master') / 100;
  void playing.play().catch(() => { /* blocked or missing: stays quiet */ });
}
