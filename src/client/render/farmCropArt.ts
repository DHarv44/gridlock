// High-resolution (1024x1024) procedural botanical atlases for Bayhaven's seasonal crops (Batch 2D):
// Corn, Wheat, and Sunflowers — matched to Mid-stage (Summer) & Late-stage (Autumn) agriculture.
//   - Bottom band (y: 352..1024, UV v: 0.00..0.656): dense eye-level stalk, leaf & head row
//   - Top band    (y:   0..336,  UV v: 0.672..1.00): lush 44 m top-down canopy / blossom carpet
// Headless-safe (`typeof document === 'undefined'` guard) and sRGB/ACES calibrated.
import * as THREE from 'three';
import { Rng } from '../../shared/rng';

export type CropKind = 'corn' | 'wheat' | 'sunflower';
type CropTexture = CropKind | 'stubble';
const cache = new Map<CropTexture, THREE.Texture>();

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Crisp 22-petal pointed sunflower head with velvety dark-chocolate seed disk & pollen halo. */
function drawSunflowerHead(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rng: Rng, tiltY = 1, rot0 = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot0);
  ctx.scale(1, tiltY);
  if (tiltY < 0.82) dot(ctx, 0, -r * 0.24, r * 0.56, '#3b6a27');
  const petals = 22;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < petals; i++) {
      const a = ((i + pass * 0.5) / petals) * Math.PI * 2 + rng.range(-0.05, 0.05);
      const len = r * (pass === 0 ? rng.range(0.96, 1.08) : rng.range(0.84, 0.96));
      const wid = r * (pass === 0 ? 0.145 : 0.125);
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = pass === 0 ? (i % 2 ? '#d6900c' : '#e4a310') : (i % 2 ? '#f5c71e' : '#ffda38');
      ctx.beginPath();
      ctx.moveTo(r * 0.42, -wid * 0.6);
      ctx.quadraticCurveTo(r * 0.72, -wid, len, 0);
      ctx.quadraticCurveTo(r * 0.72, wid, r * 0.42, wid * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  dot(ctx, 0, 0, r * 0.50, '#5c3810');
  dot(ctx, 0, 0, r * 0.43, '#2d1908');
  ctx.strokeStyle = '#9e6616';
  ctx.lineWidth = Math.max(2, r * 0.065);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
  ctx.stroke();
  dot(ctx, 0, 0, r * 0.24, '#1d1005');
  ctx.restore();
}

function drawHeartLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, ang: number, shade: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(s * 0.35, -s * 0.65, s * 0.92, -s * 0.38, s, 0);
  ctx.bezierCurveTo(s * 0.92, s * 0.38, s * 0.35, s * 0.65, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(155,192,102,0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s * 0.08, 0);
  ctx.lineTo(s * 0.84, 0);
  ctx.stroke();
  ctx.restore();
}

function paintCorn(ctx: CanvasRenderingContext2D): void {
  const rng = new Rng(701);
  // Side row (y: 352..1024): jointed pale-lime stalks, sweeping midribbed blades, ears + rust silk & tassels
  for (let i = 0; i < 12; i++) {
    const bx = ((i + 0.5) / 12) * 1024 + rng.range(-24, 24), lean = rng.range(-30, 30), topY = rng.range(392, 446);
    for (let node = 0; node < 9; node++) {
      const t = 0.10 + node * 0.095, ny = 1024 - t * (1024 - topY), nx = bx + lean * t, dir = (node + i) % 2 === 0 ? 1 : -1;
      const len = rng.range(110, 185) * (1 - Math.abs(t - 0.54) * 0.40), rise = rng.range(-95, -45), tipY = rng.range(18, 86);
      ctx.fillStyle = node > 6 ? '#538a32' : node > 3 ? '#3f7328' : '#2e591f';
      ctx.beginPath();
      ctx.moveTo(nx, ny - 6);
      ctx.bezierCurveTo(nx + dir * len * 0.34, ny + rise - 18, nx + dir * len * 0.72, ny + rise * 0.35, nx + dir * len, ny + tipY);
      ctx.bezierCurveTo(nx + dir * len * 0.68, ny + rise * 0.35 + 22, nx + dir * len * 0.32, ny + rise + 16, nx, ny + 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(205,228,148,0.62)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(nx, ny + 4);
      ctx.bezierCurveTo(nx + dir * len * 0.34, ny + rise, nx + dir * len * 0.70, ny + rise * 0.35 + 10, nx + dir * len * 0.90, ny + tipY * 0.86);
      ctx.stroke();
    }
    ctx.strokeStyle = '#73a241';
    ctx.lineWidth = rng.range(14, 19);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, 1026);
    ctx.quadraticCurveTo(bx + lean * 0.4, (1024 + topY) * 0.5, bx + lean, topY + 62);
    ctx.stroke();
    ctx.strokeStyle = '#a4c468';
    ctx.lineWidth = 3;
    for (let nd = 1; nd <= 5; nd++) {
      const nt = nd * 0.16, sx = bx + lean * nt, sy = 1024 - nt * (1024 - topY);
      ctx.beginPath(); ctx.moveTo(sx - 8, sy); ctx.lineTo(sx + 8, sy); ctx.stroke();
    }
    for (let e = 0; e < 2; e++) {
      if (e === 1 && i % 2 === 0) continue;
      const earT = e === 0 ? rng.range(0.42, 0.54) : rng.range(0.32, 0.40);
      const ex = bx + lean * earT, ey = 1024 - earT * (1024 - topY), edir = (i + e) % 2 === 0 ? 1 : -1;
      ctx.save();
      ctx.translate(ex + edir * 13, ey);
      ctx.rotate(edir * 0.24);
      ctx.fillStyle = '#82af46';
      ctx.beginPath(); ctx.ellipse(0, -24, 12, 38, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b45a22';
      ctx.lineWidth = 2.4;
      for (let sk = -2; sk <= 2; sk++) {
        ctx.beginPath();
        ctx.moveTo(sk * 2, -58);
        ctx.quadraticCurveTo(edir * 14 + sk * 4, -74, edir * 30 + sk * 5, -52 + sk * 6);
        ctx.stroke();
      }
      ctx.restore();
    }
    const tx = bx + lean, ty = topY + 66;
    ctx.strokeStyle = '#b99d5a';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 74); ctx.stroke();
    ctx.lineWidth = 2.2;
    for (let s = -3; s <= 3; s++) {
      if (s === 0) continue;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 14 - Math.abs(s) * 8);
      ctx.quadraticCurveTo(tx + s * 10, ty - 42, tx + s * 20, ty - 62 + Math.abs(s) * 7);
      ctx.stroke();
    }
  }
  // Top canopy (y: 0..336): lush dense aerial corn whorls with crisp pale midribs & tassels
  for (let i = 0; i < 44; i++) {
    const cx = rng.range(36, 988), cy = rng.range(36, 300);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + rng.range(-0.22, 0.22), len = rng.range(52, 92);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      ctx.fillStyle = k % 3 === 0 ? '#3a6c26' : k % 3 === 1 ? '#4b802f' : '#5e943a';
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(len * 0.52, -15, len, 0); ctx.quadraticCurveTo(len * 0.52, 15, 0, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(205,228,148,0.52)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(len * 0.88, 0); ctx.stroke();
      ctx.restore();
    }
    dot(ctx, cx, cy, 6.5, '#c4aa68');
  }
}

