// Other players on the maps: a big dot in their color (with their name on the big map, hud/bigMap.ts;
// on the radar, hud/minimap.ts), and the one your waypoint follows ringed in its color. Picking one on
// the big map (a click, a tap, or a pad's A at the crosshair) sets a waypoint that follows them
// (game/waypoint.ts); picking them again clears it.
import type { PlayerInfo } from '../../shared/protocol';
import type { Mark } from '../game/waypoint';
import type { Pin } from './mapClusters';
import { FONT, halo } from './mapDraw';

/** A player's dot on the big map and on the radar (px). */
export const MAP_PLAYER_R = 9, RADAR_PLAYER_R = 7;
/** How near a player's dot (px) a click or the crosshair picks them. */
const PICK_PX = 18;

type ToScreen = (x: number, y: number) => [number, number];

/** A player's dot: their color, a dark edge and a white rim inside it, so any color reads on the map.
 *  Down (waiting for someone to get them up, systems/revive.ts), a red cross on white over it. */
export function playerDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, down = false): void {
  ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, r - 2.5, 0, Math.PI * 2); ctx.stroke();
  if (!down) return;
  const a = r * 0.75, b = r * 0.28;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x, y, r - 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8261c';
  ctx.fillRect(x - b, y - a, b * 2, a * 2);
  ctx.fillRect(x - a, y - b, a * 2, b * 2);
}

/** The ring round the player your waypoint follows, in the waypoint's color. */
export function followRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
}

/** The player a waypoint follows, if one does. */
export const followed = (marks: readonly Mark[]): Mark | undefined => marks.find((m) => m.follow !== undefined);

/** Everyone else on the big map, named, each with a hover label saying what picking them does. */
export function drawMapPlayers(ctx: CanvasRenderingContext2D, players: readonly PlayerInfo[], meId: number, marks: readonly Mark[], to: ToScreen, pins: Pin[]): void {
  const f = followed(marks);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 14px ${FONT}`;
  for (const p of players) {
    if (p.id === meId) continue;
    const [px, py] = to(p.x, p.y), on = f?.follow === p.id;
    if (on) followRing(ctx, px, py, MAP_PLAYER_R + 5, f.color);
    playerDot(ctx, px, py, MAP_PLAYER_R, p.color, !!p.down);
    halo(ctx, p.down ? `${p.name} · Down` : p.name, px, py - MAP_PLAYER_R - (on ? 15 : 11), '#fff');
    pins.push({ x: px, y: py, label: `${p.name}${p.down ? ' · Down' : ''}\n${on ? 'Your waypoint follows them' : 'Set a waypoint that follows them'}` });
  }
}

/** The player whose dot is under a screen point, if any (the nearest). */
export function playerAt(players: readonly PlayerInfo[], meId: number, to: ToScreen, sx: number, sy: number): PlayerInfo | null {
  let best: PlayerInfo | null = null, bd = PICK_PX;
  for (const p of players) {
    if (p.id === meId) continue;
    const [px, py] = to(p.x, p.y), d = Math.hypot(px - sx, py - sy);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
