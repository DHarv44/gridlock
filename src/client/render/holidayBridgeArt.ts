// High-resolution 2×3 (2048×2048, each tile 1024×682) AAA alpha-cutout over-street holiday
// light-bridge atlas (December only):
// 0: Warm-Gold Cascading Curtain Swag (arched golden icicle curtain)
// 1: Ice-Blue & Violet Starburst Lattice Arch
// 2: Santa, Golden Sleigh-Ribbon, Snowflakes & Jingle Bells Truss
// 3: Emerald Leaping Reindeer, Crimson Snowflakes & Two-Tone Ornaments
// 4: Cheerful Snowman, Sparkling Crimson Ribbon & Golden Stars
// 5: Cool-White Star-Curtain & Giant Golden Snowflakes Cascade
import * as THREE from 'three';

export type HolidayBridgeId = 0 | 1 | 2 | 3 | 4 | 5;

export interface HolidayBridgeAtlas {
  texture: THREE.Texture;
  uvOf: (id: HolidayBridgeId) => [number, number, number, number];
}

let cached: HolidayBridgeAtlas | undefined;

const dot = (g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
};

function starPoly(g: CanvasRenderingContext2D, cx: number, cy: number, rOut: number, rIn: number, pts: number, fill: string, stroke?: string, lw = 4): void {
  g.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = (i * Math.PI) / pts - Math.PI / 2, r = i % 2 === 0 ? rOut : rIn;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

function flake(g: CanvasRenderingContext2D, cx: number, cy: number, rad: number, main: string, core: string): void {
  for (const [lw, col] of [[Math.max(4, rad * 0.14), '#1f2228'], [Math.max(2.6, rad * 0.09), main], [Math.max(1.4, rad * 0.045), core]] as const) {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + ca * rad, cy + sa * rad); g.stroke();
      for (const f of [0.48, 0.76]) {
        const bx = cx + ca * rad * f, by = cy + sa * rad * f, br = rad * (f < 0.6 ? 0.28 : 0.18);
        for (const s of [-0.62, 0.62]) {
          g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + s) * br, by + Math.sin(a + s) * br); g.stroke();
        }
      }
    }
  }
  dot(g, cx, cy, Math.max(3, rad * 0.1), core);
}

function trussFrame(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, glow: string): void {
  const topY = (t: number) => y + 108 - Math.sin(t * Math.PI) * 58;
  const botY = (t: number) => y + h - 98 - Math.sin(t * Math.PI) * 62;
  // Subtle dark wire-frame backing + bright glowing top & bottom arch rails + vertical lattice struts
  for (const [lw, c] of [[10, '#20242c'], [4.5, col], [2, glow]] as const) {
    g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 24; i++) { const t = i / 24; i === 0 ? g.moveTo(x + 24 + t * (w - 48), topY(t)) : g.lineTo(x + 24 + t * (w - 48), topY(t)); }
    g.stroke();
    g.beginPath();
    for (let i = 0; i <= 24; i++) { const t = i / 24; i === 0 ? g.moveTo(x + 24 + t * (w - 48), botY(t)) : g.lineTo(x + 24 + t * (w - 48), botY(t)); }
    g.stroke();
  }
  g.strokeStyle = 'rgba(210, 215, 224, 0.45)'; g.lineWidth = 3;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, px = x + 24 + t * (w - 48);
    g.beginPath(); g.moveTo(px, topY(t)); g.lineTo(px, botY(t)); g.stroke();
  }
}

function icicleCurtain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cols: string[], topFn: (t: number) => number, botFn: (t: number) => number, count = 78): void {
  for (let i = 0; i <= count; i++) {
    const t = i / count, px = x + 28 + t * (w - 56);
    const y0 = topFn(t), y1 = botFn(t);
    g.strokeStyle = 'rgba(255, 245, 220, 0.25)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(px, y0); g.lineTo(px, y1); g.stroke();
    const drops = Math.max(4, Math.floor((y1 - y0) / 22));
    for (let j = 0; j <= drops; j++) {
      const py = y0 + (j / drops) * (y1 - y0) + ((i * 7 + j * 13) % 7) - 3;
      const col = cols[(i + j) % cols.length];
      dot(g, px, py, j % 3 === 0 ? 5.2 : 3.6, col);
    }
  }
}

