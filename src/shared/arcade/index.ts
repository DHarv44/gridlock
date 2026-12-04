// The arcade cabinets' games, by id (a pack's cabinet names one: TableSpec.cabinet). Adding a game is
// a file in shared/arcade (its rules and simulation, types.ts) and one in client/arcade (its look),
// each listed in its folder's index.
import { BRICKS } from './bricks';
import { CHASE } from './chase';
import { MOTO } from './moto';
import { RACER } from './racer';
import { ROUTE } from './route';
import { SHOOTER } from './shooter';
import type { ArcadeGame } from './types';

export const ARCADE_GAMES: Record<string, ArcadeGame> = {
  [BRICKS.id]: BRICKS as ArcadeGame,
  [CHASE.id]: CHASE as ArcadeGame,
  [SHOOTER.id]: SHOOTER as ArcadeGame,
  [RACER.id]: RACER as ArcadeGame,
  [ROUTE.id]: ROUTE as ArcadeGame,
  [MOTO.id]: MOTO as ArcadeGame,
};

export const arcadeGame = (id: string | undefined): ArcadeGame | undefined => (id ? ARCADE_GAMES[id] : undefined);
