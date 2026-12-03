// The city map's place pins (hud/bigMap.ts), grouped when zoomed out: pins closer on screen than a
// pin's width become one, the commonest kind's pin with a count on it, its hover label listing
// what's there. Clicking a group zooms in on it (bigMap.ts click). Zoomed in, every pin is its own.

/** A place pin waiting to be drawn: where (screen), its look, its hover label; `ring`: owned. */
export interface PinMark { x: number; y: number; color: string; glyph: string; r: number; label: string; ring?: string }
/** A pin as drawn, for hovering and clicking; `group`: several places under one. */
export interface Pin { x: number; y: number; label: string; group?: boolean }

/** Below this zoom, close pins group. */
export const GROUP_BELOW = 1.1;
const NEAR = 20, LIST = 6;
const FONT = 'Bahnschrift, "Segoe UI", sans-serif';

type DrawPin = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string, glyph: string, r?: number) => void;

export function drawPins(ctx: CanvasRenderingContext2D, marks: PinMark[], zoom: number, out: Pin[], pin: DrawPin): void {
  const one = (m: PinMark) => {
    pin(ctx, m.x, m.y, m.color, m.glyph, m.r);
    if (m.ring) { ctx.strokeStyle = m.ring; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(m.x, m.y, m.r + 2.5, 0, Math.PI * 2); ctx.stroke(); }
    out.push({ x: m.x, y: m.y, label: m.label });
  };
  if (zoom >= GROUP_BELOW) { marks.forEach(one); return; }
  // Greedy: each pin joins the first group it lands near (anchored where that group began, so
  // groups hold still as you pan), else starts its own.
  const groups: { x: number; y: number; members: PinMark[] }[] = [];
  for (const m of marks) {
    const g = groups.find((g) => Math.abs(g.x - m.x) < NEAR && Math.abs(g.y - m.y) < NEAR);
    if (g) g.members.push(m); else groups.push({ x: m.x, y: m.y, members: [m] });
  }
  for (const g of groups) {
    if (g.members.length === 1) { one(g.members[0]); continue; }
    const kinds = new Map<string, PinMark[]>();
    for (const m of g.members) { const k = m.color + m.glyph; kinds.set(k, [...(kinds.get(k) ?? []), m]); }
    const top = [...kinds.values()].sort((a, b) => b.length - a.length)[0][0];
    pin(ctx, g.x, g.y, top.color, top.glyph, 10);
    badge(ctx, g.x + 9, g.y - 9, g.members.length);
    const names = [...new Set(g.members.map((m) => m.label.split('\n')[0]))];
    const label = [`${g.members.length} places`, ...names.slice(0, LIST), ...(names.length > LIST ? [`and ${names.length - LIST} more`] : [])];
    out.push({ x: g.x, y: g.y, label: label.join('\n'), group: true });
  }
}

function badge(ctx: CanvasRenderingContext2D, x: number, y: number, n: number): void {
  const text = n > 99 ? '99+' : String(n);
  ctx.font = `700 10px ${FONT}`;
  const w = Math.max(15, ctx.measureText(text).width + 8);
  ctx.fillStyle = '#0b0d10'; ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 7.5, w, 15, 7.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
}