/** 0: Warm-Gold Cascading Curtain Swag (Photo 4) */
function drawGoldCurtain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const topFn = (t: number) => y + 115 - Math.abs(Math.sin(t * Math.PI * 3)) * 54;
  const botFn = (t: number) => y + h - 135 - Math.sin(t * Math.PI) * 55 + Math.sin(t * 29) * 28;
  icicleCurtain(g, x, y, w, h, ['#ffe6a3', '#ffcf6e', '#fff8de'], topFn, botFn, 92);
  for (const [lw, col] of [[14, '#261e12'], [8, '#ffd478'], [3.5, '#fff6d8']] as const) {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    for (const dy of [0, 22]) {
      g.beginPath();
      for (let i = 0; i <= 48; i++) { const t = i / 48; i === 0 ? g.moveTo(x + 24 + t * (w - 48), topFn(t) + dy) : g.lineTo(x + 24 + t * (w - 48), topFn(t) + dy); }
      g.stroke();
    }
  }
  for (const fx of [0.16, 0.5, 0.84]) flake(g, x + w * fx, y + h * 0.44, 58, '#ffd272', '#fff7dc');
}

/** 1: Ice-Blue & Royal-Violet Starburst Lattice Arch (Photo 5) */
function drawStarburstArch(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const archY = (t: number) => y + h * 0.62 - Math.sin(t * Math.PI) * 225;
  for (const [lw, col] of [[16, '#1a2033'], [8, '#7ccaff'], [3.5, '#f0f8ff']] as const) {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 32; i++) { const t = i / 32; i === 0 ? g.moveTo(x + 26 + t * (w - 52), archY(t)) : g.lineTo(x + 26 + t * (w - 52), archY(t)); }
    g.stroke();
  }
  // Curling frost branches + alternating violet & glowing icy-white 8-point starbursts
  for (let i = 0; i <= 10; i++) {
    const t = 0.05 + (i / 10) * 0.9, px = x + 26 + t * (w - 52), py = archY(t);
    const big = i === 5 || i === 1 || i === 9;
    const up = i % 2 === 0 ? -48 : 54;
    g.strokeStyle = '#6ec0ff'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 22, py + up * 0.6, px + (i < 5 ? -28 : 28), py + up); g.stroke();
    if (big) {
      starPoly(g, px, py, i === 5 ? 92 : 68, i === 5 ? 30 : 22, 8, '#302050', '#c880ff', 7);
      starPoly(g, px, py, i === 5 ? 68 : 48, i === 5 ? 20 : 14, 8, '#e8f6ff', '#ffffff', 3);
    } else {
      starPoly(g, px, py + up * 0.85, 42, 16, 5, '#461e6e', '#d678ff', 6);
      starPoly(g, px, py + up * 0.85, 22, 8, 5, '#eef8ff');
    }
    dot(g, px + 26, py - 24, 6, '#90d8ff');
    dot(g, px - 24, py + 32, 5, '#e8a8ff');
  }
}

