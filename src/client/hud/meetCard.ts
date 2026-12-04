// Who you're talking to (server systems/meet.ts): a small card beside them while you talk, with
// their name, what they do, how they feel about you and what they're up to. It goes when you walk
// off or the conversation's done.
import * as THREE from 'three';
import type { MeetCard as Card } from '../../shared/protocol';

/** How long a card stays up (ms): a little past how long they stand talking (server CHAT_S). */
const SHOW_MS = 10000;
/** Walk further than this from them (m) and the card goes. */
const AWAY = 6;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export class MeetCard {
  private root = document.createElement('div');
  private ped = 0;
  private until = 0;
  private v = new THREE.Vector3();

  /** Where a ped is (world x, y; `h` the height bubbles hang at, above their head). */
  constructor(parent: HTMLElement, private locate: (ped: number) => { x: number; h: number; y: number } | null) {
    this.root.className = 'meet';
    parent.appendChild(this.root);
  }

  show(ped: number, [name, title, feeling, state]: Card): void {
    const line = [feeling, state].filter(Boolean).map(esc).join(' · ');
    this.root.innerHTML = `<div class="mc"><b>${esc(name)}</b>${title ? `<i>${esc(title)}</i>` : ''}${line ? `<span>${line}</span>` : ''}</div>`;
    this.ped = ped;
    this.until = performance.now() + SHOW_MS;
    this.root.classList.add('on');
  }

  hide(): void {
    this.ped = 0;
    this.root.classList.remove('on');
  }

  /** Every frame: beside them at shoulder height, until you walk off or it's been long enough. */
  update(camera: THREE.Camera, you: { x: number; y: number } | null): void {
    if (!this.ped) return;
    const at = this.locate(this.ped);
    if (!at || !you || performance.now() > this.until || Math.hypot(at.x - you.x, at.y - you.y) > AWAY) { this.hide(); return; }
    this.v.set(at.x, at.h - 1.5, at.y).project(camera);
    if (this.v.z > 1) { this.root.style.opacity = '0'; return; }
    this.root.style.opacity = '';
    const w = window.innerWidth, h = window.innerHeight;
    const sx = Math.min(w - 20, Math.max(200, (this.v.x * 0.5 + 0.5) * w));
    const sy = Math.min(h - 40, Math.max(120, (-this.v.y * 0.5 + 0.5) * h));
    this.root.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
  }
}
