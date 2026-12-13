// A small Lights Out puzzle on the charge sheet. Only the server deals the grid and
// applies a move. The revision travels with each click so a delayed tap can't play twice.
import type { Breakout } from '../../../shared/hardcore';
import { SERVICES } from '../../../shared/packs';
import { Mode, type C2S } from '../../../shared/protocol';
import type { Rng } from '../../../shared/rng';
import type { Player } from '../entities';
import type { World } from '../world';

export function flip(mask: number, tile: number): number {
  let cross = 1 << tile;
  if (tile % 3) cross |= 1 << (tile - 1);
  if (tile % 3 !== 2) cross |= 1 << (tile + 1);
  if (tile >= 3) cross |= 1 << (tile - 3);
  if (tile < 6) cross |= 1 << (tile + 3);
  return mask ^ cross;
}

/** Choose five distinct presses from a dark board. Reversing them always wins. */
export function deal(rng: Rng): Breakout {
  const tiles = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let mask = 0;
  for (let i = 0; i < 5; i++) mask = flip(mask, tiles.splice(rng.int(0, tiles.length - 1), 1)[0]);
  return { mask, left: 5, revision: rng.int(1, 0x3fffffff) };
}

export function breakout(w: World, pl: Player, msg: Extract<C2S, { t: 'breakout' }>, now: number): Breakout | 'escaped' | null {
  const held = pl.jailed, sentence = pl.hard?.kept?.jail, p = w.peds.get(pl.pid);
  if (!pl.character || !held || !sentence || held.until !== sentence.until || held.until <= now ||
      !p || p.dead || p.vehicle || pl.down || pl.gone || pl.mode !== Mode.Foot) return null;
  const prison = w.city.interiors[held.jail], cell = prison?.cells?.[held.cell];
  if (!cell || !SERVICES[prison.place.spec].jail?.breakout ||
      p.body.x < cell.x0 || p.body.x > cell.x1 || p.body.y < cell.y0 || p.body.y > cell.y1) return null;
  const board = sentence.breakout;
  if (msg.revision !== (board?.revision ?? 0)) return null;
  if (!board || !board.left) {
    if (msg.tile !== -1 || (board?.retry ?? 0) > now) return null;
    return deal(w.rng);
  }
  if (!Number.isInteger(msg.tile) || msg.tile < 0 || msg.tile > 8) return null;
  const mask = flip(board.mask, msg.tile);
  if (!mask) return 'escaped';
  const left = board.left - 1;
  return { mask, left, revision: board.revision + 1, ...(!left ? { retry: now + 60000 } : {}) };
}