/** 2: Santa, Golden Sleigh-Ribbon, Snowflakes & Jingle Bells Truss (Photos 9 & 10) */
function drawSantaBells(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const topY = (t: number) => y + 108 - Math.sin(t * Math.PI) * 58;
  const botY = (t: number) => y + h - 115 - Math.sin(t * Math.PI) * 62;
  icicleCurtain(g, x, y, w, h, ['#ffe49e', '#ffc860', '#fff6dc'], topY, botY, 72);
  trussFrame(g, x, y, w, h, '#e8d8b0', '#fff6dd');
  // Flowing golden stardust ribbon sweeping across the entire truss
  const rib = (lw: number, col: string) => {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + 48, y + h - 165);
    g.bezierCurveTo(x + w * 0.25, y + h - 255, x + w * 0.42, y + h - 105, x + w * 0.62, y + h - 235);
    g.bezierCurveTo(x + w * 0.78, y + h - 325, x + w * 0.88, y + h - 120, x + w - 52, y + h - 190);
    g.stroke();
  };
  rib(26, '#362210'); rib(16, '#ffd262'); rib(6, '#fff7dc');
  // Cheerful glowing Santa Claus waving (left-center)
  const sx = x + w * 0.34, sy = y + h * 0.48;
  // Red coat + waving arm
  g.fillStyle = '#c81c1c'; g.strokeStyle = '#ff4438'; g.lineWidth = 7;
  g.beginPath(); g.arc(sx, sy + 52, 76, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(sx + 56, sy + 28); g.quadraticCurveTo(sx + 112, sy - 6, sx + 120, sy - 46); g.lineWidth = 34; g.strokeStyle = '#d42020'; g.stroke();
  dot(g, sx + 122, sy - 54, 20, '#fff2d8');
  // Fluffy white beard + face + red Santa hat
  dot(g, sx, sy + 18, 56, '#f4f0e8');
  dot(g, sx, sy - 16, 36, '#ffdcb8');
  dot(g, sx - 13, sy - 22, 4.5, '#201818'); dot(g, sx + 13, sy - 22, 4.5, '#201818'); dot(g, sx, sy - 10, 7, '#ff6858');
  g.fillStyle = '#d82020'; g.beginPath(); g.moveTo(sx - 44, sy - 38); g.quadraticCurveTo(sx - 12, sy - 118, sx + 56, sy - 68); g.lineTo(sx + 44, sy - 38); g.closePath(); g.fill();
  g.fillStyle = '#fff6e8'; g.fillRect(sx - 48, sy - 46, 96, 18); dot(g, sx + 60, sy - 66, 14, '#fff6e8');
  // Twin glowing golden bells + red bow (right side)
  const bx = x + w * 0.78, by = y + h * 0.5;
  for (const [ox, ang] of [[-46, -0.25], [46, 0.25]] as const) {
    g.save(); g.translate(bx + ox, by); g.rotate(ang);
    g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(44, -46, 48, 22, 66, 62); g.lineTo(-66, 62); g.bezierCurveTo(-48, 22, -44, -46, 0, -56); g.closePath();
    g.fillStyle = '#5c3c10'; g.fill(); g.strokeStyle = '#ffcf58'; g.lineWidth = 10; g.stroke();
    dot(g, 0, 74, 14, '#fff2b0'); g.restore();
  }
  g.fillStyle = '#d41c1c'; g.strokeStyle = '#ff5442'; g.lineWidth = 6;
  for (const d of [-1, 1]) { g.beginPath(); g.ellipse(bx + d * 36, by - 72, 34, 18, d * 0.35, 0, Math.PI * 2); g.fill(); g.stroke(); }
  dot(g, bx, by - 68, 16, '#ffd260');
  // Snowflakes & red baubles
  flake(g, x + w * 0.12, y + h * 0.42, 62, '#ffe082', '#fff8de');
  flake(g, x + w * 0.57, y + h * 0.35, 56, '#90daff', '#f4fbff');
  flake(g, x + w * 0.91, y + h * 0.40, 48, '#ffe082', '#fff8de');
}

