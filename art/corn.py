"""Corn for the farm fields (Artist 3; the view tiles a field strip with them, world/farms.ts
fields). A tile is 8 x 8 m on the origin, five rows 1.6 m apart running along X, the ground's own
row spacing (render/farmPaint.ts ROW), the rows' middles at Y = -3.2, -1.6, 0, 1.6, 3.2. From above
the rows read as stripes over the painted furrows; at eye level each row is a wall of stalks with a
ragged top. The view swaps the tile with the time of year:
  corn_green    early to late summer: dark green stalks, a lighter leafy top, 2.4 m
  corn_gold     late summer into the fall: dry tan stalks, gold tassels, 2.5 m
  corn_stubble  after the harvest into winter: cut stalks a hand high, the trash between the rows
(Bare in spring: the ground paint alone.) Two materials each, under 600 triangles: a field is
hundreds of tiles.
  scarecrow     one for the middle of a field, blocky like the game's people: a feed-sack head
                tipped to one side, mismatched button eyes and a stitched grin, a straw hat, a
                faded red shirt on a crossbar, up on a tall pole so it stands over the corn, overalls
                hanging limp well off the ground with straw for feet, a crow
                on one arm. Three materials. Faces +X."""
import kit
import rural_materials as R
import trailer_parts as P

HALF, ROW, ROWS = 4.0, 1.6, 5
LIFT = 1.0   # the scarecrow up on its pole, head and hat over the corn
TEETH = 9


