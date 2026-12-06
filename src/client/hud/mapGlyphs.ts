// Glyphs drawn on map pins (a pack names one in a MapIcon; any other string is drawn as text). Each
// draws centered on (x, y) inside a pin of radius r, in the pin's ink color.

type Draw = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string) => void;

const pen = (ctx: CanvasRenderingContext2D, r: number, ink: string, k = 0.17) => {
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.1, r * k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
};

/** A beer mug: the glass, its handle, a head of foam. */
const mug: Draw = (ctx, x, y, r, ink) => {
  const w = r * 0.78, h = r * 0.95, x0 = x - w * 0.62, y0 = y - h * 0.42;
  pen(ctx, r, ink);
  ctx.fillRect(x0, y0, w, h);
  ctx.beginPath(); ctx.arc(x0 + w, y0 + h * 0.48, h * 0.26, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath(); ctx.ellipse(x0 + w / 2, y0, w * 0.6, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
};

/** A coffee cup on its saucer. */
const cup: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink);
  ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.35); ctx.lineTo(x + r * 0.32, y - r * 0.35);
  ctx.lineTo(x + r * 0.22, y + r * 0.3); ctx.lineTo(x - r * 0.4, y + r * 0.3); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.36, y - r * 0.04, r * 0.2, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - r * 0.68, y + r * 0.5); ctx.lineTo(x + r * 0.5, y + r * 0.5); ctx.stroke();
};

/** A bowl, steaming. */
const bowl: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink);
  ctx.beginPath(); ctx.arc(x, y - r * 0.05, r * 0.62, 0, Math.PI); ctx.closePath(); ctx.fill();
  for (const dx of [-0.25, 0.15]) {
    ctx.beginPath(); ctx.moveTo(x + r * dx, y - r * 0.2);
    ctx.quadraticCurveTo(x + r * (dx + 0.2), y - r * 0.45, x + r * dx, y - r * 0.7); ctx.stroke();
  }
};

/** A fish, side on. */
const fish: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink);
  ctx.beginPath(); ctx.ellipse(x - r * 0.1, y, r * 0.5, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + r * 0.3, y); ctx.lineTo(x + r * 0.72, y - r * 0.32); ctx.lineTo(x + r * 0.72, y + r * 0.32); ctx.closePath(); ctx.fill();
};

/** An anchor: shank, stock and flukes. */
const anchor: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink, 0.16);
  ctx.beginPath(); ctx.moveTo(x, y - r * 0.55); ctx.lineTo(x, y + r * 0.6);
  ctx.moveTo(x - r * 0.32, y - r * 0.3); ctx.lineTo(x + r * 0.32, y - r * 0.3); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y + r * 0.05, r * 0.55, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - r * 0.66, r * 0.14, 0, Math.PI * 2); ctx.stroke();
};

/** A tin can, upright: its body, the open lid's rim, a label band. */
const can: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink);
  const w = r * 0.3, top = y - r * 0.45, bot = y + r * 0.5;
  ctx.fillRect(x - w, top, w * 2, bot - top);
  ctx.beginPath(); ctx.ellipse(x, bot, w, r * 0.1, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath(); ctx.ellipse(x, top, w, r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - w, y - r * 0.05, w * 2, r * 0.2);
};

/** A boat's hull and mast. */
const boat: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink);
  ctx.beginPath(); ctx.moveTo(x - r * 0.65, y + r * 0.1); ctx.lineTo(x + r * 0.65, y + r * 0.1);
  ctx.lineTo(x + r * 0.4, y + r * 0.5); ctx.lineTo(x - r * 0.4, y + r * 0.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - r * 0.05, y + r * 0.1); ctx.lineTo(x - r * 0.05, y - r * 0.6); ctx.lineTo(x + r * 0.4, y - r * 0.05); ctx.closePath(); ctx.fill();
};

/** A bed: headboard, mattress and pillow. */
const bed: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink);
  ctx.fillRect(x - r * 0.62, y - r * 0.45, r * 0.16, r * 0.95);
  ctx.fillRect(x - r * 0.46, y + r * 0.02, r * 1.08, r * 0.28);
  ctx.fillRect(x + r * 0.5, y + r * 0.02, r * 0.12, r * 0.48);
  ctx.beginPath(); ctx.ellipse(x - r * 0.22, y - r * 0.12, r * 0.2, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
};

/** A horseshoe, open end down. */
const shoe: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink, 0.24);
  ctx.beginPath(); ctx.arc(x, y - r * 0.05, r * 0.42, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(x + r * 0.42, y + r * 0.5); ctx.moveTo(x - r * 0.42 * Math.cos(Math.PI * 0.15), y + r * 0.06); ctx.lineTo(x - r * 0.42, y + r * 0.5); ctx.stroke();
};

