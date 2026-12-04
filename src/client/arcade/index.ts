// Each arcade game's look, by its id in shared/arcade.
import { BRICKS_LOOK } from './bricks';
import { CHASE_LOOK } from './chase';
import type { ArcadeLook } from './look';
import { MOTO_LOOK } from './moto';
import { RACER_LOOK } from './racer/look';
import { ROUTE_LOOK } from './route';
import { SHOOTER_LOOK } from './shooter';

export const ARCADE_LOOKS: Record<string, ArcadeLook> = {
  bricks: BRICKS_LOOK as ArcadeLook,
  chase: CHASE_LOOK as ArcadeLook,
  shooter: SHOOTER_LOOK as ArcadeLook,
  racer: RACER_LOOK as ArcadeLook,
  route: ROUTE_LOOK as ArcadeLook,
  moto: MOTO_LOOK as ArcadeLook,
};
