// Keep DOM input on the display clock. Only the animated scenery behind menus runs less often.
// Time slots preserve the requested average on both 60 Hz and high-refresh displays.
export function menuFrameDue(now: number, previous: number): boolean {
  return Math.floor(now * 30 / 1000) !== Math.floor(previous * 30 / 1000);
}