/** A skate, side on: the boot, toe to the right, on its blade (a rink). */
const skate: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink, 0.14);
  ctx.beginPath(); ctx.moveTo(x - r * 0.42, y - r * 0.6); ctx.lineTo(x - r * 0.08, y - r * 0.6); ctx.lineTo(x - r * 0.02, y - r * 0.12);
  ctx.lineTo(x + r * 0.5, y + r * 0.02); ctx.lineTo(x + r * 0.5, y + r * 0.28); ctx.lineTo(x - r * 0.42, y + r * 0.28); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - r * 0.3, y + r * 0.28); ctx.lineTo(x - r * 0.3, y + r * 0.48); ctx.moveTo(x + r * 0.36, y + r * 0.28); ctx.lineTo(x + r * 0.36, y + r * 0.48);
  ctx.moveTo(x - r * 0.58, y + r * 0.5); ctx.lineTo(x + r * 0.52, y + r * 0.5); ctx.quadraticCurveTo(x + r * 0.7, y + r * 0.5, x + r * 0.66, y + r * 0.34); ctx.stroke();
};

/** A train, head on: the cab with its windshield, a lamp, the rails under it (a station). */
const train: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink, 0.14);
  ctx.beginPath(); ctx.roundRect(x - r * 0.42, y - r * 0.58, r * 0.84, r * 0.9, r * 0.18); ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.fillRect(x - r * 0.28, y - r * 0.42, r * 0.56, r * 0.28);
  ctx.beginPath(); ctx.arc(x, y + r * 0.1, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - r * 0.28, y + r * 0.34); ctx.lineTo(x - r * 0.5, y + r * 0.62);
  ctx.moveTo(x + r * 0.28, y + r * 0.34); ctx.lineTo(x + r * 0.5, y + r * 0.62); ctx.stroke();
};

/** The scales of justice: a post, the beam across it, a pan hung from each end. */
const scales: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink, 0.13);
  ctx.beginPath(); ctx.moveTo(x, y - r * 0.6); ctx.lineTo(x, y + r * 0.5); ctx.moveTo(x - r * 0.35, y + r * 0.55); ctx.lineTo(x + r * 0.35, y + r * 0.55);
  ctx.moveTo(x - r * 0.62, y - r * 0.38); ctx.lineTo(x + r * 0.62, y - r * 0.38); ctx.stroke();
  for (const s of [-1, 1]) {
    const px = x + s * r * 0.5;
    ctx.beginPath(); ctx.moveTo(px, y - r * 0.38); ctx.lineTo(px - r * 0.2, y + r * 0.08); ctx.moveTo(px, y - r * 0.38); ctx.lineTo(px + r * 0.2, y + r * 0.08); ctx.stroke();
    ctx.beginPath(); ctx.arc(px, y + r * 0.08, r * 0.22, 0, Math.PI); ctx.fill();
  }
};

/** A letter: the envelope and its flap. */
const letter: Draw = (ctx, x, y, r, ink) => {
  pen(ctx, r, ink, 0.12);
  const w = r * 1.2, h = r * 0.8;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  ctx.beginPath(); ctx.moveTo(x - w / 2, y - h / 2); ctx.lineTo(x, y + h * 0.08); ctx.lineTo(x + w / 2, y - h / 2); ctx.stroke();
};

const GLYPHS: Record<string, Draw> = { mug, cup, bowl, fish, anchor, can, boat, bed, shoe, skate, train, scales, letter };

/** Draws a glyph: a drawn one by name, else the text itself (smaller for two characters). */
export function drawGlyph(ctx: CanvasRenderingContext2D, glyph: string, x: number, y: number, r: number, font: string, ink = '#111'): void {
  const d = GLYPHS[glyph];
  if (d) { ctx.save(); d(ctx, x, y, r, ink); ctx.restore(); return; }
  ctx.fillStyle = ink;
  ctx.font = `800 ${Math.round(r * (glyph.length > 1 ? 0.95 : 1.15))}px ${font}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(glyph, x, y + 0.5);
}

/** The same glyph as a small canvas, for the legend. */
export function glyphCanvas(color: string, glyph: string, font: string, size = 18): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  g.fillStyle = color; g.strokeStyle = '#000'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); g.fill(); g.stroke();
  drawGlyph(g, glyph, size / 2, size / 2, size / 2 - 1, font);
  c.className = 'ml-icon ml-canvas';
  c.style.width = c.style.height = `${size}px`;
  return c;
}
