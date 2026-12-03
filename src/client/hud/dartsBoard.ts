// A dartboard's face, drawn in board millimetres (the bull at (0, 0), the canvas's y down, 20 at the
// top): the table screen's board (dartsCanvas.ts) and the 3D replay's board texture (dartReplay.ts).
import { BOARD, BULL, DOUBLE, ORDER, OUTER_BULL, TREBLE } from '../../shared/games/darts';

export function drawFace(g: CanvasRenderingContext2D): void {
  // Black surround, the segments (angles clockwise from the top), wires, numbers.
  g.fillStyle = '#111'; disc(g, BOARD);
  const step = Math.PI / 10;
  ORDER.forEach((n, k) => {
    const a0 = (k - 0.5) * step, a1 = (k + 0.5) * step, dark = k % 2 === 0;
    ring(g, OUTER_BULL, TREBLE[0], a0, a1, dark ? '#1a1a1a' : '#efe3c4');
    ring(g, TREBLE[0], TREBLE[1], a0, a1, dark ? '#c8261f' : '#1d7a3a');
    ring(g, TREBLE[1], DOUBLE[0], a0, a1, dark ? '#1a1a1a' : '#efe3c4');
    ring(g, DOUBLE[0], DOUBLE[1], a0, a1, dark ? '#c8261f' : '#1d7a3a');
    const r = (DOUBLE[1] + BOARD) / 2, a = k * step;
    g.fillStyle = '#f4f1e8'; g.font = '600 26px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), r * Math.sin(a), -r * Math.cos(a));
  });
  g.fillStyle = '#1d7a3a'; disc(g, OUTER_BULL);
  g.fillStyle = '#c8261f'; disc(g, BULL);
  g.strokeStyle = 'rgba(200,200,200,0.5)'; g.lineWidth = 0.8;
  for (const r of [OUTER_BULL, TREBLE[0], TREBLE[1], DOUBLE[0], DOUBLE[1]]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
}

function ring(g: CanvasRenderingContext2D, r0: number, r1: number, a0: number, a1: number, fill: string): void {
  // y down on the canvas: an angle clockwise from the top is (sin a, -cos a).
  const s0 = a0 - Math.PI / 2, s1 = a1 - Math.PI / 2;
  g.fillStyle = fill;
  g.beginPath(); g.arc(0, 0, r1, s0, s1); g.arc(0, 0, r0, s1, s0, true); g.closePath(); g.fill();
}
export function disc(g: CanvasRenderingContext2D, r: number): void { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); }
