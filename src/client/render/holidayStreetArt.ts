// High-resolution 4×2 alpha-cutout LED motif & banner atlas for December street decorations:
// 0: Golden Snowflake, 1: Downtown Burgundy Holiday Banner, 2: Icy-Blue/Gold Scroll Snowflake,
// 3: Illuminated Pole Christmas Tree, 4: Glowing Wreath + Red Bow, 5: Radiant Starburst,
// 6: Retro Glowing Red Christmas Bell, 7: Illuminated "MERRY XMAS" Over-Street Marquee.
import * as THREE from 'three';

const FONT = "'Bahnschrift', 'Arial Narrow', 'Segoe UI', sans-serif";

export type HolidayMotifId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface HolidayMotifAtlas {
  texture: THREE.Texture;
  uvOf: (id: HolidayMotifId) => [number, number, number, number];
}

let cached: HolidayMotifAtlas | undefined;

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function drawSnowflake(g: CanvasRenderingContext2D, cx: number, cy: number, rad: number, main: string, core: string): void {
  // Subtle dark wireframe backing so the motif stays legible during daytime too.
  const strokeAll = (w: number, col: string) => {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 - Math.PI / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + ca * rad, cy + sa * rad); g.stroke();
      for (const f of [0.46, 0.74]) {
        const bx = cx + ca * rad * f, by = cy + sa * rad * f, br = rad * (f < 0.6 ? 0.28 : 0.19);
        for (const s of [-0.62, 0.62]) {
          g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + s) * br, by + Math.sin(a + s) * br); g.stroke();
        }
      }
    }
    // Inner hexagonal ring
    g.beginPath();
    for (let k = 0; k <= 6; k++) {
      const a = (k * Math.PI) / 3 - Math.PI / 2;
      const px = cx + Math.cos(a) * rad * 0.34, py = cy + Math.sin(a) * rad * 0.34;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
  };
  strokeAll(18, '#2b2419');
  strokeAll(11, main);
  strokeAll(5, core);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 - Math.PI / 2;
    dot(g, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 11, core);
    dot(g, cx + Math.cos(a) * rad * 0.62, cy + Math.sin(a) * rad * 0.62, 8, main);
  }
  dot(g, cx, cy, 18, core);
}

function drawBanner(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const bx = x + 96, by = y + 26, bw = s - 192, bh = s - 52;
  // Burgundy velvet banner body + gold metallic border trim
  g.fillStyle = '#5e141c'; g.fillRect(bx, by, bw, bh);
  g.strokeStyle = '#d9b25f'; g.lineWidth = 10; g.strokeRect(bx + 12, by + 12, bw - 24, bh - 24);
  g.strokeStyle = '#92222c'; g.lineWidth = 4; g.strokeRect(bx + 24, by + 24, bw - 48, bh - 48);
  // Top & bottom banner rod pockets
  g.fillStyle = '#2c2f34'; g.fillRect(bx - 16, by - 6, bw + 32, 16); g.fillRect(bx - 16, by + bh - 10, bw + 32, 16);
  // Header text
  g.fillStyle = '#f2deb0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 34px ${FONT}`; g.fillText('DOWNTOWN', x + s / 2, by + 62, bw - 44);
  g.font = `700 22px ${FONT}`; g.fillText('BAYHAVEN', x + s / 2, by + 94, bw - 44);
  // Frosted white/silver evergreen tree in the middle
  const cx = x + s / 2;
  g.fillStyle = '#d4e2ea';
  for (let tier = 0; tier < 4; tier++) {
    const ty = by + 135 + tier * 48, tw = 34 + tier * 28;
    g.beginPath(); g.moveTo(cx, ty); g.lineTo(cx + tw, ty + 72); g.lineTo(cx - tw, ty + 72); g.closePath(); g.fill();
  }
  g.fillStyle = '#7c4e28'; g.fillRect(cx - 16, by + 350, 32, 34);
  dot(g, cx, by + 130, 14, '#ffe17a');
  for (const [ox, oy, col] of [[-22, 195, '#ff4030'], [26, 222, '#ffd666'], [-38, 265, '#66ccff'], [34, 290, '#ff4030'], [0, 322, '#ffd666']] as const) {
    dot(g, cx + ox, by + oy, 7, col);
  }
  g.fillStyle = '#f2deb0'; g.font = `700 24px ${FONT}`; g.fillText('HAPPY HOLIDAYS', cx, by + bh - 46, bw - 44);
}