/** 3: Emerald Leaping Reindeer, Crimson Snowflakes & Two-Tone Ornaments (Photo 11) */
function drawReindeerBaubles(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const topY = (t: number) => y + 108 - Math.sin(t * Math.PI) * 58;
  const botY = (t: number) => y + h - 108 - Math.sin(t * Math.PI) * 58;
  icicleCurtain(g, x, y, w, h, ['#ff3a2c', '#2ce86e', '#ff6454'], topY, botY, 64);
  trussFrame(g, x, y, w, h, '#ff3c2e', '#38f078');
  // Twin glowing emerald leaping reindeer facing inward
  for (const [rx, dir] of [[x + w * 0.18, 1], [x + w * 0.82, -1]] as const) {
    g.save(); g.translate(rx, y + h * 0.56); g.scale(dir, 1);
    g.fillStyle = '#0e3c1e'; g.strokeStyle = '#32f274'; g.lineWidth = 10; g.lineCap = 'round'; g.lineJoin = 'round';
    // Body + neck + head + leaping legs + branching antlers
    g.beginPath();
    g.ellipse(0, 12, 64, 30, -0.15, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(42, -4); g.lineTo(74, -64); g.lineTo(104, -56); g.lineTo(72, -32); g.stroke();
    g.beginPath();
    g.moveTo(-48, 32); g.lineTo(-96, 86); g.moveTo(-26, 36); g.lineTo(-64, 96);
    g.moveTo(36, 26); g.lineTo(86, 72); g.moveTo(52, 18); g.lineTo(94, 48);
    g.moveTo(68, -68); g.lineTo(54, -124); g.moveTo(60, -96); g.lineTo(36, -112); g.moveTo(62, -104); g.lineTo(80, -122);
    g.stroke();
    for (let k = -3; k <= 3; k++) dot(g, k * 16, 10 - k * 2, 4.5, '#b8ffd0');
    g.restore();
  }
  // Three glowing red-and-green two-tone Christmas baubles hanging in the middle
  for (const [bx, by, br] of [[x + w * 0.42, y + h * 0.54, 42], [x + w * 0.50, y + h * 0.42, 48], [x + w * 0.58, y + h * 0.54, 42]] as const) {
    g.strokeStyle = '#ffda78'; g.lineWidth = 4; g.beginPath(); g.moveTo(bx, y + 72); g.lineTo(bx, by - br); g.stroke();
    g.fillStyle = '#e02420'; g.beginPath(); g.arc(bx, by, br, Math.PI, 0); g.fill();
    g.fillStyle = '#1cd85c'; g.beginPath(); g.arc(bx, by, br, 0, Math.PI); g.fill();
    g.strokeStyle = '#ffea98'; g.lineWidth = 6; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffd060'; g.fillRect(bx - 12, by - br - 12, 24, 14);
  }
  flake(g, x + w * 0.34, y + h * 0.32, 54, '#ff4232', '#ffd8d0');
  flake(g, x + w * 0.66, y + h * 0.32, 54, '#ff4232', '#ffd8d0');
  flake(g, x + w * 0.08, y + h * 0.30, 40, '#36ee78', '#d4ffe2');
  flake(g, x + w * 0.92, y + h * 0.30, 40, '#36ee78', '#d4ffe2');
}

/** 4: Cheerful Snowman, Sparkling Crimson Ribbon & Golden Stars (Photo 12) */
function drawSnowmanRibbon(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  // Double-braided sparkling crimson velvet & warm-gold light ribbon sweeping across the avenue
  const ribbon = (dy: number, lw: number, col: string) => {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + 42, y + h * 0.56 + dy);
    g.bezierCurveTo(x + w * 0.28, y + h * 0.24 + dy, x + w * 0.44, y + h * 0.72 + dy, x + w * 0.68, y + h * 0.42 + dy);
    g.bezierCurveTo(x + w * 0.84, y + h * 0.24 + dy, x + w * 0.92, y + h * 0.58 + dy, x + w - 42, y + h * 0.44 + dy);
    g.stroke();
  };
  ribbon(0, 56, '#7a1014'); ribbon(0, 42, '#c81c22'); ribbon(-22, 7, '#ffda78'); ribbon(22, 7, '#ffda78');
  for (let i = 0; i < 40; i++) {
    const t = i / 39, px = x + 48 + t * (w - 96), py = y + h * 0.48 + Math.sin(t * Math.PI * 3) * 62;
    dot(g, px, py, i % 3 === 0 ? 5.5 : 3.5, i % 2 === 0 ? '#ffe89e' : '#ff6858');
  }
  // Glowing top-hatted Snowman on left
  const mx = x + w * 0.19, my = y + h * 0.46;
  g.fillStyle = '#382a18'; g.strokeStyle = '#ffdf88'; g.lineWidth = 9;
  g.beginPath(); g.arc(mx, my + 58, 66, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.arc(mx, my - 34, 44, 0, Math.PI * 2); g.fill(); g.stroke();
  // Stick arms + red scarf + top hat + happy face
  g.strokeStyle = '#ffd270'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(mx - 42, my + 24); g.lineTo(mx - 92, my - 18); g.moveTo(mx + 42, my + 24); g.lineTo(mx + 92, my - 18); g.stroke();
  g.fillStyle = '#d82020'; g.fillRect(mx - 36, my + 2, 72, 18); g.fillRect(mx + 14, my + 12, 22, 46);
  g.fillStyle = '#d42020'; g.strokeStyle = '#ffdc88'; g.lineWidth = 5;
  g.fillRect(mx - 44, my - 80, 88, 12); g.fillRect(mx - 30, my - 134, 60, 56); g.strokeRect(mx - 30, my - 134, 60, 56);
  dot(g, mx - 14, my - 42, 5, '#fff4cc'); dot(g, mx + 14, my - 42, 5, '#fff4cc'); dot(g, mx, my - 30, 6, '#ff6a28');
  // Giant golden snowflake on right + hanging twinkling stars
  flake(g, x + w * 0.80, y + h * 0.42, 92, '#ffd46a', '#fff8df');
  for (const [sx, sy, sr] of [[0.38, 0.28, 32], [0.49, 0.56, 38], [0.60, 0.30, 30], [0.67, 0.58, 34], [0.92, 0.46, 26]] as const) {
    starPoly(g, x + w * sx, y + h * sy, sr, sr * 0.38, 4, '#ffe898', '#ffffff', 3);
  }
}

/** 5: London Star-Curtain & Giant Golden Snowflakes Cascade (Photos 3 & 6) */
function drawStarCurtain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const topFn = (t: number) => y + 84 + Math.sin(t * Math.PI) * 32;
  const botFn = (t: number) => y + h - 104 - Math.sin(t * Math.PI) * 76 + ((Math.round(t * 60) * 19) % 42);
  icicleCurtain(g, x, y, w, h, ['#d4eeff', '#ffffff', '#9cd4ff'], topFn, botFn, 96);
  // Scattered glowing warm-gold 5-point hanging stars across the entire icicle curtain
  for (let i = 0; i < 24; i++) {
    const t = 0.06 + (i / 23) * 0.88;
    const sx = x + 28 + t * (w - 56), sy = y + 175 + ((i * 73) % 210);
    starPoly(g, sx, sy, i % 3 === 0 ? 30 : 22, i % 3 === 0 ? 12 : 9, 5, '#ffda74', '#fff8dc', 3);
  }
  flake(g, x + w * 0.14, y + h * 0.44, 86, '#ffd268', '#fff8dd');
  flake(g, x + w * 0.86, y + h * 0.44, 86, '#ffd268', '#fff8dd');
}

