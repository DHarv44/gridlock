// Headless checks of the key and button layouts (src/client/game/{controls,gamepad,layouts}.ts): no
// two actions that could apply at once share a key or button in either Default layout or Custom's
// classic keys (bar the vehicle's radio taking D-pad down from Scores, game/input.ts); Reload, which
// works in a vehicle too (a driver fires one-handed), never shares with the radio in any layout; and
// a Custom map saved with the radio on Reload's key or button loses it there, R staying Reload.
// `npx tsx scripts/controls-clash.ts`
export {};

const mem = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};

const { ACTIONS, Bindings, overlaps } = await import('../src/client/game/controls');
const { PAD_ACTIONS, Pad } = await import('../src/client/game/gamepad');
const { DEFAULT_KEYS, DEFAULT_PAD } = await import('../src/client/game/layouts');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Pairs of actions that could apply at once on the same key. */
function keyClashes(keysOf: (id: string) => string[]): string[] {
  const out: string[] = [];
  for (const a of ACTIONS) for (const b of ACTIONS) {
    if (a.id >= b.id || !overlaps(a.context, b.context)) continue;
    for (const k of keysOf(a.id).filter(Boolean)) if (keysOf(b.id).includes(k)) out.push(`${a.id}/${b.id} on ${k}`);
  }
  return out;
}
/** The same for buttons; the vehicle's radio may share with Scores (it wins in a vehicle). */
function padClashes(buttonOf: (id: string) => number): string[] {
  const out: string[] = [];
  for (const a of PAD_ACTIONS) for (const b of PAD_ACTIONS) {
    if (a.id >= b.id || !overlaps(a.context, b.context) || buttonOf(a.id) < 0 || buttonOf(a.id) !== buttonOf(b.id)) continue;
    if (['radio', 'radioPrev'].includes(a.id) && b.id === 'scores') continue;
    out.push(`${a.id}/${b.id} on ${buttonOf(a.id)}`);
  }
  return out;
}

const classicKeys = (id: string) => ACTIONS.find((d) => d.id === id)!.keys;
const classicPad = (id: string) => PAD_ACTIONS.find((d) => d.id === id)!.button;
const defKeys = (id: string) => DEFAULT_KEYS[id as keyof typeof DEFAULT_KEYS];
const defPad = (id: string) => DEFAULT_PAD[id as keyof typeof DEFAULT_PAD];

let c = keyClashes(defKeys);
check(!c.length, `Default keys: nothing that could apply at once shares a key ${c.join(', ')}`);
c = keyClashes(classicKeys);
check(!c.length, `Custom's classic keys: nothing that could apply at once shares a key ${c.join(', ')}`);
c = padClashes(defPad);
check(!c.length, `Default buttons: nothing that could apply at once shares a button ${c.join(', ')}`);
check(ACTIONS.find((d) => d.id === 'reload')!.context === 'any' && PAD_ACTIONS.find((d) => d.id === 'reload')!.context === 'any', 'Reload applies in a vehicle too');
for (const [name, keysOf] of [['Default', defKeys], ['classic', classicKeys]] as const) {
  check(!keysOf('radio').some((k) => keysOf('reload').includes(k)) && !keysOf('radioPrev').some((k) => keysOf('reload').includes(k)), `${name} keys: the radio is off Reload's key`);
}
check(same(defKeys('radio'), classicKeys('radio')) && same(defKeys('radioPrev'), classicKeys('radioPrev')), 'The radio is on the same keys in both keyboard layouts (Q and ., Previous on ,)');
for (const [name, buttonOf] of [['Default', defPad], ['classic', classicPad]] as const) {
  check(buttonOf('radio') !== buttonOf('reload') && buttonOf('radioPrev') !== buttonOf('reload'), `${name} buttons: the radio is off Reload's button`);
}
check(defPad('radio') >= 12 && defPad('radio') <= 15, 'Default buttons: the radio is a D-pad direction');

// A Custom map saved with the old classic keys (the radio on R, Previous on Q, the turret on , and .).
const oldClassic = Object.fromEntries(ACTIONS.map((d) => [d.id, [...d.keys]]));
Object.assign(oldClassic, { radio: ['KeyR'], radioPrev: ['KeyQ'], turretLeft: ['Comma'], turretRight: ['Period'] });
mem.set('gridlock.layout.v1', JSON.stringify({ keys: 'custom', pad: 'custom' }));
mem.set('gridlock.controls.v11', JSON.stringify(oldClassic));
let b = new Bindings();
check(same(b.keys('reload'), ['KeyR']), 'Old save: R stays Reload');
check(same(b.keys('radio'), ['KeyQ', 'Period']) && same(b.keys('radioPrev'), ['Comma']), `Old save: the radio is on Q and ., Previous on , (${b.keys('radio')} / ${b.keys('radioPrev')})`);
check(same(b.keys('turretLeft'), ['BracketLeft']) && same(b.keys('turretRight'), ['BracketRight']), 'Old save: the turret moves to [ and ]');
c = keyClashes((id) => b.keys(id as never));
check(!c.length, `Old save: nothing clashes after ${c.join(', ')}`);

// The radio on R and a key of their own; the turret theirs too: only R goes.
mem.set('gridlock.controls.v11', JSON.stringify({ ...oldClassic, radio: ['KeyR', 'KeyN'], turretLeft: ['KeyJ'] }));
b = new Bindings();
check(same(b.keys('radio'), ['KeyN']) && same(b.keys('radioPrev'), ['KeyQ']) && same(b.keys('turretLeft'), ['KeyJ']), `Their own radio key and turret kept, R dropped (${b.keys('radio')})`);

// The radio on a key of their choosing: untouched.
mem.set('gridlock.controls.v11', JSON.stringify({ ...oldClassic, radio: ['KeyY'] }));
b = new Bindings();
check(same(b.keys('radio'), ['KeyY']) && same(b.keys('turretLeft'), ['Comma']), 'The radio off R already: nothing changes');

// A Custom controller map copied from the old Default (the radio and descending on B with Reload).
const oldDefault = { ...DEFAULT_PAD, radio: 1, radioPrev: 13, descend: 1 };
mem.set('gridlock.pad.moved.1', '1');
mem.set('gridlock.pad.v2', JSON.stringify(oldDefault));
let p = new Pad();
check(p.buttonFor('reload') === 1, 'Old Default copy: B stays Reload');
check(p.buttonFor('radio') === DEFAULT_PAD.radio && p.buttonFor('descend') === DEFAULT_PAD.descend, `Old Default copy: the radio and descending take Default's buttons (${p.buttonFor('radio')}, ${p.buttonFor('descend')})`);
c = padClashes((id) => p.buttonFor(id as never));
check(!c.length, `Old Default copy: nothing clashes after ${c.join(', ')}`);

// The classic controller map: the radio was never on Reload's button, so nothing moves.
mem.set('gridlock.pad.v2', JSON.stringify(Object.fromEntries(PAD_ACTIONS.map((d) => [d.id, d.button]))));
p = new Pad();
check(PAD_ACTIONS.every((d) => p.buttonFor(d.id) === d.button), 'Classic controller map: nothing moves');

console.log(failures ? `\n${failures} failed` : '\nall ok');
process.exit(failures ? 1 : 0);
