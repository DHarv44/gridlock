// Replay the hourly census updates used by the Bayhaven #598 audit without player ticks.
import assert from 'node:assert/strict';
import { Room } from '../../src/server/room';

export function advance(room: Room, days: number): void {
  const { world, life, housing, homelessness } = room;
  assert(life && housing && homelessness && world.estimates);
  for (let i = 0; i < days * 24; i++) {
    world.gameMinutes += 60;
    if (world.gameMinutes >= 1440) { world.gameMinutes -= 1440; world.gameDay++; }
    world.estimates.update();
    housing.update();
    life.update();
    homelessness.update();
  }
}

export function agedCity(seed: number, days: number, name: string) {
  const room = new Room('LOAD', seed);
  room.stop();
  room.housing!.update();
  room.homelessness!.update();
  advance(room, days);
  const player = room.join(name, { send() {}, close() {} });
  room.stop();
  if (typeof player === 'string') throw Error(player);
  return { room, player };
}