function drawScrollIce(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  // Modern curling warm-gold ribbon scroll framing a glowing icy-white snowflake (Photo 2)
  const curve = (w: number, col: string) => {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + 110, y + 115);
    g.bezierCurveTo(x + 160, y + 32, x + 390, y + 36, x + 382, y + 195);
    g.bezierCurveTo(x + 375, y + 320, x + 150, y + 365, x + 145, y + 435);
    g.bezierCurveTo(x + 142, y + 485, x + 245, y + 485, x + 248, y + 425);
    g.stroke();
  };
  curve(24, '#242934'); curve(14, '#ffcf6b'); curve(6, '#fff3cf');
  // Inner icy-blue filament sweep
  g.strokeStyle = '#6ec8ff'; g.lineWidth = 8;
  g.beginPath();
  g.moveTo(x + 145, y + 118);
  g.bezierCurveTo(x + 220, y + 72, x + 345, y + 95, x + 340, y + 205);
  g.bezierCurveTo(x + 334, y + 290, x + 190, y + 340, x + 172, y + 410);
  g.stroke();
  // Sparkle dots along the icy trail
  for (let k = 0; k < 12; k++) {
    const t = k / 11;
    dot(g, x + 230 + Math.sin(t * 4.5) * 95, y + 95 + t * 280, 6, k % 2 ? '#c8eeff' : '#ffe8a0');
  }
  drawSnowflake(g, x + 215, y + 210, 96, '#8cd6ff', '#f0faff');
}

function drawPoleTree(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const cx = x + s / 2;
  // Flanking white glowing snowflakes
  for (const sx of [-152, 152]) {
    drawSnowflake(g, cx + sx, y + 122, 54, '#9cd8ff', '#f5fbff');
    drawSnowflake(g, cx + sx * 1.05, y + 232, 46, '#9cd8ff', '#f5fbff');
  }
  // Tiered glowing red & emerald Christmas tree outline
  const pts: [number, number][] = [
    [cx, y + 66], [cx + 58, y + 158], [cx + 32, y + 158], [cx + 96, y + 252], [cx + 56, y + 252],
    [cx + 136, y + 356], [cx + 84, y + 356], [cx + 162, y + 448], [cx - 162, y + 448],
    [cx - 84, y + 356], [cx - 136, y + 356], [cx - 56, y + 252], [cx - 96, y + 252], [cx - 32, y + 158], [cx - 58, y + 158],
  ];
  g.beginPath(); pts.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py))); g.closePath();
  g.fillStyle = '#184a2a'; g.fill();
  g.strokeStyle = '#ff3624'; g.lineWidth = 18; g.lineJoin = 'round'; g.stroke();
  g.strokeStyle = '#ffdd88'; g.lineWidth = 6; g.stroke();
  // Festive glowing LED bulbs across the tree interior
  for (let row = 0; row < 6; row++) {
    const ry = y + 140 + row * 54, span = 24 + row * 24;
    for (let k = -row; k <= row; k++) {
      const bx = cx + (row ? (k / row) * span : 0);
      dot(g, bx, ry, 9, (row + k) % 3 === 0 ? '#ffe066' : (row + k) % 2 === 0 ? '#ff3a28' : '#32ef72');
    }
  }
  dot(g, cx, y + 60, 22, '#fff0a0');
}

function drawWreathBow(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const cx = x + s / 2, cy = y + s / 2 + 24, rad = 160;
  // Lush pine wreath base + bright glowing emerald LED ring
  g.strokeStyle = '#153e22'; g.lineWidth = 68;
  g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#22c858'; g.lineWidth = 22;
  g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 20; k++) {
    const a = (k * Math.PI * 2) / 20;
    const rr = rad + (k % 2 ? 14 : -14);
    dot(g, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 9, k % 3 === 0 ? '#ffe285' : '#40ff7e');
  }
  // Big glowing crimson-red bow + hanging ribbon tails at the top
  const bx = cx, by = cy - rad + 8;
  g.fillStyle = '#c81c18'; g.strokeStyle = '#ff4436'; g.lineWidth = 10;
  for (const dir of [-1, 1]) {
    g.beginPath();
    g.moveTo(bx, by); g.quadraticCurveTo(bx + dir * 105, by - 78, bx + dir * 118, by - 4);
    g.quadraticCurveTo(bx + dir * 92, by + 44, bx, by + 12); g.closePath();
    g.fill(); g.stroke();
    // Ribbon tail
    g.beginPath(); g.moveTo(bx + dir * 12, by + 16); g.lineTo(bx + dir * 86, by + 115);
    g.lineTo(bx + dir * 48, by + 122); g.lineTo(bx + dir * 4, by + 26); g.closePath();
    g.fill(); g.stroke();
  }
  dot(g, bx, by + 6, 26, '#ff4838');
  dot(g, bx, by + 6, 12, '#ffd670');
}

