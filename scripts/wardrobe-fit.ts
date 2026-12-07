// Exercise the same dressed pieces the title portrait, player and distant pedestrian meshes use.
import assert from 'node:assert/strict';
import { DEFAULT_LOOK, PLAYER_ARCHETYPE } from '../src/shared/packs';
import { BODY_TYPES, BOTTOMS, CHAINS, EYEWEAR, FACIAL_HAIR, HATS, SHOE_STYLES, TOPS, WATCHES } from '../src/shared/packs/wardrobe';
import { dressOf, piecesOf } from '../src/client/render/pedDress';

type Pieces = ReturnType<typeof piecesOf>['body'];

/** The colour visible looking straight at a point on the chest from in front. */
function frontAt(pieces: Pieces, y: number, z: number): string | undefined {
  let depth = -Infinity, colour: string | undefined;
  for (const [[, d, h, w, x, cy, cz], tint] of pieces) {
    if (Math.abs(y - cy) >= h / 2 || Math.abs(z - cz) >= w / 2 || x + d / 2 <= depth) continue;
    depth = x + d / 2;
    colour = tint;
  }
  return colour;
}

let outfits = 0;
for (const [body, build] of BODY_TYPES.entries()) for (const [top, style] of TOPS.entries()) {
  for (const bottom of BOTTOMS.keys()) for (const shoes of SHOE_STYLES.keys()) {
    const dress = dressOf(0, PLAYER_ARCHETYPE, null, { ...DEFAULT_LOOK, body, top, bottom, shoes, topColor: 3 });
    const slots = piecesOf(dress), label = [build.name, style.name, BOTTOMS[bottom].name, SHOE_STYLES[shoes].name].join(' / ');
    if (style.name === 'Tank top') {
      assert.equal(frontAt(slots.body, 1.49, 0), dress.skin, label);
      assert.equal(frontAt(slots.body, 1.49, 0.14 * build.chest[1]), dress.colours.top, label);
    }
    // Sample either side of the bust and the chest/waist seam. Losing the middle of
    // a stripe on one build is easy to miss on a standing average-sized character.
    const detail = style.front?.find(p => p[2] >= 0.35);
    if (detail) {
      for (const y of [1.18, 1.29, 1.36, 1.45]) {
        if (Math.abs(y - detail[5]) < detail[2] / 2) assert.equal(frontAt(slots.body, y, 0), detail[7], label);
      }
    }
    if (BOTTOMS[bottom].name === 'Skirt') {
      assert.equal(frontAt(slots.thigh, -0.24, 0), dress.colours.bottom, label);
    }
    if (BOTTOMS[bottom].name === 'Jeans' && SHOE_STYLES[shoes].name === 'High tops') {
      assert.equal(frontAt(slots.shin, -0.33, 0), dress.colours.shoes, label);
    }
    assert.ok(slots.shin.some(([p]) => p[7] === 'shoes'), label);
    outfits++;
  }
}
for (const hat of HATS.keys()) for (const beard of FACIAL_HAIR.keys()) for (const eyewear of EYEWEAR.keys()) {
  const dress = dressOf(0, PLAYER_ARCHETYPE, null, { ...DEFAULT_LOOK, hairStyle: 9, hat, beard, eyewear });
  const slots = piecesOf(dress);
  for (const p of [...dress.face, ...dress.hat]) assert.ok(slots.head.some(([piece]) => piece === p));
  assert.ok(slots.head.some(([p]) => p[5] < 1.6 && p[7] === 'hair'), 'braid ends turn with the head');
}
for (const watch of WATCHES.keys()) for (const chain of CHAINS.keys()) for (const top of TOPS.keys()) {
  const slots = piecesOf(dressOf(0, PLAYER_ARCHETYPE, null, { ...DEFAULT_LOOK, top, watch, chain }));
  assert.equal(slots.foreL.length, WATCHES[watch].pieces.length);
  if (watch) assert.ok(slots.foreL[0][0][5] < -0.27, 'watch clears the sleeve cuff');
  if (chain) assert.equal(frontAt(slots.body, 1.455, 0), CHAINS[chain].pieces[0][7]);
}
console.log(`Checked ${outfits} outfits, head attachments and layered accessories.`);
