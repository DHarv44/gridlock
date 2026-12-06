"""The farm's barn (world/farms.ts stands one in each farmyard, pack id barn_country in
country.ts), in three parts like the ranch's horse_barn so a view can cut away what's over you
inside (render/groundsCutaway.ts):
  barn_country       up to the eaves: red board walls on a fieldstone footing, the big doors on the
                     front (+X, toward the road) slid open on a drive floor that runs through to the
                     back doors (shut), pens either side of the drive, bedding, bales, the loft ladder
  barn_country_loft  the hay loft: its floor (a hatch over the ladder), the gambrel gables, the hay
                     door at the +Y end, a barn quilt painted on the -Y end, bales down both sides
  barn_country_roof  the gambrel roof in dark tin, white rakes, the hood over the hay door, two
                     cupolas on the ridge, a weathervane
20 m long (Y, along the road), 14 m deep (X), 9.2 m to the ridge, 10.4 over the cupolas, the vane to 11, on the
origin, Z up. The walls are role `paint` (ru_fm_barn, the pack's barn red), so a farm can be
repainted from the pack."""
import kit
import rural_materials as R
import trailer_parts as P

BW, BL = 7.0, 10.0              # half the depth (X) and length (Y)
FOOT, EAVE, LOFT = 0.6, 4.6, 3.6
GAMBREL = [(BW, EAVE), (5.2, 7.4), (0.0, 9.2)]
DOOR = 2.4                      # half the front doorway
PEN = 2.6                       # the pen fronts either side of the drive
HATCH = (-6.6, -5.4, PEN + 0.1, PEN + 1.3)
LADDER_X = -6.0


def _paint():
    return R.get("ru_fm_barn")


def _walls(out, col):
    red, stone, white = _paint(), R.get("ru_fm_stone"), R.get("ru_tr_trim")
    w = 0.08
    # Front: either side of the doorway, a header over it; the footing stops at the doorway.
    for a, b in ((-BL, -DOOR), (DOOR, BL)):
        out.append(kit.box("wall", BW - w, BW + w, a, b, FOOT, EAVE, col, red))
        out.append(kit.box("footing", BW - 0.14, BW + 0.14, a, b, 0.0, FOOT, col, stone))
    out.append(kit.box("wall", BW - w, BW + w, -DOOR, DOOR, 4.0, EAVE, col, red))
    # Back and ends: whole.
    out.append(kit.box("wall", -BW - w, -BW + w, -BL, BL, FOOT, EAVE, col, red))
    out.append(kit.box("footing", -BW - 0.14, -BW + 0.14, -BL, BL, 0.0, FOOT, col, stone))
    for s in (-1, 1):
        y = s * BL
        out.append(kit.box("wall", -BW, BW, y - w, y + w, FOOT, EAVE, col, red))
        out.append(kit.box("footing", -BW - 0.14, BW + 0.14, y - 0.14, y + 0.14, 0.0, FOOT, col, stone))
    for x in (-BW, BW):
        for y in (-BL, BL):
            out.append(kit.box("corner", x - 0.12, x + 0.12, y - 0.12, y + 0.12, FOOT, EAVE, col, white))
    # The doorway's white frame.
    for y in (-DOOR, DOOR):
        out.append(kit.box("jamb", BW - 0.1, BW + 0.12, y - 0.1, y + 0.1, 0.0, 4.0, col, white))
    out.append(kit.box("header", BW - 0.1, BW + 0.12, -DOOR - 0.1, DOOR + 0.1, 3.9, 4.1, col, white))


def _leaf(out, col, x, y0, y1, z1, s):
    """A sliding door leaf on the wall at `x`, its face out toward s (+1: +X), red with a white X."""
    red, white = _paint(), R.get("ru_tr_trim")
    xa, xb = sorted((x, x + s * 0.08))
    out.append(kit.box("door", xa, xb, y0, y1, 0.05, z1, col, red))
    xt = x + s * 0.11
    for (ya, za), (yb, zb) in (((y0 + 0.1, 0.15), (y1 - 0.1, z1 - 0.1)), ((y0 + 0.1, z1 - 0.1), (y1 - 0.1, 0.15))):
        out.append(kit.tube("brace", [(xt, ya, za), (xt, yb, zb)], 0.06, col, white, n=4))
    pts = [(xt, y0 + 0.06, 0.1), (xt, y0 + 0.06, z1 - 0.06), (xt, y1 - 0.06, z1 - 0.06), (xt, y1 - 0.06, 0.1), (xt, y0 + 0.06, 0.1)]
    out.append(kit.tube("edge", pts, 0.06, col, white, n=4, caps=False))


