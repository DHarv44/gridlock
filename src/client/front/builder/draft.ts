// The character being built: name, look and voice, with undo / redo, and rolls for any part of it.
import { CHARACTER_LOOKS, type CharLook, DEFAULT_LOOK, genderOf as voiceGender, type LookKey, PLAYER_VOICES } from '../../../shared/packs';
import { generateName } from '../../../shared/packs/characters';

export interface Draft { name: string; look: CharLook; voice: string }

const rnd = (n: number) => Math.floor(Math.random() * n);
/** Often nothing, sometimes one of the rest (hats, glasses, jewellery). */
const maybe = (key: LookKey, odds: number) => (Math.random() < odds ? 1 + rnd(CHARACTER_LOOKS[key].length - 1) : 0);

/** A new roll of `keys` (all of them by default) for someone with `voice`'s voice. */
export function rollLook(look: CharLook, voice: string, keys: readonly LookKey[] = Object.keys(DEFAULT_LOOK) as LookKey[]): CharLook {
  const L = CHARACTER_LOOKS, man = voiceGender(voice) === 'male';
  const roll: Partial<Record<LookKey, () => number>> = {
    height: () => [0, 1, 1, 1, 2][rnd(5)],
    beard: () => (man ? maybe('beard', 0.5) : 0),
    hat: () => maybe('hat', 0.3),
    eyewear: () => maybe('eyewear', 0.25),
    chain: () => maybe('chain', 0.2),
    watch: () => maybe('watch', 0.35),
  };
  const out = { ...look };
  for (const k of keys) out[k] = roll[k]?.() ?? rnd(L[k].length);
  return out;
}

export const rollName = (voice: string) => generateName(Math.random, voiceGender(voice));

export function newDraft(): Draft {
  const voice = PLAYER_VOICES[rnd(PLAYER_VOICES.length)]?.id ?? '';
  return { name: rollName(voice), look: rollLook({ ...DEFAULT_LOOK }, voice), voice };
}

/** Undo and redo over whole drafts. */
export class History {
  private undos: Draft[] = [];
  private redos: Draft[] = [];

  constructor(public draft: Draft) {}

  /** Changes the draft, remembering how it was. */
  set(next: Draft): void {
    this.undos.push(structuredClone(this.draft));
    if (this.undos.length > 100) this.undos.shift();
    this.redos = [];
    this.draft = next;
  }

  undo(): boolean { return this.swap(this.undos, this.redos); }
  redo(): boolean { return this.swap(this.redos, this.undos); }

  private swap(from: Draft[], to: Draft[]): boolean {
    const prev = from.pop();
    if (!prev) return false;
    to.push(structuredClone(this.draft));
    this.draft = prev;
    return true;
  }
}
