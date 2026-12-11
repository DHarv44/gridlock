// Facing, not movement velocity, controls the street-level minimap.
import assert from 'node:assert/strict';
import { radarFacing, RADAR_ABOUT } from '../src/client/game/radarSettings';

const walking = { vid: 0, angle: 1.9, vx: 0, vy: 0 };
assert.equal(radarFacing(walking, -Math.PI / 2), -Math.PI / 2, 'standing character points the minimap');
walking.vx = 15; walking.vy = -10; walking.angle = Math.PI;
assert.equal(radarFacing(walking, -Math.PI / 2), -Math.PI / 2,
  'strafing or walking backward cannot rotate the minimap');
assert.equal(radarFacing(walking, 0), 0, 'turning on foot changes the minimap');
assert.equal(radarFacing(walking, Math.PI / 3), Math.PI / 3, 'first/chase share facing');
assert.equal(radarFacing(walking, -1, 0), 0, 'seated player faces the seat (including north = 0)');
assert.equal(radarFacing(walking, -1, 2.4), 2.4, 'seat angle takes precedence over free look');

const car = { vid: 123, angle: -2, vx: -20, vy: 10 };
assert.equal(radarFacing(car, Math.PI / 2), -2, 'car compass uses the hull heading');
car.vx = 20; car.vy = -10;
assert.equal(radarFacing(car, -1.7, 0), -2, 'speed, reverse, head look and seat yaw cannot change it');
car.angle = 0.7;
assert.equal(radarFacing(car, -1.7, 0), 0.7, 'turning the vehicle does change it');

assert.match(RADAR_ABOUT, /direction you or your vehicle faces/, 'the setting describes facing');
console.log('Minimap: on-foot facing, strafing, reverse, vehicle steering and seats passed.');
