// High-resolution canvas art for traffic-light pedestrian hardware (Batch 2A):
// 1. MUTCD R10-3e "START CROSSING / DON'T START / DON'T CROSS / PUSH BUTTON TO CROSS" plaque.
// 2. 12-tile LED-matrix countdown pedestrian signal atlas (WALK, steady HAND, flashing HAND + 5..1).
import * as THREE from 'three';

const FONT = "'Bahnschrift', 'Arial Narrow', 'Segoe UI', sans-serif";
const OFF_WHITE = '#dedad1';
const INK = '#181b20';
const LED_ORANGE = '#ff5412';
const LED_WHITE = '#f0f5f8';
const LED_DARK = '#111316';
const LED_GHOST = '#23201e';

function rRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWalker(g: CanvasRenderingContext2D, cx: number, cy: number, sc: number, col: string): void {
  g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
  g.beginPath(); g.arc(cx + 4 * sc, cy - 36 * sc, 11 * sc, 0, Math.PI * 2); g.fill();
  g.lineWidth = 14 * sc;
  g.beginPath(); g.moveTo(cx + 2 * sc, cy - 20 * sc); g.lineTo(cx - 2 * sc, cy + 12 * sc); g.stroke();
  g.lineWidth = 10 * sc;
  g.beginPath();
  g.moveTo(cx - 2 * sc, cy + 10 * sc); g.lineTo(cx - 20 * sc, cy + 44 * sc);
  g.moveTo(cx - 2 * sc, cy + 10 * sc); g.lineTo(cx + 18 * sc, cy + 44 * sc);
  g.moveTo(cx + 1 * sc, cy - 12 * sc); g.lineTo(cx - 20 * sc, cy + 8 * sc);
  g.moveTo(cx + 1 * sc, cy - 12 * sc); g.lineTo(cx + 24 * sc, cy + 2 * sc);
  g.stroke();
}

function drawHand(g: CanvasRenderingContext2D, cx: number, cy: number, sc: number, col: string): void {
  g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
  // Palm
  rRect(g, cx - 18 * sc, cy - 6 * sc, 34 * sc, 34 * sc, 8 * sc); g.fill();
  // Wrist
  g.fillRect(cx - 14 * sc, cy + 24 * sc, 26 * sc, 16 * sc);
  // Four upright fingers + angled thumb
  g.lineWidth = 7.5 * sc;
  for (const [fx, top] of [[-14, -36], [-5, -42], [4, -40], [13, -32]] as const) {
    g.beginPath(); g.moveTo(cx + fx * sc, cy - 4 * sc); g.lineTo(cx + fx * sc, cy + top * sc); g.stroke();
  }
  g.beginPath(); g.moveTo(cx + 14 * sc, cy + 12 * sc); g.lineTo(cx + 30 * sc, cy - 2 * sc); g.stroke();
}

const SEG_DIGITS: Record<number, number[]> = {
  1: [1, 2],
  2: [0, 1, 6, 4, 3],
  3: [0, 1, 6, 2, 3],
  4: [5, 6, 1, 2],
  5: [0, 5, 6, 2, 3],
  8: [0, 1, 2, 3, 4, 5, 6],
};

function drawSevenSeg(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, digit: number, col: string): void {
  const on = new Set(SEG_DIGITS[digit] ?? []);
  const t = Math.max(4, w * 0.19), hh = h / 2;
  const segs: [number, number, number, number][] = [
    [x + t * 0.6, y, w - t * 1.2, t],                   // 0 top
    [x + w - t, y + t * 0.6, t, hh - t],                // 1 top-right
    [x + w - t, y + hh + t * 0.4, t, hh - t],           // 2 bot-right
    [x + t * 0.6, y + h - t, w - t * 1.2, t],           // 3 bottom
    [x, y + hh + t * 0.4, t, hh - t],                   // 4 bot-left
    [x, y + t * 0.6, t, hh - t],                        // 5 top-left
    [x + t * 0.6, y + hh - t * 0.5, w - t * 1.2, t],    // 6 middle
  ];
  g.fillStyle = col;
  segs.forEach(([sx, sy, sw, sh], i) => { if (on.has(i)) { rRect(g, sx, sy, sw, sh, t * 0.35); g.fill(); } });
}

let cachedPlaque: THREE.Texture | undefined;

