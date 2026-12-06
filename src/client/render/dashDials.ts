// The instrument cluster's pieces (render/dashFace.ts): a round gauge with its ticks, numbers, red
// zone and needle; and the row of tell-tale lamps, lit only when they mean something.
import { VF } from '../../shared/protocol';
import type { DashFaceSpec } from '../../universes/clientTypes';

/** A gauge's reading: the needle at `frac` of the sweep over 0..`max`, ticks every `minor`, numbers
 *  every `major` (or the two `label`s at the ends), the red from `red` of the way round. */
export interface Gauge { frac: number; max: number; major: number; minor: number; red: number | null; label?: readonly string[] }

/** From 7 o'clock round to 5 o'clock. */
const A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5;

export function dial(c: CanvasRenderingContext2D, f: DashFaceSpec, cx: number, cy: number, R: number, g: Gauge, font: string): void {
  c.strokeStyle = f.dim; c.globalAlpha = 0.45; c.lineWidth = 2;
  c.beginPath(); c.arc(cx, cy, R + 4, 0, Math.PI * 2); c.stroke();
  c.globalAlpha = 1;
  if (g.red !== null) {
    c.strokeStyle = f.accent; c.lineWidth = 5;
    c.beginPath(); c.arc(cx, cy, R - 3, A0 + SWEEP * g.red, A0 + SWEEP); c.stroke();
  }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${R > 70 ? 13 : 12}px ${font}`;
  const steps = Math.round(g.max / g.minor);
  for (let i = 0; i <= steps; i++) {
    const v = i * g.minor, a = A0 + SWEEP * (v / g.max), big = Math.abs(v / g.major - Math.round(v / g.major)) < 1e-6;
    const r0 = big ? R - 12 : R - 7, cs = Math.cos(a), sn = Math.sin(a);
    c.strokeStyle = big ? f.ink : f.dim; c.lineWidth = big ? 2.5 : 1.5;
    c.beginPath(); c.moveTo(cx + cs * r0, cy + sn * r0); c.lineTo(cx + cs * R, cy + sn * R); c.stroke();
    if (big && !g.label) { c.fillStyle = f.ink; c.fillText(`${Math.round(v)}`, cx + cs * (R - 25), cy + sn * (R - 25)); }
  }
  if (g.label) {
    c.fillStyle = f.ink;
    c.fillText(g.label[0], cx + Math.cos(A0) * (R - 22), cy + Math.sin(A0) * (R - 22));
    c.fillText(g.label[1], cx + Math.cos(A0 + SWEEP) * (R - 22), cy + Math.sin(A0 + SWEEP) * (R - 22));
  }
  const a = A0 + SWEEP * Math.max(0, Math.min(1.02, g.frac));
  c.strokeStyle = f.needle; c.lineWidth = 3.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(cx - Math.cos(a) * 12, cy - Math.sin(a) * 12); c.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); c.stroke();
  c.fillStyle = f.dim; c.globalAlpha = 0.6; c.beginPath(); c.arc(cx, cy, 8, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
}

/** The tell-tales lit now: headlights (green; blue on high beam), brake (red), siren (blue), engine
 *  heat (amber) and fire (red), as small lamps in the free `slots` (x, y), in that order. */
export function telltales(c: CanvasRenderingContext2D, flags: number, slots: [number, number][], high = false): void {
  const lamps: [boolean, string, (x: number, y: number) => void][] = [
    [!!(flags & VF.lights), high ? '#3a7bff' : '#38d86a', (x, y) => headlamp(c, x, y, high)],
    [!!(flags & VF.brake), '#ff3a2a', (x, y) => ring(c, x, y, '!')],
    [!!(flags & VF.siren), '#3a7bff', (x, y) => ring(c, x, y, '✱')],
    [!!(flags & (VF.steam | VF.smoke)), '#ffb000', (x, y) => ring(c, x, y, '≈')],
    [!!(flags & VF.burning), '#ff3a2a', (x, y) => ring(c, x, y, '▲')],
  ];
  let k = 0;
  for (const [on, colour, draw] of lamps) {
    if (!on || k >= slots.length) continue;
    c.strokeStyle = c.fillStyle = colour; c.lineWidth = 2;
    draw(slots[k][0], slots[k][1]);
    k++;
  }
}

/** The headlamp's symbol: its rays dipped (low beam) or straight out (high). */
function headlamp(c: CanvasRenderingContext2D, x: number, y: number, high = false): void {
  c.beginPath(); c.arc(x + 2, y, 6, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.stroke();
  for (const dy of [-4, 0, 4]) { c.beginPath(); c.moveTo(x - 7, y + dy); c.lineTo(x - 13, y + dy + (high ? 0 : 3)); c.stroke(); }
}

/** The turn signal's green arrow at that edge of the face (`side` -1 left, 1 right), while it's lit. */
export function signalArrow(c: CanvasRenderingContext2D, side: number, w: number, h: number): void {
  const x = side < 0 ? 4 : w - 4, y = h / 2 + 2, d = -side;
  c.fillStyle = '#38d86a';
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + d * 11, y - 9); c.lineTo(x + d * 11, y + 9); c.closePath(); c.fill();
}

function ring(c: CanvasRenderingContext2D, x: number, y: number, mark: string): void {
  c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 11px sans-serif'; c.fillText(mark, x, y + 0.5);
}
