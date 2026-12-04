// The instrument cluster in the car you're driving (render/cabinView.ts): a speedometer in km/h (the
// game's unit) scaled to the car's top speed, a rev counter climbing through the gears, and a digital
// readout between them. Backlit, so it reads by day and glows at night. Drawn on one canvas, redrawn
// a few times a second while you're in the seat; the revs are cosmetic (the sim has no gearbox).
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs';

const W = 512, H = 184, HZ = 15;
/** Dial centres and radius (px), the needle's sweep (rad, from 7 o'clock to 5 o'clock). */
const R = 78, A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5;
const LIT = '#e9eef2', DIM = '#7d8790', NEEDLE = '#ff5a1f', RED = '#d8352a';

export class DashFace {
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  readonly material: THREE.MeshBasicMaterial;
  private since = 1;
  private revs = 0.1;

  constructor() {
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false });
  }

  /** While you're in the seat: speed (m/s), the car you're in, the frame's time (s). */
  draw(speed: number, spec: VehicleSpec, dt: number): void {
    this.since += dt;
    // The revs: through five gears up to the top speed, the needle dropping at each change.
    const top = Math.max(10, spec.maxSpeed), gear = Math.min(4, Math.floor((speed / top) * 5));
    const inGear = speed < 0.5 ? 0 : (speed / top) * 5 - gear;
    const want = speed < 0.5 ? 0.11 : 0.28 + 0.55 * inGear + (gear === 4 ? 0.12 * inGear : 0);
    this.revs += (want - this.revs) * Math.min(1, dt * 6);
    if (this.since < 1 / HZ) return;
    this.since = 0;
    const kmh = speed * 3.6, max = Math.ceil((top * 3.6 + 20) / 20) * 20;
    const c = this.ctx;
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#101418'); bg.addColorStop(1, '#05070a');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    this.dial(108, kmh / max, max, 20, 10, (v) => `${v}`, null);
    this.dial(W - 108, this.revs, 8, 1, 0.5, (v) => `${v}`, 6.5 / 8);
    // The readout between the dials: speed and gear.
    c.fillStyle = LIT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 38px sans-serif'; c.fillText(`${Math.round(kmh)}`, W / 2, H / 2 - 12);
    c.fillStyle = DIM; c.font = '15px sans-serif'; c.fillText('km/h', W / 2, H / 2 + 16);
    c.fillStyle = LIT; c.font = 'bold 20px sans-serif'; c.fillText(speed < 0.5 ? 'P' : `D${gear + 1}`, W / 2, H - 26);
    this.texture.needsUpdate = true;
  }

  /** A round gauge: needle at `frac` of its sweep; ticks every `minor`, numbered every `major`
   *  (labelled by `label`); `red` the share of the dial in the red. */
  private dial(cx: number, frac: number, max: number, major: number, minor: number, label: (v: number) => string, red: number | null): void {
    const c = this.ctx, cy = H / 2 + 4;
    c.strokeStyle = '#2a3138'; c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy, R + 4, 0, Math.PI * 2); c.stroke();
    if (red !== null) {
      c.strokeStyle = RED; c.lineWidth = 5;
      c.beginPath(); c.arc(cx, cy, R - 3, A0 + SWEEP * red, A0 + SWEEP); c.stroke();
    }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '13px sans-serif';
    for (let v = 0; v <= max + 1e-6; v += minor) {
      const a = A0 + SWEEP * (v / max), big = Math.abs(v / major - Math.round(v / major)) < 1e-6;
      const r0 = big ? R - 12 : R - 7, cs = Math.cos(a), sn = Math.sin(a);
      c.strokeStyle = big ? LIT : DIM; c.lineWidth = big ? 2.5 : 1.5;
      c.beginPath(); c.moveTo(cx + cs * r0, cy + sn * r0); c.lineTo(cx + cs * R, cy + sn * R); c.stroke();
      if (big) { c.fillStyle = LIT; c.fillText(label(Math.round(v)), cx + cs * (R - 25), cy + sn * (R - 25)); }
    }
    const a = A0 + SWEEP * Math.max(0, Math.min(1.02, frac));
    c.strokeStyle = NEEDLE; c.lineWidth = 3.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx - Math.cos(a) * 12, cy - Math.sin(a) * 12); c.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); c.stroke();
    c.fillStyle = '#1c2228'; c.beginPath(); c.arc(cx, cy, 9, 0, Math.PI * 2); c.fill();
  }
}