/** Crisp MUTCD R10-3e pedestrian crossing push-button instructional plaque. */
export function pedPushButtonTexture(): THREE.Texture {
  if (cachedPlaque) return cachedPlaque;
  if (typeof HTMLCanvasElement === 'undefined') return (cachedPlaque = new THREE.DataTexture(new Uint8Array([220, 216, 207, 255]), 1, 1));
  const w = 256, h = 448, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = OFF_WHITE; g.fillRect(0, 0, w, h);
  g.strokeStyle = INK; g.lineWidth = 8;
  rRect(g, 10, 10, w - 20, h - 20, 16); g.stroke();

  // Section divider lines matching the 4-band MUTCD R10-3e layout.
  g.lineWidth = 5;
  for (const dy of [118, 228, 336]) {
    g.beginPath(); g.moveTo(12, dy); g.lineTo(w - 12, dy); g.stroke();
  }

  // Row 1: START CROSSING (white walker icon + crisp black ink text, cleanly padded from icon & border)
  g.fillStyle = INK; g.fillRect(24, 34, 54, 66);
  drawWalker(g, 51, 68, 0.55, OFF_WHITE);
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 18px ${FONT}`; g.fillText('START CROSSING', 162, 46, 138);
  g.fillRect(96, 57, 132, 2);
  g.font = `700 16px ${FONT}`; g.fillText('Watch For', 162, 74, 136);
  g.fillText('Vehicles', 162, 95, 136);

  // Row 2: DON'T START (flashing orange hand + crisp black ink text)
  g.fillStyle = INK; g.fillRect(24, 134, 54, 60);
  drawHand(g, 49, 165, 0.50, '#d8581a');
  g.fillStyle = INK;
  g.font = `800 12px ${FONT}`; g.fillText('FLASHING', 51, 210, 64);
  g.font = `800 18px ${FONT}`; g.fillText("DON'T START", 162, 147, 138);
  g.fillRect(104, 158, 116, 2);
  g.font = `700 15.5px ${FONT}`; g.fillText('Finish Crossing', 162, 176, 138);
  g.fillText('If Started', 162, 196, 138);

  // Row 3: DON'T CROSS (steady orange hand + crisp black ink text)
  g.fillStyle = INK;
  g.font = `800 12px ${FONT}`; g.fillText('STEADY', 51, 245, 64);
  g.fillStyle = INK; g.fillRect(24, 256, 54, 62);
  drawHand(g, 49, 288, 0.50, '#d8581a');
  g.fillStyle = INK;
  g.font = `800 18px ${FONT}`; g.fillText("DON'T CROSS", 162, 286, 138);

  // Row 4: PUSH BUTTON ← TO CROSS (crisp black ink)
  g.fillStyle = INK;
  g.font = `800 22px ${FONT}`; g.fillText('PUSH BUTTON', w / 2, 360, w - 48);
  g.fillRect(72, 382, 124, 11);
  g.beginPath(); g.moveTo(46, 387.5); g.lineTo(78, 371); g.lineTo(78, 404); g.closePath(); g.fill();
  g.font = `800 22px ${FONT}`; g.fillText('TO CROSS', w / 2, 417, w - 48);

  // Corner mounting bolts
  for (const [bx, by] of [[24, 24], [w - 24, 24], [24, h - 24], [w - 24, h - 24]]) {
    g.fillStyle = '#aeb4ba'; g.beginPath(); g.arc(bx, by, 5.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#5c6268'; g.lineWidth = 1.5; g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedPlaque = tex;
  return tex;
}

export interface PedSignalAtlas {
  texture: THREE.Texture;
  uvOf: (tile: number) => [number, number, number, number];
}

let cachedAtlas: PedSignalAtlas | undefined;

/** 4×3 LED-matrix countdown pedestrian signal atlas:
 *  0 = steady WHITE WALK, 1 = steady ORANGE HAND,
 *  2..6 = ORANGE HAND ON + digit 5..1, 7..11 = HAND OFF + digit 5..1 (real 1 Hz blinking clearance). */
export function pedSignalAtlas(): PedSignalAtlas {
  if (cachedAtlas) return cachedAtlas;
  if (typeof HTMLCanvasElement === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([17, 19, 22, 255]), 1, 1);
    return (cachedAtlas = { texture: tex, uvOf: () => [0, 0, 1, 1] });
  }
  const cols = 4, rows = 3, cw = 256, ch = 192;
  const c = document.createElement('canvas');
  c.width = cols * cw; c.height = rows * ch;
  const g = c.getContext('2d')!;
  g.fillStyle = LED_DARK; g.fillRect(0, 0, c.width, c.height);

  const uvs: [number, number, number, number][] = [];
  for (let tile = 0; tile < 12; tile++) {
    const col = tile % cols, row = Math.floor(tile / cols);
    const x = col * cw, y = row * ch;
    g.fillStyle = LED_DARK; g.fillRect(x, y, cw, ch);

    // Subtle unlit ghost digits on right side so the dual-window display looks authentic even during WALK.
    drawSevenSeg(g, x + 152, y + 34, 68, 124, 8, LED_GHOST);

    if (tile === 0) {
      drawWalker(g, x + 76, y + 96, 1.38, LED_WHITE);
    } else if (tile === 1) {
      drawHand(g, x + 72, y + 96, 1.35, LED_ORANGE);
    } else if (tile >= 2 && tile <= 6) {
      const num = 7 - tile; // 5, 4, 3, 2, 1
      drawHand(g, x + 72, y + 96, 1.35, LED_ORANGE);
      drawSevenSeg(g, x + 152, y + 34, 68, 124, num, LED_ORANGE);
    } else {
      const num = 12 - tile; // 5, 4, 3, 2, 1 (hand blinked off, countdown digit stays lit)
      drawHand(g, x + 72, y + 96, 1.35, LED_GHOST);
      drawSevenSeg(g, x + 152, y + 34, 68, 124, num, LED_ORANGE);
    }

    // Fine diagonal egg-crate louver grid over the LED face (matches real-world anti-glare screen).
    g.strokeStyle = 'rgba(10, 12, 14, 0.36)';
    g.lineWidth = 2;
    for (let d = -ch; d < cw + ch; d += 14) {
      g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + d + ch, y + ch); g.stroke();
      g.beginPath(); g.moveTo(x + d, y + ch); g.lineTo(x + d + ch, y); g.stroke();
    }
    // Crisp dark bezel border around tile.
    g.strokeStyle = '#1b1e23'; g.lineWidth = 8;
    g.strokeRect(x + 4, y + 4, cw - 8, ch - 8);

    const u0 = x / c.width, du = cw / c.width;
    const dv = ch / c.height, v0 = 1 - (y + ch) / c.height;
    uvs.push([u0, v0, du, dv]);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedAtlas = { texture: tex, uvOf: (t) => uvs[t] ?? uvs[1] };
  return cachedAtlas;
}