function paintWheat(ctx: CanvasRenderingContext2D): void {
  const rng = new Rng(802);
  // Side row (y: 352..1024): dense bristling sea of stems, nodding braided grain ears & sweeping awns
  for (let i = 0; i < 135; i++) {
    const bx = rng.range(16, 1008), lean = rng.range(-72, 78), topY = rng.range(390, 560), tall = topY < 455;
    ctx.strokeStyle = i % 3 === 0 ? '#5b8e2e' : i % 3 === 1 ? '#4a7a25' : '#6ca038';
    ctx.lineWidth = rng.range(3.2, 5.2);
    ctx.beginPath(); ctx.moveTo(bx, 1026); ctx.quadraticCurveTo(bx + lean * 0.35, 760, bx + lean, topY + 62); ctx.stroke();
    if (i % 2 === 0) {
      const dir = i % 4 === 0 ? 1 : -1;
      ctx.strokeStyle = '#3f6c20'; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(bx, 940); ctx.quadraticCurveTo(bx + dir * 44, 810, bx + dir * 78, 750); ctx.stroke();
    }
    const hx = bx + lean, hy = topY + 56;
    const nod = tall ? (lean >= 0 ? rng.range(0.45, 0.92) : rng.range(-0.92, -0.45)) : Math.atan2(lean, 320);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(nod);
    ctx.fillStyle = i % 2 === 0 ? '#7fb040' : '#6c9c35';
    for (let g = 0; g < 8; g++) {
      const side = g % 2 ? 1 : -1;
      ctx.beginPath(); ctx.ellipse(side * 4.5, -g * 10.5, 6.2, 8.2, side * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(196,222,126,0.78)'; ctx.lineWidth = 1.4;
    for (let a = -2; a <= 2; a++) {
      ctx.beginPath(); ctx.moveTo(a * 2.5, -36 - Math.abs(a) * 10); ctx.quadraticCurveTo(a * 7, -86, a * 12, -118); ctx.stroke();
    }
    ctx.restore();
  }
  // Top canopy (y: 0..336): velvety overlapping braided wheat spikes & sunlit awns
  for (let i = 0; i < 240; i++) {
    const cx = rng.range(20, 1004), cy = rng.range(20, 316), a = rng.range(-0.85, 0.85) + (i % 2 ? 0.35 : -0.35);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    ctx.fillStyle = i % 3 === 0 ? '#518429' : i % 3 === 1 ? '#6ca036' : '#84b444';
    ctx.beginPath(); ctx.ellipse(0, 0, rng.range(30, 52), rng.range(7.5, 11.5), 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(202,226,136,0.58)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(58, rng.range(-8, 8)); ctx.stroke();
    ctx.restore();
  }
}

function paintSunflower(ctx: CanvasRenderingContext2D): void {
  const rng = new Rng(903);
  // Side row (y: 352..1024): dense heart-leaf sea, staggered blossom heights, green buds & bold blooms
  const heads: [number, number, number, number, number][] = [];
  const buds: [number, number, number][] = [];
  for (let i = 0; i < 13; i++) {
    const bx = ((i + 0.5) / 13) * 1024 + rng.range(-26, 26), lean = rng.range(-30, 30);
    const topY = i % 3 === 0 ? rng.range(410, 460) : i % 3 === 1 ? rng.range(465, 535) : rng.range(535, 610);
    ctx.strokeStyle = '#3f6e27'; ctx.lineWidth = rng.range(11, 15); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, 1026); ctx.quadraticCurveTo(bx + lean * 0.45, (1024 + topY) * 0.5, bx + lean, topY + 28); ctx.stroke();
    for (let node = 0; node < 7; node++) {
      const t = 0.10 + node * 0.125, ny = 1024 - t * (1024 - topY), nx = bx + lean * t, dir = (node + i) % 2 === 0 ? 1 : -1;
      const s = rng.range(66, 104) * (1 - t * 0.22);
      const shade = node > 4 ? '#4d8231' : node > 2 ? '#3c6e26' : '#2e581e';
      drawHeartLeaf(ctx, nx, ny, s, dir > 0 ? rng.range(0.10, 0.48) : Math.PI - rng.range(0.10, 0.48), shade);
    }
    if (i % 5 === 4) buds.push([bx + lean, topY + 24, rng.range(24, 32)]);
    else heads.push([bx + lean, topY + 18, rng.range(56, 74), i % 3 === 2 ? rng.range(0.68, 0.84) : rng.range(0.86, 1.0), rng.range(-0.22, 0.22)]);
  }
  for (const [bx, by, br] of buds) { dot(ctx, bx, by, br, '#386423'); dot(ctx, bx, by, br * 0.62, '#5c8c32'); }
  for (const [hx, hy, hr, tilt, r0] of heads) drawSunflowerHead(ctx, hx, hy, hr, rng, tilt, r0);
  // Top canopy (y: 0..336): thick green heart-leaf sea studded with 30 staggered golden sunflowers
  for (let i = 0; i < 95; i++) {
    const shade = i % 3 === 0 ? '#325f22' : i % 3 === 1 ? '#42742b' : '#518534';
    drawHeartLeaf(ctx, rng.range(28, 996), rng.range(28, 308), rng.range(48, 76), rng.next() * Math.PI * 2, shade);
  }
  for (let i = 0; i < 30; i++) {
    const hx = (i % 10 + 0.5) * 100 + 12 + rng.range(-24, 24), hy = (Math.floor(i / 10) + 0.5) * 104 + 12 + rng.range(-20, 20);
    if (i % 7 === 6) { const br = rng.range(18, 24); dot(ctx, hx, hy, br, '#386423'); dot(ctx, hx, hy, br * 0.62, '#5c8c32'); }
    else drawSunflowerHead(ctx, hx, hy, rng.range(42, 58), rng, rng.range(0.84, 1.0), rng.next() * Math.PI * 2);
  }
}

/** Cached 1024x1024 sRGB alpha-cutout crop atlas for `'corn' | 'wheat' | 'sunflower'`. */
// Same two bands as the growing corn. Cut ends catch the light from above, with
// dry husks at the roots so the rows stay legible from a passing car.
function paintStubble(ctx: CanvasRenderingContext2D): void {
  const rng = new Rng(701);
  for (let i = 0; i < 12; i++) {
    const x = (i + 0.5) * 1024 / 12 + rng.range(-14, 14);
    const cut = rng.range(428, 452);
    ctx.fillStyle = '#936133';
    ctx.fillRect(x - 11, cut, 22, 1024 - cut);
    ctx.fillStyle = '#dcad61';
    ctx.fillRect(x - 8, cut, 9, 1024 - cut);
    ctx.fillStyle = '#ffe2a1';
    ctx.fillRect(x - 11, cut, 22, 24);
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? '#b07b40' : '#cb9a55';
      ctx.beginPath();
      ctx.moveTo(x, 980);
      ctx.lineTo(x + side * rng.range(24, 50), rng.range(510, 820));
      ctx.lineTo(x + side * 5, 1010);
      ctx.fill();
    }
    for (const y of [90, 246]) {
      const cy = y + rng.range(-1, 1);
      ctx.fillStyle = '#926536';
      ctx.fillRect(x - 14, cy - 6, 28, 12);
      ctx.fillStyle = '#f3cf87';
      ctx.fillRect(x - 9, cy - 4, 18, 8);
    }
  }
}

export function cropTexture(kind: CropTexture): THREE.Texture {
  const hit = cache.get(kind);
  if (hit) return hit;
  if (typeof document === 'undefined') {
    const dummy = new THREE.DataTexture(new Uint8Array([90, 140, 60, 255]), 1, 1);
    dummy.needsUpdate = true;
    cache.set(kind, dummy);
    return dummy;
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 1024);
  if (kind === 'stubble') paintStubble(ctx);
  else if (kind === 'corn') paintCorn(ctx);
  else if (kind === 'wheat') paintWheat(ctx);
  else paintSunflower(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(kind, tex);
  return tex;
}
