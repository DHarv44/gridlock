// High-resolution linear-light-calibrated canvas decal art for Batch 2B curbside props:
// 1. "Bayhaven Maritime Clipper" (1860-1970 Heritage Seal) U.S. MAIL mailbox side & front plates.
// 2. 3×2 Bayhaven Press newspaper & magazine kiosk front atlas (6 distinct parody publications).
import * as THREE from 'three';

const FONT = "'Bahnschrift', 'Arial Narrow', 'Segoe UI', sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const OFF_WHITE = '#e2ded5';
const MAIL_BLUE = '#1c3f7c';
const INK = '#181b20';

function rRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawArcText(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number, start: number, end: number, flip = false): void {
  const n = text.length;
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const a = start + (end - start) * t;
    g.save();
    g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2));
    g.fillText(text[i], 0, 0);
    g.restore();
  }
}

/** Draws the Bayhaven Maritime Clipper (1860-1970 Heritage Seal): tall-masted schooner under full sail
 *  inside a crisp double-ringed navy circular seal framed by U.S.P.S. / BAYHAVEN POSTAL SERVICE. */
function drawClipperSeal(g: CanvasRenderingContext2D, cx: number, cy: number, rad: number): void {
  // Parchment/ivory circular emblem backing + double navy heritage rings.
  g.fillStyle = OFF_WHITE;
  g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#142c58'; g.lineWidth = rad * 0.06;
  g.beginPath(); g.arc(cx, cy, rad * 0.94, 0, Math.PI * 2); g.stroke();
  g.lineWidth = rad * 0.025;
  g.beginPath(); g.arc(cx, cy, rad * 0.66, 0, Math.PI * 2); g.stroke();

  // Perimeter heritage seal lettering around the ring.
  g.fillStyle = '#142c58'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${Math.round(rad * 0.17)}px ${SERIF}`;
  drawArcText(g, 'U.S.P.S. • BAYHAVEN', cx, cy, rad * 0.80, -Math.PI * 0.86, -Math.PI * 0.14, false);
  g.font = `700 ${Math.round(rad * 0.145)}px ${SERIF}`;
  drawArcText(g, 'MARITIME MAIL • 1864', cx, cy, rad * 0.80, Math.PI * 0.84, Math.PI * 0.16, true);

  // Inner ocean waves & horizon inside the seal.
  g.save();
  g.beginPath(); g.arc(cx, cy, rad * 0.63, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#cfd8e4'; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  g.fillStyle = '#183668'; g.fillRect(cx - rad, cy + rad * 0.20, rad * 2, rad);
  // Crisp white wave crests
  g.strokeStyle = OFF_WHITE; g.lineWidth = rad * 0.03;
  for (const wy of [0.28, 0.40, 0.52]) {
    g.beginPath();
    for (let k = -3; k <= 3; k++) {
      const wx = cx + k * rad * 0.24;
      g.moveTo(wx - rad * 0.12, cy + rad * wy);
      g.quadraticCurveTo(wx, cy + rad * (wy - 0.06), wx + rad * 0.12, cy + rad * wy);
    }
    g.stroke();
  }

  // Tall-masted packet clipper / coastal schooner under full sail!
  g.fillStyle = '#13284f';
  g.beginPath();
  g.moveTo(cx - rad * 0.42, cy + rad * 0.12);
  g.lineTo(cx + rad * 0.46, cy + rad * 0.09);
  g.lineTo(cx + rad * 0.34, cy + rad * 0.24);
  g.lineTo(cx - rad * 0.34, cy + rad * 0.24);
  g.closePath(); g.fill();
  // Bowsprit + 2 tall masts + rigging
  g.strokeStyle = '#13284f'; g.lineWidth = rad * 0.032; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx + rad * 0.42, cy + rad * 0.10); g.lineTo(cx + rad * 0.58, cy - rad * 0.06);
  g.moveTo(cx - rad * 0.14, cy + rad * 0.12); g.lineTo(cx - rad * 0.14, cy - rad * 0.44);
  g.moveTo(cx + rad * 0.16, cy + rad * 0.12); g.lineTo(cx + rad * 0.16, cy - rad * 0.50);
  g.stroke();
  // Billowing full sails (aft gaff, main & fore square/jib sails)
  g.fillStyle = '#f4f0e6'; g.strokeStyle = '#13284f'; g.lineWidth = rad * 0.022;
  const sail = (pts: [number, number][]) => {
    g.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? g.moveTo(cx + px * rad, cy + py * rad) : g.lineTo(cx + px * rad, cy + py * rad)));
    g.closePath(); g.fill(); g.stroke();
  };
  sail([[-0.14, -0.36], [-0.42, -0.18], [-0.36, 0.08], [-0.14, 0.06]]);
  sail([[0.16, -0.44], [-0.10, -0.30], [-0.08, 0.05], [0.16, 0.05]]);
  sail([[0.16, -0.44], [0.44, -0.14], [0.36, 0.06], [0.16, 0.06]]);
  sail([[0.18, -0.42], [0.54, -0.05], [0.40, 0.04]]);
  // Red pennant fluttering at mainmast peak
  g.fillStyle = '#b8241e';
  g.beginPath(); g.moveTo(cx + rad * 0.16, cy - rad * 0.50); g.lineTo(cx + rad * 0.34, cy - rad * 0.46); g.lineTo(cx + rad * 0.16, cy - rad * 0.42); g.closePath(); g.fill();
  g.restore();
}

let sideCache: THREE.Texture | undefined;
let frontCache: THREE.Texture | undefined;

/** Side panel graphic for Bayhaven's USPS Blue Mailbox: U.S. MAIL + Maritime Clipper Heritage Seal. */
export function mailboxSideTexture(): THREE.Texture {
  if (sideCache) return sideCache;
  if (typeof HTMLCanvasElement === 'undefined') return (sideCache = new THREE.DataTexture(new Uint8Array([28, 63, 124, 255]), 1, 1));
  const w = 384, h = 384, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, w, h);
  g.fillStyle = OFF_WHITE; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 58px ${FONT}`; g.fillText('U.S. MAIL', w / 2, 56, w - 32);
  drawClipperSeal(g, w / 2, 232, 132);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return (sideCache = tex);
}