def _doors(out, col):
    dark = R.get("ru_tr_dark")
    # The front pair slid open, one over the wall each side of the doorway, on their track.
    for a, b in ((DOOR + 0.1, 2 * DOOR + 0.1), (-2 * DOOR - 0.1, -DOOR - 0.1)):
        _leaf(out, col, BW + 0.14, a, b, 3.95, 1)
    out.append(kit.box("track", BW + 0.1, BW + 0.3, -2 * DOOR - 0.3, 2 * DOOR + 0.3, 4.05, 4.15, col, dark))
    # The back pair shut.
    for a, b in ((-1.9, 0.0), (0.0, 1.9)):
        _leaf(out, col, -BW - 0.14, a, b, 3.4, -1)
    out.append(kit.box("track", -BW - 0.3, -BW - 0.1, -2.1, 2.1, 3.45, 3.55, col, dark))
    # A man door in the +Y end, a step and a light over it.
    P.door(out, col, "+y", BL + 0.08, 3.6, 0.25, skin="ru_tr_trim")
    out.append(kit.box("step", 3.0, 4.2, BL + 0.08, BL + 0.5, 0.0, 0.25, col, R.get("ru_fm_stone")))
    P.lamp(out, col, "+y", BL + 0.08, 3.6, 2.65)


def _windows(out, col):
    for y in (-7.2, 7.2):
        P.window(out, col, "+x", BW + 0.08, y, 1.8, 2.9, 1.1, glass="ru_fm_pane")
        P.window(out, col, "-x", -BW - 0.08, y, 1.8, 2.9, 1.1, glass="ru_fm_pane")
    for x in (-3.6, 0.0):
        P.window(out, col, "+y", BL + 0.08, x, 1.8, 2.9, 1.1, glass="ru_fm_pane")
    for x in (-3.6, 3.6):
        P.window(out, col, "-y", -BL - 0.08, x, 1.8, 2.9, 1.1, glass="ru_fm_pane")


def _inside(out, col):
    """The drive floor, the pens either side of it (board fronts, partitions), bedding, bales."""
    board, hay, floor = R.get("ru_tr_wood"), R.get("ru_fm_hay"), R.get("ru_fm_floor")
    out.append(kit.box("floor", -BW + 0.08, BW - 0.08, -BL + 0.08, BL - 0.08, 0.0, 0.03, col, floor))
    xs = (-BW + 0.1, -3.5, 0.0, 3.5, BW - 0.1)
    for s in (-1, 1):
        y = s * PEN
        out.append(kit.box("pen_front", -BW + 0.1, BW - 0.1, y - 0.05, y + 0.05, 0.0, 1.3, col, board))
        out.append(kit.box("pen_rail", -BW + 0.1, BW - 0.1, y - 0.07, y + 0.07, 1.3, 1.38, col, board))
        for x in xs[1:-1]:
            out.append(kit.box("partition", x - 0.05, x + 0.05, min(y, s * (BL - 0.1)), max(y, s * (BL - 0.1)), 0.0, 1.4, col, board))
        for k in range(4):
            if (s, k) == (1, 0):
                continue
            ya, yb = sorted((y + s * 0.08, s * (BL - 0.12)))
            out.append(kit.box("bedding", xs[k] + 0.08, xs[k + 1] - 0.08, ya, yb, 0.03, 0.09, col, hay))
    # The pen under the ladder holds bales, stacked three high.
    for z in (0.03, 0.5, 0.97):
        out.append(kit.box("bales", -6.7, -3.7, PEN + 1.5 + z, BL - 0.3, z, z + 0.45, col, hay, bev=0.04))
    # The ladder up the pen front to the hatch.
    for y in (PEN + 0.35, PEN + 1.05):
        out.append(kit.box("ladder", LADDER_X - 0.04, LADDER_X + 0.04, y - 0.04, y + 0.04, 0.0, LOFT + 0.9, col, board))
    for k in range(13):
        z = 0.3 + k * 0.3
        out.append(kit.box("rung", LADDER_X - 0.03, LADDER_X + 0.03, PEN + 0.35, PEN + 1.05, z, z + 0.04, col, board))


def barn_country(col):
    out = []
    _walls(out, col)
    _doors(out, col)
    _windows(out, col)
    _inside(out, col)
    return out


def _gable():
    return [(-BW, EAVE), (BW, EAVE), (5.2, 7.4), (0.0, 9.2), (-5.2, 7.4)]


def _quilt(out, col, y):
    """A barn quilt on the -Y gable: a painted square stood on its point, white, ochre and green."""
    rings = ((1.25, "ru_tr_trim", 0.0), (1.08, "ru_fm_ochre", 0.015), (0.62, "ru_tr_shutter", 0.03), (0.3, "ru_tr_trim", 0.045))
    cz = 6.3
    for r, mat, off in rings:
        yy = y - 0.09 - off
        out.append(kit.prism("quilt", [(0, cz - r), (r, cz), (0, cz + r), (-r, cz)], yy - 0.015, yy, col, R.get(mat)))


