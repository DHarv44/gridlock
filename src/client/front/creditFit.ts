// The title screen's credit (cards.ts drawWho, front.css .fr-credit): the last name set at half the
// first's height, the first name sized so its line runs twice as wide as the last name's, and the
// record under them as wide as the first name. Fitted again whenever the last name's size changes:
// the font loading, the window resizing, the title screen showing it.

let watch: ResizeObserver | null = null;

export function fitCredit(first: HTMLElement, last: HTMLElement | null, stats: HTMLElement): void {
  watch?.disconnect();
  const fit = () => {
    first.style.fontSize = '';
    const lastW = last?.offsetWidth ?? 0, natural = first.offsetWidth;
    if (!natural) return; // not on screen (another screen's up): fitted when it shows
    if (lastW) first.style.fontSize = `${(parseFloat(getComputedStyle(first).fontSize) * 2 * lastW) / natural}px`;
    stats.style.width = `${first.offsetWidth}px`;
  };
  watch = new ResizeObserver(fit);
  watch.observe(last ?? first);
  void document.fonts.ready.then(fit);
}