/** Front collection-door graphic for Bayhaven's USPS Blue Mailbox: schedule card + U.S. MAIL. */
export function mailboxFrontTexture(): THREE.Texture {
  if (frontCache) return frontCache;
  if (typeof HTMLCanvasElement === 'undefined') return (frontCache = new THREE.DataTexture(new Uint8Array([28, 63, 124, 255]), 1, 1));
  const w = 256, h = 256, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, w, h);
  // White pickup schedule card inside the red frame
  g.fillStyle = OFF_WHITE; rRect(g, 56, 22, 144, 92, 6); g.fill();
  g.fillStyle = MAIL_BLUE; g.fillRect(62, 28, 132, 24);
  g.fillStyle = OFF_WHITE; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 13px ${FONT}`; g.fillText('LAST COLLECTION', 128, 40);
  g.fillStyle = INK; g.font = `800 18px ${FONT}`; g.fillText('MON-FRI  5:00 PM', 128, 72);
  g.font = `700 14px ${FONT}`; g.fillText('SAT 12:00 PM • BAYHAVEN', 128, 96, 124);
  // Bold stenciled U.S. MAIL below the card frame
  g.fillStyle = OFF_WHITE; g.font = `800 48px ${FONT}`; g.fillText('U.S. MAIL', 128, 184, 224);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return (frontCache = tex);
}

export interface NewsKioskAtlas {
  texture: THREE.Texture;
  uvOf: (paperIdx: number) => [number, number, number, number];
}

export const NEWS_PAPERS: readonly { color: string; header: string; title: string; sub: string; bg: string; fg: string; accent: string; headline: string }[] = [
  { color: '#b8261d', header: '25¢ DAILY', title: 'BAYHAVEN BUGLE', sub: 'ALL THE NEWS ON THE BAY', bg: '#b8261d', fg: '#f2eee6', accent: '#1e2228', headline: 'CITY LIGHTS UP!' },
  { color: '#22252a', header: 'FREE', title: 'the SHALLOT', sub: 'YOUR BAY. YOUR PAPER.', bg: '#e6e2d8', fg: '#161a1d', accent: '#238c42', headline: 'GULL WINS VOTE' },
  { color: '#d84c1c', header: 'FREE DAILY', title: 'metro BAY', sub: 'BAYHAVEN COMMUTER EDITION', bg: '#20242a', fg: '#f4f0e8', accent: '#e05220', headline: 'L-TRAIN ON TIME' },
  { color: '#d9a32a', header: 'FREE', title: 'DAILY GULL', sub: 'BAYHAVEN STREET WEEKLY', bg: '#e6b42e', fg: '#181a1e', accent: '#181a1e', headline: 'PIER 9 SPECIAL' },
  { color: '#246638', header: 'FREE', title: 'BAYHAVEN JOBS', sub: 'WORK • APTS • CLASSIFIEDS', bg: '#1e5830', fg: '#f0ece4', accent: '#d9b842', headline: 'NOW HIRING!' },
  { color: '#1f4f8f', header: 'FREE GUIDE', title: 'SELLOW WEEKLY', sub: 'HOMES • CONDOS • BUY ON SELLOW', bg: '#e8e4dc', fg: '#163564', accent: '#b8261d', headline: 'NEW LISTINGS' },
];

let newsCache: NewsKioskAtlas | undefined;

/** Builds the 3×2 Bayhaven Press front-face atlas (header + front-page paper window + brand nameplate). */
export function newsKioskAtlas(): NewsKioskAtlas {
  if (newsCache) return newsCache;
  if (typeof HTMLCanvasElement === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([184, 38, 29, 255]), 1, 1);
    return (newsCache = { texture: tex, uvOf: () => [0, 0, 1, 1] });
  }
  const cols = 3, rows = 2, cw = 340, ch = 512;
  const c = document.createElement('canvas');
  c.width = cols * cw; c.height = rows * ch;
  const g = c.getContext('2d')!;

  const uvs: [number, number, number, number][] = [];
  NEWS_PAPERS.forEach((p, idx) => {
    const col = idx % cols, row = Math.floor(idx / cols);
    const x = col * cw, y = row * ch;
    // Top colored header strip ("FREE" / "25¢ DAILY")
    g.fillStyle = p.color; g.fillRect(x, y, cw, ch);
    g.fillStyle = p.color === '#d9a32a' ? INK : OFF_WHITE;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 34px ${FONT}`; g.fillText(p.header, x + cw / 2, y + 32, cw - 36);

    // Recessed newspaper window showing crisp folded front page behind subtle glass sheen.
    g.fillStyle = '#181c22'; rRect(g, x + 22, y + 60, cw - 44, 232, 8); g.fill();
    g.fillStyle = '#e5e0d4'; g.fillRect(x + 36, y + 74, cw - 72, 204);
    // Newspaper masthead, bold headline, photo & text columns
    g.fillStyle = p.accent; g.fillRect(x + 44, y + 82, cw - 88, 34);
    g.fillStyle = '#f4f0e8'; g.font = `800 20px ${SERIF}`; g.fillText(p.title, x + cw / 2, y + 100, cw - 96);
    g.fillStyle = INK; g.font = `900 26px ${FONT}`; g.fillText(p.headline, x + cw / 2, y + 136, cw - 92);
    g.fillStyle = '#4a5562'; g.fillRect(x + 46, y + 154, 114, 78);
    g.fillStyle = '#7c8690'; g.fillRect(x + 54, y + 162, 98, 44);
    g.fillStyle = '#383d44';
    for (let r = 0; r < 6; r++) g.fillRect(x + 170, y + 156 + r * 13, cw - 224, 6);
    for (let r = 0; r < 2; r++) g.fillRect(x + 46, y + 242 + r * 14, cw - 92, 6);
    // Subtle diagonal glass highlight across the window
    const sheen = g.createLinearGradient(x + 22, y + 60, x + cw - 22, y + 292);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(10,16,24,0.18)');
    g.fillStyle = sheen; g.fillRect(x + 22, y + 60, cw - 44, 232);

    // Bold lower publication nameplate (Photo 3 & 4 look!)
    g.fillStyle = p.bg; rRect(g, x + 22, y + 320, cw - 44, 166, 10); g.fill();
    g.strokeStyle = p.accent; g.lineWidth = 6; g.stroke();
    g.fillStyle = p.accent; g.fillRect(x + 28, y + 326, cw - 56, 30);
    g.fillStyle = '#f2eee6'; g.font = `700 15px ${FONT}`; g.fillText(p.sub, x + cw / 2, y + 342, cw - 68);
    g.fillStyle = p.fg; g.font = `900 42px ${FONT}`; g.fillText(p.title, x + cw / 2, y + 414, cw - 64);
    g.fillStyle = p.accent; g.fillRect(x + 48, y + 452, cw - 96, 8);

    const u0 = x / c.width, du = cw / c.width, dv = ch / c.height, v0 = 1 - (y + ch) / c.height;
    uvs.push([u0, v0, du, dv]);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return (newsCache = { texture: tex, uvOf: (i) => uvs[i % uvs.length] });
}
