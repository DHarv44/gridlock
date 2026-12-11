// A draw must be identical to an uncached compass on changed inputs. Only a frame
// whose drawn heading, markers, units and layout are unchanged may be skipped.
import assert from 'node:assert/strict';
import type { CompassMark } from '../src/client/hud/compassMarks';
import { setCompassOn } from '../src/client/game/compassSettings';
import { compassFacing } from '../src/client/game/compassFacing';
import { setUnitSystem } from '../src/client/game/units';

type Call = { op: string; args: unknown[] };
function recorder() {
  const calls: Call[] = [];
  let gradients = 0;
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_target, prop) {
      if (prop === 'createLinearGradient') return (...at: number[]) => {
        gradients++;
        const stops: [number, string][] = [];
        return {
          addColorStop: (offset: number, color: string) => { stops.push([offset, color]); },
          get signature() { return JSON.stringify({ at, stops }); },
        };
      };
      return (...args: unknown[]) => { calls.push({ op: String(prop), args }); };
    },
    set(_target, prop, v: unknown) {
      const value = v && typeof v === 'object' && 'signature' in v
        ? (v as { signature: string }).signature : v;
      calls.push({ op: 'set:' + String(prop), args: [value] });
      return true;
    },
  });
  return { calls, ctx, get gradients() { return gradients; } };
}

const previous = {
  window: globalThis.window,
  document: globalThis.document,
  innerWidth: globalThis.innerWidth,
  addEventListener: globalThis.addEventListener,
};
type FakeCanvas = { width: number; height: number; className: string; style: Record<string, string> };
const made: { canvas: FakeCanvas; capture: ReturnType<typeof recorder> }[] = [];
const resizes: (() => void)[] = [];
Object.assign(globalThis, {
  window: { devicePixelRatio: 1 },
  innerWidth: 1280,
  addEventListener: (event: string, callback: () => void) => {
    if (event === 'resize') resizes.push(callback);
  },
  document: { createElement: (name: string) => {
    assert.equal(name, 'canvas');
    const capture = recorder();
    const canvas: FakeCanvas & { getContext: () => CanvasRenderingContext2D } = {
      width: 0, height: 0, className: '', style: {},
      getContext: () => capture.ctx,
    };
    made.push({ canvas, capture });
    return canvas;
  } },
});
try {
  const { Compass } = await import('../src/client/hud/compass');
  const parent = { querySelector: () => null, appendChild: () => {} } as unknown as HTMLElement;
  const make = () => {
    const compass = new Compass(parent), rec = made[made.length - 1];
    assert.equal(rec.capture.gradients, 2, 'band and fade made once in the constructor');
    return { compass, ...rec };
  };
  const live = make();
  const draw = (h: number | null, me: { x: number; y: number }, marks: CompassMark[]) => {
    const at = live.capture.calls.length;
    live.compass.update(h, me, marks);
    return live.capture.calls.slice(at);
  };
  const freshDraw = (h: number, me: { x: number; y: number }, marks: CompassMark[]) => {
    const base = make(), at = base.capture.calls.length;
    base.compass.update(h, me, marks);
    return base.capture.calls.slice(at);
  };
  const changed = (h: number, me: { x: number; y: number }, marks: CompassMark[]) => {
    const actual = draw(h, me, marks);
    assert.ok(actual.length > 0, 'changed input redraws the compass');
    assert.deepEqual(actual, freshDraw(h, me, marks), 'cached renderer replays the exact uncached canvas commands');
  };
  const still = (h: number, me: { x: number; y: number }, marks: CompassMark[]) =>
    assert.deepEqual(draw(h, me, marks), [], 'unchanged visible compass does no canvas drawing');

  const origin = { x: 0, y: 0 };
  changed(0, origin, []);
  still(0, origin, []);
  // No markers: the avatar's position has no effect on the drawn compass bar.
  still(0, { x: 8, y: -9 }, []);
  changed(0.001, origin, []); // even a subpixel heading change must be drawn

  // Travel velocity and the smoothing of the chase/first-person camera must not
  // influence north: the compass uses the controlled facing in both views.
  const walking = { vid: 0, angle: 2.5, vx: 4, vy: 0 };
  changed(compassFacing(walking, Math.PI / 2), origin, []);
  walking.angle = -1; walking.vx = -5; walking.vy = 9;
  still(compassFacing(walking, Math.PI / 2), origin, []);
  changed(compassFacing(walking, Math.PI / 3), origin, []); // turning yourself does
  const car = { vid: 11, angle: -Math.PI / 2, vx: 0, vy: 0 };
  changed(compassFacing(car, 1.5), origin, []);
  car.vy = 20; car.vx = -30;
  still(compassFacing(car, -2.1), origin, []); // head look and driving do not rotate the compass
  car.angle = -Math.PI / 3;
  changed(compassFacing(car, -2.1), origin, []); // turning the car does
  assert.equal(compassFacing({ vid: 0, angle: 2 }, -1, 0), 0, 'seated player faces the chair');
  changed(compassFacing({ vid: 0, angle: 2 }, -1, 0), origin, []);

  const waypoint: CompassMark = {
    x: 100, y: 0, color: '#ffd23f', glyph: '◆', kind: 'waypoint', edge: true, far: 100,
  };
  const player: CompassMark = {
    x: -15, y: 15, color: '#bb4477', glyph: '', kind: 'players', edge: true, label: 'Rider',
  };
  const marks = [waypoint, player];
  changed(0, origin, marks);
  still(0, origin, marks);
  still(0, origin, marks.map(m => ({ ...m }))); // new array, unchanged drawing data
  changed(0, { x: 0.02, y: 0 }, marks); // sub-meter marker movement still draws
  waypoint.far = 101;
  changed(0, { x: 0.02, y: 0 }, marks); // mutable source array
  waypoint.color = '#10cabc';
  changed(0, { x: 0.02, y: 0 }, marks);
  player.label = 'New rider';
  changed(0, { x: 0.02, y: 0 }, marks);
  player.edge = false;
  changed(0, { x: 0.02, y: 0 }, marks);

  setUnitSystem('metric');
  changed(0, { x: 0.02, y: 0 }, marks);
  still(0, { x: 0.02, y: 0 }, marks);
  setUnitSystem('us');
  changed(0, { x: 0.02, y: 0 }, marks);

  setCompassOn(false);
  assert.deepEqual(draw(0, origin, marks), [], 'hidden compass is not painted');
  assert.equal(live.canvas.style.display, 'none');
  setCompassOn(true);
  changed(0, { x: 0.02, y: 0 }, marks); // restoring the HUD redraws immediately
  assert.equal(live.canvas.style.display, '');

  const targetResize = resizes[0];
  (globalThis as { innerWidth: number }).innerWidth = 720;
  targetResize();
  changed(0, { x: 0.02, y: 0 }, marks); // CSS fit invalidates the cached image
  assert.equal(live.capture.gradients, 2, 'gradients are reused for every redraw');

  const before = live.capture.calls.length;
  for (let i = 0; i < 1200; i++) live.compass.update(0, { x: 0.02, y: 0 }, marks);
  assert.equal(live.capture.calls.length, before, '1200 stationary frames do no canvas work');
  console.log('Compass: exact drawing commands, visible changes, units, resizing and 1200 skipped frames pass.');
} finally {
  setUnitSystem('us');
  setCompassOn(true);
  Object.assign(globalThis, previous);
}
