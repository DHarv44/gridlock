// Walking up to a sidewalk robot and pressing E (systems/faceTalk.ts hands it here): one on its side
// you help back up (systems/unit404.ts); one on its rounds stops, turns to you and says something:
// in its mood, or, awake, by how it takes you (systems/roverMinds.ts).
import { setTask } from '../ai/tasks';
import type { Ped, Player, TaskName } from '../entities';
import type { World } from '../world';
import { isAwake, meetLine, mutter } from './roverMinds';
import { roverSays } from './roverTalk';
import { helpUp } from './unit404';

/** How long it stops for you (s). */
const CHAT_S = 6;
/** What it can be at and still stop for you. */
const IDLE = new Set<TaskName>(['wander', 'stand', 'chat', 'none']);

export function roverChat(w: World, pl: Player, you: Ped, p: Ped): string | null {
  if (p.down > 0) { helpUp(w, pl, p); return null; }
  if (!IDLE.has(p.ai!.task)) return null;
  setTask(p, 'chat', you.id, CHAT_S);
  if (isAwake(p)) mutter(w, p, meetLine(w, p, pl), pl);
  else roverSays(w, p, 'chat', pl);
  return null;
}
