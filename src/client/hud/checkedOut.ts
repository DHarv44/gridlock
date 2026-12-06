// Checked out (server/checkOut.ts): the screen fades to black, a short card, and the game lets go
// (lobby/checkOutExit.ts holds the way out till then). Styled in hud/chargeSheet.css.
const FADE_MS = 1400, HOLD_MS = 2600;

/** Fades out over everything and shows the card; resolves when it's done. */
export function checkedOutCard(): Promise<void> {
  const root = document.createElement('div');
  root.className = 'checked-out';
  root.innerHTML = '<div class="co-card"><b>CHECKED OUT</b></div>';
  document.body.appendChild(root);
  // (After a first paint, so the fade runs; a timer, so it's not held up by a hidden tab.)
  setTimeout(() => root.classList.add('on'), 30);
  setTimeout(() => root.classList.add('card'), FADE_MS);
  return new Promise((done) => setTimeout(done, FADE_MS + HOLD_MS));
}
