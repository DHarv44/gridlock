// A game's code picked on a controller, where there's no keyboard: four letters, each stepped
// through A to Z with left / right, then Join. (Multiplayer's "Join with a code", by pad.)
import { card, type Front } from '../context';
import type { Row, Screen } from '../menu';

const A = 'A'.charCodeAt(0);

export function codePickerScreen(f: Front, start = ''): Screen {
  const letters = [0, 1, 2, 3].map((i) => { const c = (start[i] ?? 'A').toUpperCase().charCodeAt(0) - A; return c >= 0 && c < 26 ? c : 0; });
  const code = () => letters.map((c) => String.fromCharCode(A + c)).join('');
  const help = () => card(`Game ${code()}`, ['Left and right change the letter, up and down move between them.', 'The host can find the code on the menu\'s Online page.']);
  return {
    title: 'Join with a code',
    rows(): Row[] {
      return [
        ...letters.map((_, i): Row => ({
          label: `Letter ${i + 1}`,
          value: () => String.fromCharCode(A + letters[i]),
          step: (d) => { letters[i] = (letters[i] + d + 26) % 26; },
          detail: help,
        })),
        { label: `Join ${code()}`, act: () => f.join(code()), detail: help },
      ];
    },
  };
}
