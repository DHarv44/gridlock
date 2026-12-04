// Each arcade game's look, by its id in shared/arcade.
import { BRICKS_LOOK } from './bricks';
import type { ArcadeLook } from './look';

export const ARCADE_LOOKS: Record<string, ArcadeLook> = {
  bricks: BRICKS_LOOK as ArcadeLook,
};
