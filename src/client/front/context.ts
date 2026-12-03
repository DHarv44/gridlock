// What every front-end screen (front/screens/*) works with: the menu, the chosen character, and
// the ways out into a game. Built by the front end's entry (client/lobby.ts).
import type { CharacterSave } from '../../shared/packs';
import type { Menu } from './menu';

export interface NewGame { mode: string; public: boolean; slots: number; settings?: import('../../shared/roomSettings').RoomSettings }

export interface Front {
  menu: Menu;
  /** The chosen character as saved right now (re-read, so it carries the latest progress). */
  character(): CharacterSave | null;
  characters(): CharacterSave[];
  select(id: string): void;
  /** Into a game by its code; `resume` reopens it if everyone has left. */
  join(code: string, resume?: boolean): void;
  create(g: NewGame): void;
  /** The character creator, over the menu. */
  newCharacter(): void;
  remove(id: string): void;
  error(text: string): void;
  /** A game code from an invite link (the address's #CODE), if there was one. */
  invite: string;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** The panel beside the menu: a heading, a few lines, and whatever else goes under them. */
export function card(title: string, lines: string[], ...more: (HTMLElement | null)[]): HTMLElement {
  const c = el('div', 'fr-card');
  c.appendChild(el('h3', '', title));
  for (const l of lines) c.appendChild(el('p', '', l));
  for (const m of more) if (m) c.appendChild(m);
  return c;
}

/** A plain list for a card (players in a game, a changelog entry). */
export function list(items: string[]): HTMLElement {
  const ul = el('ul');
  for (const i of items) ul.appendChild(el('li', '', i));
  return ul;
}

export const isCode = (s: string) => /^[A-Z]{4}$/.test(s);

/** "12 min", "2 h": how long a game has been going. */
export function age(since: number): string {
  const m = Math.max(0, Math.round((Date.now() - since) / 60000));
  return m < 1 ? 'just started' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