def barn_country_loft(col):
    red, white, board, hay = _paint(), R.get("ru_tr_trim"), R.get("ru_tr_wood"), R.get("ru_fm_hay")
    out = []
    # The floor around the hatch.
    hx0, hx1, hy0, hy1 = HATCH
    z0 = LOFT - 0.15
    out.append(kit.box("loft_floor", hx1, BW - 0.08, -BL + 0.08, BL - 0.08, z0, LOFT, col, board))
    out.append(kit.box("loft_floor", -BW + 0.08, hx0, -BL + 0.08, BL - 0.08, z0, LOFT, col, board))
    out.append(kit.box("loft_floor", hx0, hx1, -BL + 0.08, hy0, z0, LOFT, col, board))
    out.append(kit.box("loft_floor", hx0, hx1, hy1, BL - 0.08, z0, LOFT, col, board))
    # The gables; the hay door open in the +Y one, trimmed white; the quilt on the -Y one.
    for s in (-1, 1):
        y = s * BL
        out.append(kit.prism("gable", _gable(), y - 0.08, y + 0.08, col, red))
    y = BL
    out.append(kit.box("hay_door", -1.0, 1.0, y, y + 0.1, 5.0, 7.0, col, R.get("ru_fm_floor")))
    out.append(kit.box("hay_trim", -1.16, 1.16, y, y + 0.06, 4.86, 7.14, col, white))
    _quilt(out, col, -BL)
    # Bales down both sides under the roof, two high.
    for s in (-1, 1):
        xa, xb = sorted((s * 2.6, s * 6.4))
        for ya, yb in ((-9.2, -1.2), (1.2, 9.2)):
            out.append(kit.box("bales", xa, xb, ya, yb, LOFT, LOFT + 0.9, col, hay, bev=0.05))
            out.append(kit.box("bales", xa + (0.5 if s > 0 else 0), xb - (0 if s > 0 else 0.5), ya + 0.5, yb - 0.5, LOFT + 0.9, LOFT + 1.75, col, hay, bev=0.05))
    return out


def barn_country_roof(col):
    tin, white, dark = R.get("ru_fm_tin"), R.get("ru_tr_trim"), R.get("ru_tr_dark")
    out = []
    e0, e1, t = BL + 0.4, 0.45, 0.14
    segs = []
    for s in (-1, 1):
        for (xa, za), (xb, zb) in ((GAMBREL[0], GAMBREL[1]), (GAMBREL[1], GAMBREL[2])):
            ex = e1 if xa == BW else 0.0
            pa = (s * (xa + ex), za - ex * (zb - za) / (xa - xb))
            pb = (s * xb, zb)
            segs.append((pa, pb))
            out.append(kit.prism("roof", [pa, pb, (pb[0], pb[1] + t), (pa[0], pa[1] + t)], -e0, e0, col, tin))
    # The ridge cap; the rakes, white boards down the gable edges at both ends.
    z = GAMBREL[2][1] + t
    out.append(kit.prism("ridge", [(-0.3, z - 0.05), (0, z + 0.06), (0.3, z - 0.05), (0.3, z - 0.01), (0, z + 0.1), (-0.3, z - 0.01)], -e0, e0, col, dark))
    for s in (-1, 1):
        y = s * e0
        for pa, pb in segs:
            out.append(kit.prism("rake", [(pa[0], pa[1] - 0.2), (pb[0], pb[1] - 0.2), (pb[0], pb[1] + t + 0.01), (pa[0], pa[1] + t + 0.01)],
                                 min(y, y - s * 0.08), max(y, y - s * 0.08), col, white))
    # The hood over the hay door, the hay arm under it.
    out.append(kit.prism("hood", [(-1.4, 7.55), (0.0, 8.2), (1.4, 7.55), (1.4, 7.67), (0.0, 8.32), (-1.4, 7.67)], BL - 0.1, BL + 1.3, col, tin))
    out.append(kit.tube("hay_arm", [(0, BL + 1.15, 7.6), (0, BL + 1.15, 7.0)], 0.035, col, dark, n=4))
    # Two cupolas on the ridge, louvered, under little pyramid caps; a vane on the +Y one.
    for yc in (-4.5, 4.5):
        out.append(kit.box("cupola", -0.6, 0.6, yc - 0.6, yc + 0.6, 8.9, 9.9, col, white))
        for k in range(3):
            zz = 9.2 + k * 0.2
            for s in (-1, 1):
                out.append(kit.box("louver", s * 0.61 - 0.02, s * 0.61 + 0.02, yc - 0.45, yc + 0.45, zz, zz + 0.08, col, dark))
        cap = kit.lathe("cupola_cap", [(0.0, 1.15), (0.55, 0.0)], col, tin, n=4, axis='Z')
        out.append(kit.place(cap, (0, yc, 9.9), (0, 0, 0.7853982)))
    out.append(kit.tube("vane", [(0, 4.5, 10.4), (0, 4.5, 11.0)], 0.02, col, dark, n=4))
    out.append(kit.tube("arrow", [(-0.45, 4.5, 10.85), (0.45, 4.5, 10.85)], 0.025, col, dark, n=4))
    return out


MODELS = {"barn_country": barn_country, "barn_country_loft": barn_country_loft, "barn_country_roof": barn_country_roof}
