// The builder's categories (docs/FRONTEND.md): Body, Face and hair, Clothing, Accessories. Each is
// a screen of options (‹ choice ›), the camera turning to the part as its row takes focus, with
// every choice laid out in the panel beside it (colours as swatches) to pick from directly.
import { CHARACTER_LOOKS, COLOUR_KEYS, type LookKey } from '../../../shared/packs';
import { card, el } from '../context';
import type { Row, Screen } from '../menu';
import type { View } from './stage';

export interface Part { key: LookKey; label: string; view: View; group?: string }
export interface Category { title: string; view: View; parts: Part[] }

export const CATEGORIES: Category[] = [
  { title: 'Body', view: 'full', parts: [
    { key: 'body', label: 'Body type', view: 'full' }, { key: 'height', label: 'Height', view: 'full' }, { key: 'skin', label: 'Skin tone', view: 'head' },
  ] },
  { title: 'Face and hair', view: 'head', parts: [
    { key: 'hairStyle', label: 'Hairstyle', view: 'head' }, { key: 'hair', label: 'Hair colour', view: 'head' }, { key: 'beard', label: 'Facial hair', view: 'head' },
  ] },
  { title: 'Clothing', view: 'full', parts: [
    { key: 'top', label: 'Style', view: 'torso', group: 'Top' }, { key: 'topColor', label: 'Colour', view: 'torso' },
    { key: 'bottom', label: 'Style', view: 'legs', group: 'Bottoms' }, { key: 'bottomColor', label: 'Colour', view: 'legs' },
    { key: 'shoes', label: 'Style', view: 'feet', group: 'Shoes' }, { key: 'shoesColor', label: 'Colour', view: 'feet' },
  ] },
  { title: 'Accessories', view: 'head', parts: [
    { key: 'hat', label: 'Hat', view: 'head' }, { key: 'hatColor', label: 'Hat colour', view: 'head' },
    { key: 'eyewear', label: 'Eyewear', view: 'head' }, { key: 'chain', label: 'Chain', view: 'torso' }, { key: 'watch', label: 'Watch', view: 'torso' },
  ] },
];

/** What the category screens work on (front/builder/builder.ts). */
export interface Builder {
  get(key: LookKey): number;
  set(key: LookKey, i: number): void;
  roll(keys: LookKey[]): void;
  focus(view: View): void;
}

const wrap = (i: number, n: number) => ((i % n) + n) % n;

/** One part's choices in the panel: swatches for a colour, a list of names for a style. */
function choices(b: Builder, p: Part, redraw: () => void): HTMLElement {
  const list = CHARACTER_LOOKS[p.key], now = b.get(p.key), colour = COLOUR_KEYS.has(p.key);
  const box = el('div', colour ? 'fr-swatches' : 'fr-choices');
  list.forEach((v, i) => {
    const c = el('button', i === now ? 'on' : '', colour ? '' : v);
    if (colour) c.style.background = v;
    c.addEventListener('click', () => { b.set(p.key, i); redraw(); });
    box.appendChild(c);
  });
  return card(p.group ? `${p.group} ${p.label.toLowerCase()}` : p.label, [], box);
}

export function categoryScreen(b: Builder, cat: Category, redraw: () => void): Screen {
  return {
    title: cat.title,
    enter: () => b.focus(cat.view),
    rows(): Row[] {
      const rows: Row[] = cat.parts.map((p) => {
        const list = CHARACTER_LOOKS[p.key], colour = COLOUR_KEYS.has(p.key);
        // A hat's colour means nothing without a hat.
        const off = p.key === 'hatColor' && b.get('hat') === 0;
        return {
          group: p.group, label: p.label, off,
          sub: off ? 'No hat' : undefined,
          value: () => (colour ? `${b.get(p.key) + 1} of ${list.length}` : list[b.get(p.key)] ?? ''),
          swatch: colour ? () => list[b.get(p.key)] : undefined,
          step: (d) => b.set(p.key, wrap(b.get(p.key) + d, list.length)),
          onFocus: () => b.focus(p.view),
          detail: () => choices(b, p, redraw),
        };
      });
      rows.push({
        group: ' ', label: `Randomise ${cat.title.toLowerCase()}`, onFocus: () => b.focus(cat.view),
        act: () => b.roll(cat.parts.map((p) => p.key)),
      });
      return rows;
    },
  };
}
