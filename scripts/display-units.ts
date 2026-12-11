import assert from 'node:assert/strict';

const storage = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) } });
const { areaText, distanceText, lengthText, setUnitSystem, speedText, unitSystem, weightText } = await import('../src/client/game/units');
assert.equal(unitSystem(), 'us');
assert.equal(speedText(26.8224), '60 mph');
assert.equal(distanceText(1609.344), '1.0 mi');
assert.equal(distanceText(30.48), '100 ft');
assert.equal(lengthText(30.48), '100 ft');
assert.equal(weightText(0.45359237), '1 lb');
assert.equal(areaText(92.90304), '1,000 ft²');
setUnitSystem('metric');
assert.equal(storage.get('gridlock.units'), 'metric');
assert.equal(speedText(26.8224), '97 km/h');
assert.equal(distanceText(1609.344), '1.6 km');
assert.equal(lengthText(30.48), '30 m');
assert.equal(weightText(0.25), '0.25 kg');
assert.equal(areaText(93), '93 m²');
setUnitSystem('us');
assert.equal(storage.get('gridlock.units'), 'us');
console.log('U.S. and metric displays convert and save the selected units.');

// Compass reuses gradients and skips only frames with identical drawing inputs.
await import('./compass-cache');

// The minimap follows facing, even if you strafe or drive backward.
await import('./minimap-facing');
