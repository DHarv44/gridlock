// Graphics quality: the player's choice of High, Medium or Low (High when nothing's saved). It stays
// where they put it.
import type { Quality, Stage } from '../render/scene';

/** The saved choice; front/screens/settings.ts sets it too. */
export const QUALITY_KEY = 'gridlock.quality';
export const QUALITY_CHANGED = 'gridlock-quality-changed';

export const savedQuality = (): Quality | null => {
  try {
    const v = localStorage.getItem(QUALITY_KEY);
    return v === 'high' || v === 'medium' || v === 'low' ? v : null;
  } catch { return null; }
};

export function saveQuality(q: Quality): void {
  try { localStorage.setItem(QUALITY_KEY, q); } catch { /* storage unavailable */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(QUALITY_CHANGED));
}

export class QualityGovernor {
  private chosen: Quality | null = savedQuality();

  constructor(private stage: Stage) {
    // Only a saved choice is applied here: the stage starts high, so nothing recompiles on load.
    if (this.chosen) stage.setQuality(this.chosen);
  }

  get current(): Quality {
    return this.stage.quality;
  }

  /** The quality in use: the player's choice, High when nothing's saved. */
  get choice(): Quality { return this.chosen ?? 'high'; }

  choose(q: Quality): void {
    this.chosen = q;
    saveQuality(q);
    this.stage.setQuality(q);
  }
}
