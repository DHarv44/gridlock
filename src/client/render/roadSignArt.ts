// High-resolution MUTCD-inspired canvas textures for municipal road signs (NO PARKING, STOP, BUS STOP).
// Colors are calibrated for linear-light ACES tone mapping (docs/ART.md: sRGB 0.12-0.85 on large surfaces).
import * as THREE from 'three';

const FONT = "'Bahnschrift', 'Arial Narrow', 'Segoe UI', sans-serif";

/** Draws a rounded-rectangle path on a 2D canvas. */
function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Subtle vertical daylight sheen, fine retroreflective grain, and painted hex mounting bolts. */
function finishSignCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, bolts: [number, number][]): void {
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(1, 'rgba(20, 24, 30, 0.09)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(30, 32, 36, 0.022)';
  for (let k = 0; k < 220; k++) {
    ctx.fillRect((k * 97 + 13) % w, (k * 151 + 29) % h, 3, 2);
  }
  for (const [bx, by] of bolts) {
    ctx.fillStyle = 'rgba(42, 36, 32, 0.28)';
    ctx.beginPath(); ctx.arc(bx, by + 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#aeb4ba';
    ctx.beginPath(); ctx.arc(bx, by, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#676d73';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d4d9de';
    ctx.beginPath(); ctx.arc(bx - 2, by - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  }
}

/** Shared canvas texture settings for crisp oblique sidewalk readability. */
function signTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Satin enamel material for vertical printed sign faces. */
export function signMaterial(map: THREE.CanvasTexture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.08, envMapIntensity: 0.45 });
}

/** Builds the high-res MUTCD-inspired NO PARKING / TOW-AWAY ZONE face. */
export function towSignTexture(): THREE.CanvasTexture {
  const w = 512, h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const offWhite = '#dcd8cf', red = '#a81f22', dark = '#24272b';
  ctx.fillStyle = offWhite;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = red;
  ctx.lineWidth = 16;
  roundRectPath(ctx, 20, 20, w - 40, h - 40, 26);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = red;
  ctx.font = `800 132px ${FONT}`;
  ctx.fillText('NO', w / 2, 118);
  ctx.font = `800 94px ${FONT}`;
  ctx.fillText('PARKING', w / 2, 224, w - 84);

  // Middle band: ANY TIME + classic double-headed curb arrow.
  ctx.fillStyle = dark;
  ctx.font = `700 46px ${FONT}`;
  ctx.fillText('ANY TIME', w / 2, 294);
  ctx.strokeStyle = red;
  ctx.fillStyle = red;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(92, 344); ctx.lineTo(w - 92, 344);
  ctx.stroke();
  for (const dir of [-1, 1]) {
    const tip = w / 2 + dir * 184;
    ctx.beginPath();
    ctx.moveTo(tip, 344);
    ctx.lineTo(tip - dir * 32, 324);
    ctx.lineTo(tip - dir * 32, 364);
    ctx.closePath();
    ctx.fill();
  }

  // Lower crimson TOW-AWAY ZONE panel.
  ctx.fillStyle = red;
  roundRectPath(ctx, 32, 386, w - 64, 198, 12);
  ctx.fill();
  ctx.fillStyle = offWhite;
  ctx.font = `800 76px ${FONT}`;
  ctx.fillText('TOW-AWAY', w / 2, 448, w - 96);
  ctx.font = `800 74px ${FONT}`;
  ctx.fillText('ZONE', w / 2, 526, w - 96);

  ctx.fillStyle = '#5a5f66';
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('BAYHAVEN DOT', w / 2, 601);

  finishSignCanvas(ctx, w, h, [[w / 2, 46], [w / 2, 566]]);
  return signTexture(canvas);
}

/** Builds the high-res octagonal STOP sign face. */
export function stopSignTexture(): THREE.CanvasTexture {
  const s = 512, c = s / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  const red = '#b21e21', offWhite = '#dedbd2';
  ctx.fillStyle = red;
  ctx.fillRect(0, 0, s, s);

  const oct = (radius: number) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * Math.PI / 4;
      const x = c + radius * Math.cos(a), y = c + radius * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  oct(246);
  ctx.strokeStyle = '#7c1215';
  ctx.lineWidth = 8;
  ctx.stroke();

  oct(228);
  ctx.strokeStyle = offWhite;
  ctx.lineWidth = 18;
  ctx.lineJoin = 'miter';
  ctx.stroke();

  ctx.fillStyle = offWhite;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 156px ${FONT}`;
  ctx.fillText('STOP', c, c + 6, 372);

  finishSignCanvas(ctx, s, s, [[c, 122], [c, 390]]);
  return signTexture(canvas);
}

/** Builds the high-res BAYHAVEN TRANSIT / BUS STOP sign face. */
export function busStopTexture(): THREE.CanvasTexture {
  const w = 384, h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const offWhite = '#dcd8cf', teal = '#1a6e70', navy = '#1f2d38';
  ctx.fillStyle = offWhite;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = teal;
  roundRectPath(ctx, 18, 18, w - 36, 206, 20);
  ctx.fill();

  // Crisp front-view bus icon.
  ctx.fillStyle = offWhite;
  roundRectPath(ctx, 122, 48, 140, 126, 18);
  ctx.fill();
  ctx.fillStyle = teal;
  roundRectPath(ctx, 138, 72, 108, 52, 8);
  ctx.fill();
  ctx.fillRect(156, 56, 72, 9);
  for (const hx of [146, 238]) {
    ctx.beginPath(); ctx.arc(hx, 148, 11, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = offWhite;
  ctx.fillRect(136, 172, 24, 18);
  ctx.fillRect(224, 172, 24, 18);

  ctx.strokeStyle = teal;
  ctx.lineWidth = 12;
  roundRectPath(ctx, 18, 18, w - 36, h - 36, 20);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = navy;
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('BUS', w / 2, 294);
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('STOP', w / 2, 378);

  ctx.fillStyle = teal;
  ctx.fillRect(46, 424, w - 92, 4);
  ctx.fillStyle = '#48545c';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText('BAYHAVEN TRANSIT', w / 2, 456, w - 68);

  finishSignCanvas(ctx, w, h, [[w / 2, 36], [w / 2, 482]]);
  return signTexture(canvas);
}
