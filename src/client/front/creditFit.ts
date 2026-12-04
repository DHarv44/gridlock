// The title screen's credit (cards.ts drawWho, front.css .fr-credit): a block one width (front.css
// --cw, a share of the window's height). The first name is sized to fill it, the last name to fill
// half of it, so the first runs twice as wide as the last; the record under them is the block's
// width. A short name stops growing at a height (a share of the width) and is tracked out the rest
// of the way, as a title designer justifies a line. Fitted again whenever the block's width
// changes: the window resizing, the title screen showing it.

/** The tallest a name's letters get (font size, as a share of the block's width). */
const FIRST_MAX = 0.75, LAST_MAX = 0.375;
/** The most a short name is tracked out between letters (a share of its font size). */
const TRACK_MAX = 0.4;
/** The size names are measured at. */
const PROBE = 100;

let watch: ResizeObserver | null = null;

/** Sizes a line so it runs `width` px, no taller than `max` px, then spaces its letters out to
 *  the width if it's still short (the last letter's space taken back, so it ends flush right). */
function fitTo(line: HTMLElement, width: number, max: number): void {
  line.style.letterSpacing = '';
  line.style.marginRight = '';
  line.style.fontSize = `${PROBE}px`;
  const w = line.offsetWidth;
  if (!w) return;
  const size = Math.min(max, (PROBE * width) / w);
  line.style.fontSize = `${size}px`;
  const gaps = [...(line.textContent ?? '')].length - 1, short = width - line.offsetWidth;
  if (gaps < 1 || short < 1) return;
  const track = Math.min(TRACK_MAX * size, short / gaps);
  line.style.letterSpacing = `calc(0.015em + ${track}px)`;
  line.style.marginRight = `${-track}px`;
}

export function fitCredit(credit: HTMLElement, first: HTMLElement, last: HTMLElement | null): void {
  watch?.disconnect();
  const fit = () => {
    const W = credit.clientWidth;
    if (!W) return; // not on screen (another screen's up): fitted when it shows
    fitTo(first, W, FIRST_MAX * W);
    if (last) fitTo(last, W / 2, LAST_MAX * W);
  };
  watch = new ResizeObserver(fit);
  watch.observe(credit);
  // Measured in its own face: once the credit's font is in (it loads on first use).
  void document.fonts.load(`${PROBE}px "Bebas Neue"`).then(fit, fit);
}
