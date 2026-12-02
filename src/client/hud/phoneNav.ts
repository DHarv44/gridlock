// Moving round the phone's home screen, a grid of apps `cols` wide: left and right step along a
// row (wrapping to the next), up and down move a whole row, wrapping top to bottom in the column.
import type { NavCmd } from '../game/input';

export function gridStep(sel: number, c: NavCmd, n: number, cols = 3): number {
  if (c === 'right') return (sel + 1) % n;
  if (c === 'left') return (sel - 1 + n) % n;
  const col = sel % cols, rows = Math.ceil(n / cols);
  // The rows this column has an app in (the last row may be short).
  const inCol = (r: number) => r * cols + col < n;
  let r = Math.floor(sel / cols);
  if (c === 'down') do r = (r + 1) % rows; while (!inCol(r));
  else if (c === 'up') do r = (r - 1 + rows) % rows; while (!inCol(r));
  else return sel;
  return r * cols + col;
}
