// MUDLINE's retro track painter (the mudline repo, src/render/painterRetro.ts): the whole track as
// pixel art from its distance map, one pixel at a time: dirt with ruts, mud, water, ramps, whoops,
// the chequered line, the barrier, and the crowd round the edge. Painted once per track and kept.
import { JUMP, MUD, type Track, WATER, WHOOPS } from '../../../shared/arcade/racer/track';

type RGB = [number, number, number];
interface Theme { dirt: [RGB, RGB, RGB]; ground: [RGB, RGB, RGB]; barrierA: RGB; barrierB: RGB; mud: [RGB, RGB]; water: [RGB, RGB, RGB] }

const THEMES: Record<string, Theme> = {
  stadium: {
    dirt: [[222, 176, 112], [204, 156, 94], [176, 130, 76]], ground: [[110, 78, 48], [96, 66, 40], [80, 54, 32]],
    barrierA: [228, 228, 220], barrierB: [208, 48, 44], mud: [[92, 58, 34], [70, 42, 24]], water: [[70, 150, 226], [44, 112, 200], [150, 210, 248]],
  },
  clay: {
    dirt: [[226, 138, 86], [206, 114, 66], [176, 90, 52]], ground: [[86, 104, 52], [72, 90, 44], [58, 74, 36]],
    barrierA: [240, 220, 120], barrierB: [40, 40, 48], mud: [[104, 52, 34], [78, 36, 24]], water: [[70, 160, 210], [40, 120, 184], [160, 220, 240]],
  },
  dusk: {
    dirt: [[188, 150, 150], [164, 124, 128], [136, 98, 108]], ground: [[52, 62, 92], [42, 50, 78], [32, 38, 62]],
    barrierA: [250, 180, 60], barrierB: [70, 60, 110], mud: [[80, 56, 66], [58, 38, 48]], water: [[80, 130, 230], [50, 90, 200], [170, 200, 255]],
  },
};
const CROWD: RGB[] = [[220, 60, 60], [60, 110, 220], [240, 210, 70], [240, 240, 240], [70, 190, 90], [40, 40, 50], [230, 150, 110], [150, 80, 180]];
const BORDER = 10;

/** Stable per-pixel noise in 0..1. */
function hash2(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const mix = (a: RGB, b: RGB, f: number): RGB => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const scale = (a: RGB, f: number): RGB => [Math.min(255, a[0] * f), Math.min(255, a[1] * f), Math.min(255, a[2] * f)];

function paint(t: Track): HTMLCanvasElement {
  const th = THEMES[t.def.theme] ?? THEMES.stadium;
  const cv = document.createElement('canvas');
  cv.width = t.w; cv.height = t.h;
  const ctx = cv.getContext('2d')!, img = ctx.createImageData(t.w, t.h), px = img.data, n = t.n;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
    const p = y * t.w + x, d = t.sd[p], i = t.near[p], r = hash2(x, y);
    let c: RGB;
    if (d < 0) {
      const s = t.sampleSurf[i], rel = t.sampleRel[i];
      if (s === MUD) { c = r < 0.3 ? th.mud[1] : th.mud[0]; if (r > 0.94) c = scale(th.mud[0], 1.35); }
      else if (s === WATER) { c = r < 0.25 ? th.water[0] : th.water[1]; if (((x + (y >> 1) * 3) % 9 === 0 && y % 3 === 0) || r > 0.975) c = th.water[2]; }
      else if (s === JUMP) { c = mix(th.dirt[1], scale(th.dirt[0], 1.18), rel); if (rel > 0.8) c = scale(th.dirt[0], 1.28); }
      else if (s === WHOOPS) c = Math.sin(rel * Math.PI * 2 * 6) > 0 ? scale(th.dirt[0], 1.1) : th.dirt[2];
      else {
        c = r < 0.1 ? th.dirt[2] : r > 0.9 ? th.dirt[0] : th.dirt[1];
        // Ruts that follow the shape of the track.
        if ((-d) % 7 < 1 && r > 0.35) c = scale(c, 0.92);
      }
      if (t.sampleShade[i]) c = scale(th.dirt[2], 0.72);
      if (i <= 1 || i >= n - 1) c = ((x >> 1) + (y >> 1)) % 2 ? [240, 240, 240] : [24, 24, 28];
      if (d > -1.5) c = scale(c, 0.8);
    } else if (d < 3) {
      c = (i >> 2) % 2 ? th.barrierA : th.barrierB;
      if (d > 2) c = scale(c, 0.7);
    } else if (d < 4.6) {
      c = scale(th.ground[2], 0.6);
    } else {
      const edge = Math.min(x, y, t.w - 1 - x, t.h - 1 - y);
      if (edge < BORDER) {
        c = CROWD[(hash2(x >> 1, y >> 1) * CROWD.length) | 0];
        if (((y >> 1) + (x >> 1)) % 3 === 0) c = scale(c, 0.55);
      } else if (edge < BORDER + 2) c = [236, 236, 228];
      else {
        c = r < 0.14 ? th.ground[2] : r > 0.86 ? th.ground[0] : th.ground[1];
        if (hash2(x >> 2, y >> 2) > 0.93 && r > 0.5) c = scale(th.ground[0], 1.2);
      }
    }
    const o = p * 4;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

const painted = new Map<string, HTMLCanvasElement>();
/** A track's picture (painted the first time). */
export function trackArt(t: Track): HTMLCanvasElement {
  let cv = painted.get(t.def.id);
  if (!cv) painted.set(t.def.id, (cv = paint(t)));
  return cv;
}