function drawStarBurst(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const cx = x + s / 2, cy = y + s / 2;
  const poly = (outer: number, inner: number, col: string, stroke?: string, lw = 10) => {
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 === 0 ? outer : inner;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = col; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  };
  poly(212, 74, '#361414', '#ff3c26', 16);
  poly(165, 58, '#ff4428', '#ffde78', 10);
  poly(96, 38, '#ffe070', '#fff8d4', 6);
  dot(g, cx, cy, 24, '#ffffff');
}

function drawBellRed(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const cx = x + s / 2;
  // Classic retro glowing crimson Christmas bell outline (Photo 8)
  g.beginPath();
  g.moveTo(cx, y + 72);
  g.bezierCurveTo(cx + 115, y + 76, cx + 118, y + 255, cx + 178, y + 365);
  g.lineTo(cx - 178, y + 365);
  g.bezierCurveTo(cx - 118, y + 255, cx - 115, y + 76, cx, y + 72);
  g.closePath();
  g.fillStyle = '#401014'; g.fill();
  g.strokeStyle = '#ff3224'; g.lineWidth = 22; g.lineJoin = 'round'; g.stroke();
  g.strokeStyle = '#ff9888'; g.lineWidth = 7; g.stroke();
  // Clapper & top holly ring
  dot(g, cx, y + 404, 34, '#ffd25a');
  dot(g, cx, y + 404, 16, '#fff6cc');
  dot(g, cx, y + 66, 22, '#34e86c');
  dot(g, cx - 34, y + 82, 16, '#26d058');
  dot(g, cx + 34, y + 82, 16, '#26d058');
}

function drawMerryXmas(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  // Wide retro downtown illuminated street-bridge marquee (Photo 8)
  const bx = x + 18, by = y + 150, bw = s - 36, bh = 212;
  g.fillStyle = '#181c22'; g.fillRect(bx, by, bw, bh);
  g.strokeStyle = '#ffd566'; g.lineWidth = 12; g.strokeRect(bx + 10, by + 10, bw - 20, bh - 20);
  // Bulb border dots
  for (let i = 0; i < 12; i++) {
    const px = bx + 26 + (i / 11) * (bw - 52);
    dot(g, px, by + 26, 6, i % 2 ? '#ffe588' : '#ff4636');
    dot(g, px, by + bh - 26, 6, i % 2 ? '#34ef72' : '#ffe588');
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 84px ${FONT}`;
  g.fillStyle = '#ff3c2c'; g.fillText('MERRY', x + s * 0.30, by + bh / 2 + 4, bw * 0.44);
  g.fillStyle = '#2cf072'; g.fillText('XMAS', x + s * 0.72, by + bh / 2 + 4, bw * 0.42);
}

/** Builds the single 4×2 alpha-cutout LED motif & banner atlas for December street decorations. */
export function holidayMotifAtlas(): HolidayMotifAtlas {
  if (cached) return cached;
  if (typeof HTMLCanvasElement === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 220, 140, 255]), 1, 1);
    return (cached = { texture: tex, uvOf: () => [0, 0, 1, 1] });
  }
  const cols = 4, rows = 2, s = 512;
  const c = document.createElement('canvas');
  c.width = cols * s; c.height = rows * s;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);

  drawSnowflake(g, s * 0.5, s * 0.5, 206, '#ffcb62', '#fff6d4');
  drawBanner(g, s * 1, 0, s);
  drawScrollIce(g, s * 2, 0, s);
  drawPoleTree(g, s * 3, 0, s);
  drawWreathBow(g, 0, s, s);
  drawStarBurst(g, s * 1, s, s);
  drawBellRed(g, s * 2, s, s);
  drawMerryXmas(g, s * 3, s, s);

  const uvs: [number, number, number, number][] = [];
  for (let id = 0; id < 8; id++) {
    const col = id % cols, row = Math.floor(id / cols);
    const u0 = col / cols, du = 1 / cols, dv = 1 / rows, v0 = 1 - (row + 1) / rows;
    uvs.push([u0, v0, du, dv]);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cached = { texture: tex, uvOf: (id) => uvs[id] ?? uvs[0] };
  return cached;
}
