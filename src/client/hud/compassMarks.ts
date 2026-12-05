// What sits on the compass bar (hud/compass.ts), from the same data the maps draw: your waypoint and
// those of players riding with you, your job's objective, the job and story blips, other players,
// and the places nearby by their map icons (hud/placePins.ts), each under its compass setting
// (game/compassSettings.ts) and the host's room setting for players.
import { PROPERTIES, ZONES } from '../../shared/packs';
import type { MapGroup } from '../../shared/packs/types';
import type { RoomSettings } from '../../shared/roomSettings';
import type { City } from '../../shared/world/cityTypes';
import { type CompassKind, compassShows } from '../game/compassSettings';
import type { Blip } from '../game/jobs';
import type { Mark } from '../game/waypoint';
import { iconKey } from './mapPlaces';
import { BLIP_KIND, type PlacePin, placePins, STATIONS, VERB_GROUP } from './placePins';
import { atmsOf } from '../../shared/world/atms';
import { cardVenues } from '../../shared/world/tables';

type Pt = { x: number; y: number };

/** A marker at its bearing. `far`: the distance to show (by road where there's a route); `edge`:
 *  it clamps to the bar's ends as an arrow when it's behind you. */
export interface CompassMark { x: number; y: number; color: string; glyph: string; kind: CompassKind; label?: string; far?: number; edge: boolean }

/** Places show within this far (m), the nearest few. */
const PLACE_RANGE = 380, PLACE_MAX = 10;
const OBJECTIVE = '#ffd23f';

export interface CompassInput {
  me: Pt;
  marks: Mark[];
  waypointFar: number | null;
  objective: Pt | null;
  objectiveFar: number | null;
  blips: Blip[];
  players: { x: number; y: number; color: string; name: string; it?: boolean }[];
  pins: PlacePin[];
  room: RoomSettings | null;
}

export function compassMarks(c: CompassInput): CompassMark[] {
  const out: CompassMark[] = [];
  if (compassShows('waypoint')) c.marks.forEach((m, i) =>
    out.push({ ...m.point, color: m.color, glyph: '◆', kind: 'waypoint', far: i === 0 ? c.waypointFar ?? undefined : undefined, edge: true }));
  if (compassShows('mission')) {
    if (c.objective) out.push({ ...c.objective, color: OBJECTIVE, glyph: '!', kind: 'mission', far: c.objectiveFar ?? undefined, edge: true });
    for (const b of c.blips) {
      const kind: CompassKind = b.kind === 'trouble' || b.kind === 'yours' ? 'property' : 'mission';
      if (kind !== 'mission' && !compassShows(kind)) continue;
      // One marker a spot (a story start is both a job blip and the story's). A labeled blip takes
      // the place of an unlabeled marker there, keeping its road distance (your objective's, so the
      // compass says what the objective badge says) and its arrow at the bar's ends.
      const twin = out.findIndex((o) => o.kind === kind && Math.abs(o.x - b.x) < 1 && Math.abs(o.y - b.y) < 1);
      let was: CompassMark | undefined;
      if (twin >= 0) { if (b.label && !out[twin].label) was = out.splice(twin, 1)[0]; else continue; }
      const glyph = b.glyph ?? (b.kind ? BLIP_KIND[b.kind].glyph : b.shape === 'phone' ? '☎' : '●');
      out.push({ x: b.x, y: b.y, color: b.color, glyph, kind, label: b.label, far: was?.far, edge: b.kind === 'story' || !!was?.edge });
    }
  }
  if (compassShows('players') && c.room?.compassPlayers !== false) {
    for (const p of c.players) out.push({ x: p.x, y: p.y, color: p.it ? '#ff2a2a' : p.color, glyph: '', kind: 'players', label: p.it ? `IT · ${p.name}` : p.name, edge: true });
  }
  const near = c.pins.map((p) => ({ p, g: pinGroup(p.key), d: Math.hypot(p.x - c.me.x, p.y - c.me.y) }))
    .filter((q) => q.d < PLACE_RANGE && q.g && compassShows(q.g)).sort((a, b) => a.d - b.d).slice(0, PLACE_MAX);
  for (const { p, g } of near) out.push({ x: p.x, y: p.y, color: p.color, glyph: p.glyph, kind: g!, label: p.label.split('\n')[0], edge: false });
  return out;
}

/** Places with their own icon (a saloon, the fish market): their legend group, by pin key. */
let iconGroups: Map<string, MapGroup> | null = null;

function pinGroup(key: string): MapGroup | undefined {
  if (key in VERB_GROUP) return VERB_GROUP[key as keyof typeof VERB_GROUP];
  if (key === STATIONS || key === 'airport') return 'transport';
  if (key.startsWith('studio:')) return 'radio';
  if (!iconGroups) {
    iconGroups = new Map();
    for (const icon of [...PROPERTIES.map((p) => p.icon), ...ZONES.flatMap((z) => (z.premises ?? []).map((p) => p.icon))]) {
      if (icon) iconGroups.set(iconKey(icon.label), icon.group ?? 'property');
    }
  }
  return iconGroups.get(key);
}

/** Every place the maps pin, as the minimap has them, and the properties with an icon of their own
 *  (a saloon) that the fixed pins leave to the property layer. */
export function compassPins(city: City): PlacePin[] {
  return [...placePins(city, atmsOf(city), cardVenues(city).filter((v) => v.pinned)), ...city.properties.flatMap((p) => {
    const icon = PROPERTIES[p.spec].icon;
    return icon ? [{ key: iconKey(icon.label), x: p.x, y: p.y, color: icon.color, glyph: icon.glyph, label: p.name }] : [];
  })];
}
