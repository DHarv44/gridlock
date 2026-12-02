// Small icons for the map legend's rows: a lettered dot, the payphone handset, a house.
import { handset } from './phoneIcon';

export function dot(color: string, glyph: string): HTMLElement {
  const s = document.createElement('span');
  s.className = 'ml-icon';
  s.style.background = color;
  s.textContent = glyph;
  return s;
}

export function phone(): HTMLElement {
  const c = document.createElement('canvas');
  c.className = 'ml-icon ml-canvas';
  c.width = c.height = 40;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  g.fillStyle = '#d8dde3'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(10, 10, 8.5, 0, Math.PI * 2); g.fill(); g.stroke();
  handset(g, 10, 10.6, 5.3, '#111');
  return c;
}

export function house(): HTMLElement {
  const s = document.createElement('span');
  s.className = 'ml-icon ml-house';
  return s;
}
