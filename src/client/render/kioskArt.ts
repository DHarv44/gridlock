// High-resolution linear-light-calibrated canvas textures for Batch 2C street structures & kiosks:
// 1. Commercial alley dumpster hauler/caution decal (Bayhaven Waste).
// 2. Bayhaven Transit coastal-teal bus shelter roof branding & backlit route/ad lightbox panels.
// 3. Curbside payphone canopy fascia, top-down handset sign & stainless keypad faceplate.
// 4. Sidewalk bank ATM emerald-green header, glowing Bayhaven Trust screen & tactile PIN pad.
import * as THREE from 'three';
import { handset } from '../hud/phoneIcon';

const FONT = "'Bahnschrift', 'Arial Narrow', 'Segoe UI', sans-serif";
const OFF_WHITE = '#e4e0d8';
const TEAL = '#1a6e70';
const TEAL_DARK = '#124e52';
const NAVY = '#1b2833';
const PHONE_BLUE = '#1a4c96';
const ATM_GREEN = '#197349';

function rRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof HTMLCanvasElement === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

function finishTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function fallbackTex(r: number, g: number, b: number): THREE.DataTexture {
  return new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
}

/** Crisp front-view bus icon matching Bayhaven Transit road signs (roadSignArt.ts). */
function drawBusIcon(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, fg: string, bg: string): void {
  g.fillStyle = fg; rRect(g, cx - s * 0.48, cy - s * 0.46, s * 0.96, s * 0.84, s * 0.14); g.fill();
  g.fillStyle = bg; rRect(g, cx - s * 0.37, cy - s * 0.28, s * 0.74, s * 0.34, s * 0.06); g.fill();
  g.fillRect(cx - s * 0.24, cy - s * 0.39, s * 0.48, s * 0.065);
  for (const hx of [-0.30, 0.30]) {
    g.beginPath(); g.arc(cx + hx * s, cy + s * 0.22, s * 0.075, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = fg;
  g.fillRect(cx - s * 0.38, cy + s * 0.36, s * 0.16, s * 0.12);
  g.fillRect(cx + s * 0.22, cy + s * 0.36, s * 0.16, s * 0.12);
}

const cache = new Map<string, THREE.Texture>();
function cached(key: string, rgb: [number, number, number], w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const pair = makeCanvas(w, h);
  if (!pair) { const t = fallbackTex(...rgb); cache.set(key, t); return t; }
  draw(pair[1], w, h);
  const t = finishTex(pair[0]);
  cache.set(key, t);
  return t;
}

/** Commercial yellow/black Bayhaven Waste hauler & caution decal for alley dumpsters. */
export function dumpsterDecalTexture(): THREE.Texture {
  return cached('dumpster', [216, 178, 38], 384, 192, (g, w, h) => {
    g.fillStyle = '#d8b226'; rRect(g, 6, 6, w - 12, h - 12, 10); g.fill();
    g.strokeStyle = '#1b1d20'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#1b1d20'; g.fillRect(14, 14, w - 28, 46);
    g.fillStyle = '#e8d058'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 30px ${FONT}`; g.fillText('BAYHAVEN WASTE', w / 2, 38);
    g.fillStyle = '#1b1d20'; g.font = `900 22px ${FONT}`;
    g.fillText('CAUTION • NO PARKING', w / 2, 90);
    g.font = `700 17px ${FONT}`;
    g.fillText('DO NOT PLAY IN OR AROUND CONTAINER', w / 2, 122, w - 42);
    g.fillStyle = '#8a241b'; g.font = `800 20px ${FONT}`;
    g.fillText('COMMERCIAL HAULING • 555-0194', w / 2, 156, w - 42);
  });
}

/** Top-down roof branding for Bayhaven Transit bus shelters (coastal-teal border & crisp bus icon). */
export function busShelterRoofTexture(): THREE.Texture {
  return cached('shelterRoof', [26, 110, 112], 512, 256, (g, w, h) => {
    g.fillStyle = '#cfd4d9'; g.fillRect(0, 0, w, h);
    // Bold coastal-teal perimeter fascia border readable from 44 m top-down!
    g.fillStyle = TEAL;
    g.fillRect(0, 0, w, 36); g.fillRect(0, h - 36, w, 36);
    g.fillRect(0, 0, 28, h); g.fillRect(w - 28, 0, 28, h);
    g.strokeStyle = OFF_WHITE; g.lineWidth = 4; g.strokeRect(32, 40, w - 64, h - 80);
    // Subtle roof panel seams
    g.strokeStyle = 'rgba(27,40,51,0.16)'; g.lineWidth = 3;
    for (const sx of [170, 342]) { g.beginPath(); g.moveTo(sx, 40); g.lineTo(sx, h - 40); g.stroke(); }
    // Centered Bayhaven Transit coastal-teal roof badge
    g.fillStyle = TEAL; rRect(g, 82, 68, 348, 120, 14); g.fill();
    drawBusIcon(g, 146, 128, 72, OFF_WHITE, TEAL);
    g.fillStyle = OFF_WHITE; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `900 44px ${FONT}`; g.fillText('BAYHAVEN', 202, 108);
    g.font = `800 36px ${FONT}`; g.fillText('TRANSIT', 204, 152);
  });
}

/** Backlit Bayhaven Transit shelter lightbox cabinet (outer route ad or inner system timetable). */
export function busShelterPanelTexture(side: 'outer' | 'inner'): THREE.Texture {
  return cached(`shelter_${side}`, [26, 110, 112], 384, 576, (g, w, h) => {
    g.fillStyle = OFF_WHITE; g.fillRect(0, 0, w, h);
    // Coastal-teal header band + emblem
    g.fillStyle = TEAL; g.fillRect(0, 0, w, 124);
    g.fillStyle = TEAL_DARK; g.fillRect(0, 112, w, 12);
    drawBusIcon(g, 64, 58, 66, OFF_WHITE, TEAL);
    g.fillStyle = OFF_WHITE; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `900 38px ${FONT}`; g.fillText('BAYHAVEN', 112, 44);
    g.font = `800 30px ${FONT}`; g.fillText('TRANSIT', 112, 84);
    if (side === 'outer') {
      // Stylized coastal Bayhaven Feeder Loop + L-Train route map graphic!
      g.fillStyle = '#c8dce2'; rRect(g, 22, 144, w - 44, 248, 12); g.fill();
      g.fillStyle = '#92bcc7'; g.fillRect(22, 322, w - 44, 70); // Bay shoreline water
      // L-Train orange spine & Coastal Teal Bus Feeder loop
      g.strokeStyle = '#d46b24'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(222, 158); g.lineTo(222, 368); g.stroke();
      g.strokeStyle = TEAL; g.lineWidth = 10; g.lineJoin = 'round';
      g.strokeRect(66, 206, 246, 84);
      // Crisp station transfer dots
      for (const [sx, sy, big] of [[66, 206, 0], [148, 206, 0], [222, 206, 1], [312, 206, 0], [222, 290, 1], [116, 290, 0]]) {
        g.fillStyle = OFF_WHITE; g.beginPath(); g.arc(sx, sy, big ? 11 : 7, 0, Math.PI * 2); g.fill();
        g.strokeStyle = NAVY; g.lineWidth = 4; g.stroke();
      }
      g.fillStyle = NAVY; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 36px ${FONT}`; g.fillText('RIDE THE BAY', w / 2, 434);
      g.fillStyle = TEAL; g.font = `800 22px ${FONT}`; g.fillText('FEEDER LOOP • L-TRAIN TRANSFER', w / 2, 472, w - 44);
      g.fillStyle = NAVY; rRect(g, 32, 500, w - 64, 52, 8); g.fill();
      g.fillStyle = OFF_WHITE; g.font = `800 22px ${FONT}`; g.fillText('EXACT FARE $2.00  •  EVERY 10 MIN', w / 2, 526, w - 84);
    } else {
      // Inner rider timetable & route legend
      g.fillStyle = NAVY; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 28px ${FONT}`; g.fillText('SYSTEM SCHEDULE & ROUTES', w / 2, 160);
      const rows = [
        ['12', 'COASTAL FEEDER LOOP', '10 MIN', TEAL],
        ['L1', 'MARKET ST ELEVATED', '6 MIN', '#c85a1c'],
        ['4', 'BAYFRONT & PIER 9', '15 MIN', '#265c8a'],
        ['8', 'NORTHGATE EXPRESS', '12 MIN', '#2b7044'],
      ] as const;
      rows.forEach(([num, name, freq, col], i) => {
        const y = 200 + i * 74;
        g.fillStyle = '#d4d8dc'; rRect(g, 24, y, w - 48, 60, 8); g.fill();
        g.fillStyle = col; rRect(g, 32, y + 8, 56, 44, 6); g.fill();
        g.fillStyle = OFF_WHITE; g.textAlign = 'center'; g.font = `900 26px ${FONT}`; g.fillText(num, 60, y + 32);
        g.fillStyle = NAVY; g.textAlign = 'left'; g.font = `800 20px ${FONT}`; g.fillText(name, 102, y + 24, 188);
        g.fillStyle = '#4c5760'; g.font = `700 16px ${FONT}`; g.fillText(`HEADWAY: ${freq}`, 102, y + 46);
      });
      g.fillStyle = TEAL; g.fillRect(24, 514, w - 48, 42);
      g.fillStyle = OFF_WHITE; g.textAlign = 'center'; g.font = `800 20px ${FONT}`;
      g.fillText('BAYHAVEN TRANSIT AUTHORITY', w / 2, 536);
    }
  });
}

/** Top-down payphone canopy sign: crisp Payphone Blue + white handset + PHONE text. */
export function phoneTopTexture(): THREE.Texture {
  return cached('phoneTop', [26, 76, 150], 256, 384, (g, w, h) => {
    g.fillStyle = PHONE_BLUE; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(240,244,248,0.82)'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
    handset(g, w / 2, 162, 82, '#f2f4f7');
    g.fillStyle = '#f2f4f7'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 58px ${FONT}`; g.fillText('PHONE', w / 2, 308);
  });
}

/** Illuminated vertical payphone canopy fascia strip. */
export function phoneFasciaTexture(): THREE.Texture {
  return cached('phoneFascia', [26, 76, 150], 512, 128, (g, w, h) => {
    g.fillStyle = PHONE_BLUE; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(240,244,248,0.75)'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    handset(g, 74, h / 2, 34, '#f2f4f7');
    g.fillStyle = '#f2f4f7'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 66px ${FONT}`; g.fillText('PHONE', w / 2 + 24, h / 2 + 3);
  });
}

/** Detailed brushed-steel payphone faceplate (instruction card, coin slots, 3×4 keypad & coin return). */
export function phoneUnitTexture(): THREE.Texture {
  return cached('phoneUnit', [160, 166, 174], 256, 384, (g, w, h) => {
    g.fillStyle = '#9ea5ad'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3c4248'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    // Instruction & rate card
    g.fillStyle = PHONE_BLUE; rRect(g, 24, 22, w - 48, 34, 4); g.fill();
    g.fillStyle = OFF_WHITE; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 18px ${FONT}`; g.fillText('BAYHAVEN BELL • 25¢', w / 2, 40);
    g.fillStyle = '#e8e4da'; g.fillRect(24, 58, w - 48, 56);
    g.fillStyle = '#1f242a'; g.font = `700 14px ${FONT}`;
    g.fillText('LIFT HANDSET • INSERT COINS', w / 2, 76);
    g.fillText('911 EMERGENCY FREE', w / 2, 98);
    // Coin slots (upper right)
    g.fillStyle = '#25292e'; g.fillRect(172, 126, 48, 12);
    g.fillStyle = '#5c636b'; g.fillRect(178, 129, 36, 6);
    // 3×4 tactile metallic keypad
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    g.fillStyle = '#22262b'; rRect(g, 42, 148, 172, 134, 8); g.fill();
    keys.forEach((k, i) => {
      const kx = 54 + (i % 3) * 52, ky = 158 + Math.floor(i / 3) * 30;
      g.fillStyle = '#d4d8dc'; rRect(g, kx, ky, 42, 23, 3); g.fill();
      g.fillStyle = '#181c20'; g.font = `800 16px ${FONT}`; g.fillText(k, kx + 21, ky + 13);
    });
    // Lower dark stainless coin-return recess
    g.fillStyle = '#262a2f'; rRect(g, 34, 302, 86, 56, 6); g.fill();
    g.fillStyle = '#6c737b'; g.fillRect(42, 310, 70, 14);
    g.fillStyle = '#202428'; rRect(g, 136, 304, 86, 54, 4); g.fill();
    g.fillStyle = '#aeb4ba'; g.font = `700 12px ${FONT}`; g.fillText('COIN RETURN', 77, 348);
  });
}

/** Top-down ATM roof canopy header: emerald green with crisp bold ATM lettering. */
export function atmTopTexture(): THREE.Texture {
  return cached('atmTop', [25, 115, 73], 256, 192, (g, w, h) => {
    g.fillStyle = ATM_GREEN; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(240,244,242,0.82)'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#f2f4f2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 92px ${FONT}`; g.fillText('ATM', w / 2, h / 2 + 4);
  });
}

/** Backlit front fascia sign on the ATM topper canopy. */
export function atmFasciaTexture(): THREE.Texture {
  return cached('atmFascia', [25, 115, 73], 512, 128, (g, w, h) => {
    g.fillStyle = ATM_GREEN; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(240,244,242,0.75)'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#f2f4f2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 42px ${FONT}`; g.fillText('BAYHAVEN TRUST  •  ATM', w / 2, h / 2 + 2, w - 42);
  });
}

/** Glowing backlit ATM monitor UI texture. */
export function atmScreenTexture(): THREE.Texture {
  return cached('atmScreen', [58, 178, 170], 256, 192, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#134e63'); bg.addColorStop(1, '#1e7a78');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d3646'; g.fillRect(0, 0, w, 38);
    g.fillStyle = '#d8f6f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 20px ${FONT}`; g.fillText('BAYHAVEN TRUST', w / 2, 20);
    g.fillStyle = '#ffffff'; g.font = `900 24px ${FONT}`; g.fillText('24HR FAST CASH', w / 2, 74);
    g.fillStyle = '#9ef0de'; g.font = `700 16px ${FONT}`; g.fillText('INSERT CARD TO BEGIN', w / 2, 108);
    // Illuminated option prompts down both edges
    for (let i = 0; i < 3; i++) {
      const y = 132 + i * 18;
      g.fillStyle = '#5de0c4'; g.fillRect(10, y, 54, 10); g.fillRect(w - 64, y, 54, 10);
    }
  });
}

/** Brushed-steel ATM PIN pad console with metallic number grid & red/amber/green function keys. */
export function atmKeypadTexture(): THREE.Texture {
  return cached('atmKeypad', [140, 146, 152], 256, 128, (g, w, h) => {
    g.fillStyle = '#2d3238'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8e959c'; rRect(g, 12, 10, w - 24, h - 20, 6); g.fill();
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        g.fillStyle = '#d0d5da'; rRect(g, 24 + c * 38, 18 + r * 24, 30, 18, 3); g.fill();
      }
    }
    const fn = ['#c42e28', '#d4a020', '#248c4c'];
    fn.forEach((col, i) => {
      g.fillStyle = col; rRect(g, 148, 18 + i * 28, 76, 20, 4); g.fill();
    });
  });
}
