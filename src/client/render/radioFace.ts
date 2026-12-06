// The head unit's screen in the car you're in (render/cabinView.ts, art/cabin_dash.py's
// `radio_screen`): the station on air, its band and frequency, in the colors of the car's dash kind
// (the universe's dashFaces). Dark glass with the radio off. A face with `radio: 'dial'` has an old
// radio's dial instead: a lit band with the needle on the station. One canvas, redrawn only when what
// it shows changes.
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs';
import { ASSETS } from '../assets';
import { shade } from './dashFace';

const W = 256, H = 96;
const FALLBACK = { face: '#0b0f13', ink: '#e9eef2', dim: '#7d8790', needle: '#ff5a1f', accent: '#d8352a' };

export class RadioFace {
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  readonly material: THREE.MeshBasicMaterial;
  private drawn = '';

  constructor() {
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false });
  }

  /** `radio`: the station on air, or null with the radio off. */
  draw(spec: VehicleSpec, radio: string | null): void {
    const key = `${spec.dash ?? ''}|${radio ?? ''}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const f = ASSETS.dashFaces[spec.dash ?? ''] ?? ASSETS.dashFaces.standard ?? FALLBACK;
    const c = this.ctx, font = ('font' in f && f.font) || 'sans-serif';
    const { fm, name } = radio ? tuned(radio) : { fm: 88, name: '' };
    if ('radio' in f && f.radio === 'dial') {
      // The dial: a cream band, warm when on, the scale and the red needle on the station.
      c.fillStyle = radio ? '#f0d79a' : '#6e6552';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = c.fillStyle = '#2a2116'; c.lineWidth = 2;
      c.font = `bold 15px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let k = 88; k <= 108; k += 2) {
        const x = 16 + ((k - 88) / 20) * (W - 32);
        c.beginPath(); c.moveTo(x, 18); c.lineTo(x, k % 4 === 0 ? 40 : 32); c.stroke();
        if (k % 4 === 0) c.fillText(`${k}`, x, 58);
      }
      const x = 16 + ((Math.max(88, Math.min(108, fm)) - 88) / 20) * (W - 32);
      c.fillStyle = f.accent; c.fillRect(x - 2, 8, 4, H - 16);
    } else if (!radio) {
      c.fillStyle = '#05070a'; c.fillRect(0, 0, W, H);
    } else {
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, shade(f.face, 1.6)); bg.addColorStop(1, f.face);
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = f.dim; c.font = `16px ${font}`; c.fillText(`FM ${fm.toFixed(1)}`, W / 2, 22);
      c.fillStyle = f.ink; c.font = `bold ${fit(c, name.toUpperCase(), W - 20, 30, font)}px ${font}`;
      c.fillText(name.toUpperCase(), W / 2, 54);
      c.fillStyle = f.needle; c.fillRect(W / 2 - 40, 78, 80, 3);
    }
    this.texture.needsUpdate = true;
  }
}

/** A station's place on the FM band and its name: from the name's own number ('103.3 Linda Live',
 *  'New Country 96.3'), else a spot worked out from the name, the same one every time. */
function tuned(radio: string): { fm: number; name: string } {
  const m = /^(\d{2,3}\.\d)\s+(.+)$/.exec(radio) ?? /^(.+?)\s+(\d{2,3}\.\d)$/.exec(radio);
  if (m) {
    const first = /^\d/.test(m[1]);
    return { fm: parseFloat(first ? m[1] : m[2]), name: first ? m[2] : m[1] };
  }
  let h = 0;
  for (let i = 0; i < radio.length; i++) h = (h * 31 + radio.charCodeAt(i)) >>> 0;
  return { fm: 88.1 + (h % 100) * 0.2, name: radio };
}

/** The biggest font size (up to `max`) that fits `text` in `w`. */
function fit(c: CanvasRenderingContext2D, text: string, w: number, max: number, font: string): number {
  c.font = `bold ${max}px ${font}`;
  const m = c.measureText(text).width;
  return m <= w ? max : Math.max(12, Math.floor((max * w) / m));
}