/** Builds the single 2×3 high-res AAA full-span over-street holiday bridge atlas. */
export function holidayBridgeAtlas(): HolidayBridgeAtlas {
  if (cached) return cached;
  if (typeof HTMLCanvasElement === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 224, 150, 255]), 1, 1);
    return (cached = { texture: tex, uvOf: () => [0, 0, 1, 1] });
  }
  const cols = 2, cw = 1024, ch = 682;
  const c = document.createElement('canvas');
  c.width = cols * cw; c.height = 2048;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);

  drawGoldCurtain(g, 0, 0, cw, ch);
  drawStarburstArch(g, cw, 0, cw, ch);
  drawSantaBells(g, 0, ch, cw, ch);
  drawReindeerBaubles(g, cw, ch, cw, ch);
  drawSnowmanRibbon(g, 0, ch * 2, cw, ch);
  drawStarCurtain(g, cw, ch * 2, cw, ch);

  const uvs: [number, number, number, number][] = [];
  for (let id = 0; id < 6; id++) {
    const col = id % cols, row = Math.floor(id / cols);
    const u0 = col / cols, du = 1 / cols;
    const dv = ch / c.height, v0 = 1 - ((row + 1) * ch) / c.height;
    uvs.push([u0, v0, du, dv]);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cached = { texture: tex, uvOf: (id) => uvs[id] ?? uvs[0] };
  return cached;
}
