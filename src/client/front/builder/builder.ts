// The character builder (docs/FRONTEND.md): the character full size on a lit stage over the
// blurred city, and beside them the menu: name, the four categories (parts.ts), voice, randomize,
// a new character's hardcore rules, and create (or save, editing a look). Ctrl+Z / Ctrl+Y undo and redo. Leaving with changes asks.
import { CHARACTER_LOOKS, type CharacterSave, cleanLook, cleanVoice, COLOUR_KEYS, type LookKey, PLAYER_VOICES } from '../../../shared/packs';
import { HARD_RULES, type HardRules } from '../../../shared/hardcore';
import { createCharacter, editCharacter } from '../../lobby/serverCharacters';
import { card, type Front } from '../context';
import type { Row, Screen } from '../menu';
import { type Draft, History, newDraft, rollLook, rollName } from './draft';
import { type Builder, CATEGORIES, categoryScreen } from './parts';
import { Stage } from './stage';
import { playSample } from './voice';

/** Choices that mean "nothing there" (left out of a category's summary). */
const nothing = (key: LookKey, i: number) => i === 0 && ['beard', 'hat', 'eyewear', 'chain', 'watch'].includes(key);

export function builderScreen(f: Front, edit?: CharacterSave): Screen {
  const h = new History(edit ? { name: edit.name, look: cleanLook(edit.look), voice: cleanVoice(edit.voice) } : newDraft());
  let rolledName = !edit, dirty = false;
  // Hardcore rules: picked once, here, for a new character; they keep them (shared/hardcore.ts).
  let rules: HardRules = {};
  let stage: Stage | null = null;
  const front = document.getElementById('front')!;

  const redraw = () => { stage?.show(h.draft.look); f.menu.refresh(); };
  const change = (next: Draft) => { h.set(next); dirty = true; redraw(); };
  const b: Builder = {
    get: (k) => h.draft.look[k],
    set: (k, i) => { if (h.draft.look[k] !== i) change({ ...h.draft, look: { ...h.draft.look, [k]: i } }); },
    roll: (keys) => change({ ...h.draft, look: rollLook(h.draft.look, h.draft.voice, keys) }),
    focus: (v) => stage?.focus(v),
  };
  const onKey = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.target instanceof HTMLInputElement) return;
    const k = e.key.toLowerCase(), redo = k === 'y' || (k === 'z' && e.shiftKey);
    if (k !== 'z' && k !== 'y') return;
    e.preventDefault();
    if (redo ? h.redo() : h.undo()) { dirty = true; redraw(); }
  };
  const summary = (keys: LookKey[]) => keys.filter((k) => !COLOUR_KEYS.has(k) && !nothing(k, h.draft.look[k]))
    .map((k) => CHARACTER_LOOKS[k][h.draft.look[k]]).join(' · ') || 'None';

  // Made or changed on the server (lobby/serverCharacters.ts); one press at a time.
  let saving = false;
  const finish = async () => {
    if (saving) return;
    saving = true;
    try {
      const d = h.draft;
      if (edit) {
        const error = await editCharacter(edit.id, d.look, d.voice, d.name);
        if (error) { f.error(error); return; }
        dirty = false; f.select(edit.id); f.menu.pop(); return;
      }
      const c = await createCharacter(d.name, d.look, d.voice, rules);
      if (typeof c === 'string') { f.error(c); return; }
      dirty = false;
      f.select(c.id);
      f.menu.pop();
    } finally { saving = false; }
  };

  const confirm: Screen = {
    title: edit ? 'Discard changes?' : 'Discard this character?',
    rows: () => [
      { label: 'Keep editing', act: () => f.menu.pop() },
      { label: 'Discard', sub: edit ? `${edit.name} keeps the look they had` : 'Nothing is saved', act: () => { dirty = false; f.menu.pop(); f.menu.pop(); } },
    ],
  };

  /** A name to go with the voice (a pad's A on the Name row does this too: no keyboard to type with). */
  const roll = () => { change({ ...h.draft, name: rollName(h.draft.voice) }); rolledName = true; };
  const voiceIndex = () => Math.max(0, PLAYER_VOICES.findIndex((v) => v.id === h.draft.voice));
  const rows = (): Row[] => [
    { label: 'Name', input: { placeholder: 'Name', max: 16, value: h.draft.name, wide: true,
      change: (t: string) => { h.draft.name = t; rolledName = false; dirty = true; }, enter: finish },
      padAct: () => roll() },
    { label: 'Random name', onFocus: () => b.focus('full'), act: () => roll() },
    ...CATEGORIES.map((cat, i): Row => ({
      group: i === 0 ? 'Look' : undefined, label: cat.title, sub: summary(cat.parts.map((p) => p.key)),
      onFocus: () => b.focus(cat.view), act: () => f.menu.push(categoryScreen(b, cat, redraw)),
    })),
    {
      label: 'Voice', value: () => PLAYER_VOICES[voiceIndex()]?.name ?? '', onFocus: () => b.focus('head'),
      step: (d) => {
        const v = PLAYER_VOICES[(voiceIndex() + d + PLAYER_VOICES.length) % PLAYER_VOICES.length];
        if (!v) return;
        change({ ...h.draft, voice: v.id });
        playSample(v.id);
      },
      detail: () => { const v = PLAYER_VOICES[voiceIndex()]; return v ? card(v.name, [v.about, 'How they sound on the phone.']) : null; },
    },
    {
      label: 'Randomize', sub: 'A whole new look', onFocus: () => b.focus('full'),
      act: () => change({ ...h.draft, name: rolledName ? rollName(h.draft.voice) : h.draft.name, look: rollLook(h.draft.look, h.draft.voice) }),
    },
    ...(edit ? [] : HARD_RULES.map((r, i): Row => ({
      group: i === 0 ? 'Rules' : undefined, label: r.label, value: () => (rules[r.key] ? 'On' : 'Off'),
      onFocus: () => b.focus('full'),
      step: () => { rules = { ...rules, [r.key]: !rules[r.key] }; dirty = true; f.menu.refresh(); },
      detail: () => card(r.label, [r.about, 'Picked now, for good: it can\'t be switched off later.']),
    }))),
    {
      group: ' ', label: edit ? 'Save changes' : 'Create character', sub: edit ? undefined : h.draft.name, onFocus: () => b.focus('full'), act: finish,
    },
  ];

  return {
    title: edit ? edit.name : 'New character',
    rows,
    ownFigure: true,
    enter() {
      if (!stage) {
        stage = new Stage(front, front.querySelector('.fr-top'));
        stage.show(h.draft.look);
        document.body.classList.add('fr-building');
        window.addEventListener('keydown', onKey);
      }
      stage.focus('full');
    },
    leave() {
      stage?.dispose();
      stage = null;
      document.body.classList.remove('fr-building');
      window.removeEventListener('keydown', onKey);
    },
    back() {
      if (!dirty) return false;
      f.menu.push(confirm);
      return true;
    },
  };
}