def _crest(name, y, z0, z1, top, phase, col, mat, hw):
    """A row's ragged top: a zigzag along X, each peak a stalk's tassel or leaf tip."""
    step = 2 * HALF / TEETH
    poly = [(-HALF, z0)]
    for k in range(TEETH + 1):
        x = -HALF + k * step
        poly.append((x, z1))
        if k < TEETH:
            # Peaks a little uneven, row to row and stalk to stalk (no randomness: fixed pattern).
            bump = ((k * 7 + phase * 3) % 5) * 0.07
            poly.append((x + step * (0.35 + 0.1 * ((k + phase) % 3)), top + bump))
    poly.append((HALF, z0))
    poly.reverse()
    # Its sides lean in to the peaks (a third as wide there as at the stalks), so looking down a
    # row, or at its end, the top tapers like the plants' instead of ending square. The lean is
    # linear in height, so each side stays one flat face.
    zmax = top + 0.28
    k = len(poly)
    half = [hw * (1 - 0.66 * (z - z0) / (zmax - z0)) for _, z in poly]
    verts = [(x, y - w, z) for (x, z), w in zip(poly, half)] + [(x, y + w, z) for (x, z), w in zip(poly, half)]
    faces = [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    return kit.recalc(kit.mesh(name, verts, faces, col, mat))


def _rows(col, body, crest, h1, top):
    """Each row: the stalks (narrow at the foot, so you see between the rows at eye level), then the
    plants' leafy tops as a ragged crest wider than the stalks, nearly closing over the furrow."""
    out = []
    for r in range(ROWS):
        y = -HALF + ROW / 2 + r * ROW
        out.append(P.along_x("stalks", [(y - 0.2, 0.0), (y + 0.2, 0.0), (y + 0.38, 0.7), (y + 0.38, h1), (y - 0.38, h1), (y - 0.38, 0.7)],
                             -HALF, HALF, col, body))
        out.append(_crest("crest", y, h1 - 0.05, h1 + 0.45, top, r, col, crest, 0.5))
    return out


def corn_green(col):
    return _rows(col, R.get("ru_cn_leaf"), R.get("ru_cn_top"), 1.1, 2.15)


def corn_gold(col):
    return _rows(col, R.get("ru_cn_husk"), R.get("ru_cn_tassel"), 1.15, 2.25)


def corn_stubble(col):
    stub, trash = R.get("ru_cn_stubble"), R.get("ru_cn_trash")
    out = []
    for r in range(ROWS):
        y = -HALF + ROW / 2 + r * ROW
        out.append(_crest("stubs", y, 0.0, 0.08, 0.26, r, col, stub, 0.1))
        # Chopped leaves and stalks lying in a band along each row.
        out.append(kit.box("trash", -HALF, HALF, y - 0.55, y + 0.55, 0.0, 0.025, col, trash))
    return out


def scarecrow(col):
    straw, shirt, dark = R.get("ru_sc_straw"), R.get("ru_sc_shirt"), R.get("ru_sc_dark")
    out = []
    # The pole and the crossbar.
    pole = kit.box("pole", -0.05, 0.05, -0.05, 0.05, 0.0, 2.3 + LIFT, col, dark)
    out.append(kit.box("crossbar", -0.04, 0.04, -0.95, 0.95, 1.68, 1.76, col, dark))
    # The shirt on the crossbar, arms out, a rope at the waist; straw out of the cuffs and collar.
    out.append(kit.box("torso", -0.15, 0.15, -0.27, 0.27, 1.12, 1.8, col, shirt))
    for s in (-1, 1):
        out.append(kit.box("sleeve", -0.1, 0.1, min(s * 0.27, s * 0.88), max(s * 0.27, s * 0.88), 1.6, 1.82, col, shirt))
        yc = s * 0.88
        out.append(kit.box("cuff_straw", -0.07, 0.07, min(yc, yc + s * 0.16), max(yc, yc + s * 0.16), 1.55, 1.8, col, straw))
        out.append(kit.box("tuft", -0.02, 0.02, min(yc + s * 0.1, yc + s * 0.18), max(yc + s * 0.1, yc + s * 0.18), 1.48, 1.56, col, straw))
    out.append(kit.box("patch", 0.15, 0.16, 0.04, 0.2, 1.3, 1.46, col, straw))
    out.append(kit.box("collar_straw", -0.1, 0.1, -0.12, 0.12, 1.8, 1.86, col, straw))
    # The overalls: the bib up the shirt front, straps, the legs hanging limp off the ground.
    out.append(kit.box("bib", 0.15, 0.17, -0.17, 0.17, 1.12, 1.5, col, dark))
    for y in (-0.15, 0.15):
        out.append(kit.box("strap", 0.15, 0.17, y - 0.03, y + 0.03, 1.5, 1.8, col, dark))
    out.append(kit.box("seat", -0.16, 0.16, -0.26, 0.26, 0.95, 1.14, col, dark))
    for y, droop in ((-0.13, 0.0), (0.14, 0.06)):
        out.append(kit.box("leg", -0.1, 0.1, y - 0.11, y + 0.11, 0.42 + droop, 0.97, col, dark))
        out.append(kit.box("foot_straw", -0.06, 0.08, y - 0.07, y + 0.07, 0.3 + droop, 0.44 + droop, col, straw))
    # The head: a feed sack tied off at the neck, tipped over to one side, its face on +X.
    head = []
    head.append(kit.box("sack", -0.17, 0.17, -0.17, 0.17, 0.0, 0.36, col, straw, bev=0.04))
    head.append(kit.box("tie", -0.09, 0.09, -0.09, 0.09, -0.08, 0.02, col, straw))
    head.append(kit.box("eye_l", 0.17, 0.19, -0.11, -0.03, 0.18, 0.26, col, dark))
    head.append(kit.box("eye_r", 0.17, 0.19, 0.05, 0.1, 0.19, 0.24, col, dark))
    for k in range(7):
        y = -0.12 + k * 0.04
        z = 0.09 + 0.025 * abs(k - 2.5) ** 1.2 * 0.5
        head.append(kit.box("stitch", 0.17, 0.185, y - 0.008, y + 0.008, z - 0.03, z + 0.03, col, dark))
    head.append(kit.box("grin", 0.17, 0.18, -0.13, 0.13, 0.085, 0.1, col, dark))
    head.append(kit.lathe("brim", [(0.0, 0.32), (0.03, 0.32)], col, straw, n=8, axis='Z', at=(0, 0, 0.32)))
    head.append(kit.lathe("crown", [(0.0, 0.17), (0.18, 0.15), (0.2, 0.0)], col, straw, n=8, axis='Z', at=(0, 0, 0.34)))
    head.append(kit.box("band", -0.17, 0.17, -0.17, 0.17, 0.34, 0.39, col, shirt))
    for ob in head:
        kit.place(ob, (0.02, 0.0, 1.88), (0.32, 0.0, 0.12))
    out += head
    # A crow on the left arm, looking out.
    cy = -0.62
    out.append(kit.box("crow", -0.08, 0.1, cy - 0.06, cy + 0.06, 1.82, 1.98, col, dark))
    out.append(kit.box("crow_head", 0.06, 0.16, cy - 0.045, cy + 0.045, 1.95, 2.05, col, dark))
    out.append(kit.box("crow_beak", 0.16, 0.22, cy - 0.015, cy + 0.015, 1.98, 2.01, col, dark))
    out.append(kit.box("crow_tail", -0.2, -0.06, cy - 0.04, cy + 0.04, 1.86, 1.92, col, dark))
    for ob in out:
        ob.location.z += LIFT
    return [pole] + out


MODELS = {"corn_green": corn_green, "corn_gold": corn_gold, "corn_stubble": corn_stubble, "scarecrow": scarecrow}
