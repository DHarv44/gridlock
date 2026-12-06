"""The farmhouse (world/farms.ts stands it nearest the road on its lawn; pack id farmhouse_country in
country.ts): a two-story frame house, its ridge along the road, a porch across the whole front.
  farmhouse_country  clapboard in the pack's cream (role `paint`, ru_fm_house) on a stone footing,
                     white corner boards and trim, barn-red shutters on the front, a dark shingle roof
                     with a brick chimney and a TV antenna out back; the porch: gray floor, white
                     posts and railings, a shed roof, two steps, a swing; a back door with a stoop.
                     Some windows are role `lamp` (ru_fm_lit): dark by day, lit at night, so the
                     house looks lived in; the porch light and the back door's are lamps too.
12 m along the road (Y), 10 deep (X), 7.4 m to the ridge (the chimney 7.9, the antenna 8.6), on the
origin, Z up, its front (+X) toward the road."""
import kit
import rural_materials as R
import trailer_parts as P

X0, X1, HY = -4.6, 2.0, 5.6      # the house block: back wall, front wall, half its length
FOOT, BELT, EAVE, RIDGE = 0.5, 2.9, 5.3, 7.2
CX = (X0 + X1) / 2               # the ridge line
PORCH, PORCH_TOP = 4.3, 3.35     # the porch's front edge, its roof where it meets the wall
FRONT_LIT, SIDE_LIT, BACK_LIT = {-2.2, -4.3}, {0.6}, {2.5}
UP_LIT = {2.2}


def _pitch(x):
    """The main roof's height over x."""
    return EAVE + (RIDGE - EAVE) * (1 - abs(x - CX) / (X1 - CX))


def _shell(out, col):
    paint, white, stone = R.get("ru_fm_house"), R.get("ru_tr_trim"), R.get("ru_fm_stone")
    out.append(kit.box("walls", X0, X1, -HY, HY, FOOT, EAVE, col, paint))
    out.append(kit.box("footing", X0 - 0.05, X1 + 0.05, -HY - 0.05, HY + 0.05, 0.0, FOOT, col, stone))
    for s in (-1, 1):
        y = s * HY
        out.append(kit.prism("gable", [(X0, EAVE), (X1, EAVE), (CX, RIDGE)], min(y, y - s * 0.02), max(y, y - s * 0.02), col, paint))
    for x in (X0, X1):
        for y in (-HY, HY):
            out.append(kit.box("corner", x - 0.08, x + 0.08, y - 0.08, y + 0.08, FOOT, EAVE, col, white))
    # The belt between the floors and the frieze under the eaves, front and back.
    for x in (X0, X1):
        for z0, z1 in ((BELT - 0.06, BELT + 0.06), (EAVE - 0.3, EAVE)):
            out.append(kit.box("trim", x - 0.04, x + 0.04, -HY, HY, z0, z1, col, white))


def _windows(out, col):
    def win(face, plane, along, z0, z1, w, lit, shut=False):
        P.window(out, col, face, plane, along, z0, z1, w, glass="ru_fm_lit" if lit else "ru_fm_pane")
        # The sashes' meeting rail and the middle bar: white, so a window reads as a window.
        zm = (z0 + z1) / 2
        out.append(P._slab("muntin", face, plane, along, w / 2, 0.0, 0.06, zm - 0.035, zm + 0.035, col, R.get("ru_tr_trim")))
        out.append(P._slab("muntin", face, plane, along, 0.03, 0.0, 0.06, z0, z1, col, R.get("ru_tr_trim")))
        if shut:
            for d in (-1, 1):
                out.append(P._slab("shutter", face, plane, along + d * (w / 2 + 0.28), 0.2, -0.01, 0.04, z0, z1, col, R.get("ru_fm_shutter")))
    for y in (-4.3, -2.2, 2.2, 4.3):
        win("+x", X1, y, 1.1, 2.55, 0.95, y in FRONT_LIT, True)
    for y in (-4.3, -2.2, 0.0, 2.2, 4.3):
        win("+x", X1, y, 3.45, 4.75, 0.9, y in UP_LIT, True)
    for s, face in ((-1, "-y"), (1, "+y")):
        for x in (-3.2, 0.6):
            win(face, s * HY, x, 1.1, 2.55, 0.95, s > 0 and x in SIDE_LIT)
            win(face, s * HY, x, 3.45, 4.75, 0.9, False)
        win(face, s * HY, CX, 5.6, 6.35, 0.6, False)
    for y in (-3.5, 2.5):
        win("-x", X0, y, 1.1, 2.55, 0.95, y in BACK_LIT)
    for y in (-3.5, 0.0, 3.5):
        win("-x", X0, y, 3.45, 4.75, 0.9, False)


def _roof(out, col):
    shingle, white = R.get("ru_tr_shingle"), R.get("ru_tr_trim")
    ov, eo, t = 0.4, 0.3, 0.14
    slope = (RIDGE - EAVE) / (X1 - CX)
    for xe in (X0 - ov, X1 + ov):
        pa = (xe, EAVE - ov * slope)
        out.append(kit.prism("roof", [pa, (CX, RIDGE), (CX, RIDGE + t), (pa[0], pa[1] + t)], -HY - eo, HY + eo, col, shingle))
        out.append(kit.prism("fascia", [(pa[0], pa[1] - 0.16), (pa[0] + (0.04 if xe > CX else -0.04), pa[1] - 0.16), (pa[0] + (0.04 if xe > CX else -0.04), pa[1] + t), pa],
                             -HY - eo, HY + eo, col, white))
    z = RIDGE + t
    out.append(kit.prism("ridge", [(CX - 0.22, z - 0.05), (CX, z + 0.05), (CX + 0.22, z - 0.05), (CX + 0.22, z - 0.01), (CX, z + 0.09), (CX - 0.22, z - 0.01)],
                         -HY - eo, HY + eo, col, R.get("ru_tr_ridge")))
    # The rakes down the gable ends.
    for s in (-1, 1):
        y = s * (HY + eo)
        for xe in (X0 - ov, X1 + ov):
            pa = (xe, EAVE - ov * slope)
            out.append(kit.prism("rake", [(pa[0], pa[1] - 0.18), (CX, RIDGE - 0.18), (CX, RIDGE + t + 0.01), (pa[0], pa[1] + t + 0.01)],
                                 min(y, y - s * 0.06), max(y, y - s * 0.06), col, white))
    # The chimney through the ridge, the antenna on the back slope.
    brick = R.get("ru_fm_brick")
    out.append(kit.box("chimney", CX - 0.4, CX + 0.4, 3.4, 4.1, EAVE, 7.75, col, brick))
    out.append(kit.box("chimney_cap", CX - 0.48, CX + 0.48, 3.32, 4.18, 7.75, 7.9, col, R.get("ru_fm_stone")))
    dark = R.get("ru_tr_dark")
    ax, ay = CX - 1.6, -3.0
    out.append(kit.tube("antenna", [(ax, ay, _pitch(ax) + 0.1), (ax, ay, 8.6)], 0.03, col, dark, n=4))
    for k, z in enumerate((7.9, 8.2, 8.45)):
        h = 0.9 - k * 0.25
        out.append(kit.tube("element", [(ax, ay - h, z), (ax, ay + h, z)], 0.015, col, dark, n=3))
    out.append(kit.tube("boom", [(ax - 0.7, ay, 8.2), (ax + 0.5, ay, 8.2)], 0.015, col, dark, n=3))


def _porch(out, col):
    white, floor, shingle = R.get("ru_tr_trim"), R.get("ru_fm_porch"), R.get("ru_tr_shingle")
    out.append(kit.box("porch", X1, PORCH, -HY, HY, 0.0, FOOT, col, floor))
    out.append(kit.box("porch_skirt", PORCH - 0.02, PORCH + 0.01, -HY, HY, 0.0, FOOT - 0.08, col, R.get("ru_fm_wains")))
    pts = ((PORCH - 0.15, -HY + 0.15), (PORCH - 0.15, -0.95), (PORCH - 0.15, 0.95), (PORCH - 0.15, HY - 0.15))
    for x, y in pts:
        out.append(kit.box("porch_post", x - 0.1, x + 0.1, y - 0.1, y + 0.1, FOOT, 3.05, col, white))
    P.rail(out, col, [(X1 + 0.1, -HY + 0.15), pts[0], pts[1]], FOOT, mat="ru_tr_trim")
    P.rail(out, col, [pts[2], pts[3], (X1 + 0.1, HY - 0.15)], FOOT, mat="ru_tr_trim")
    # The shed roof over it, its fascia.
    ze = 2.95
    out.append(kit.prism("porch_roof", [(X1, PORCH_TOP), (PORCH + 0.3, ze), (PORCH + 0.3, ze + 0.12), (X1, PORCH_TOP + 0.12)], -HY - 0.25, HY + 0.25, col, shingle))
    out.append(kit.box("porch_beam", PORCH - 0.3, PORCH + 0.3, -HY - 0.25, HY + 0.25, ze - 0.2, ze + 0.02, col, white))
    P.steps(out, col, "+x", PORCH, 0.0, FOOT, 2, 0.32, 1.7, mat="ru_fm_porch")
    # The front door, its light; a swing hung at the +Y end.
    P.door(out, col, "+x", X1, 0.0, FOOT, skin="ru_fm_shutter")
    P.lamp(out, col, "+x", X1, 0.75, 2.4)
    wood = R.get("ru_tr_wood")
    sx, sy = X1 + 1.2, 3.6
    out.append(kit.box("swing", sx - 0.25, sx + 0.25, sy - 0.75, sy + 0.75, 0.95, 1.02, col, wood))
    out.append(kit.box("swing_back", sx - 0.27, sx - 0.2, sy - 0.75, sy + 0.75, 1.02, 1.45, col, wood))
    for y in (sy - 0.7, sy + 0.7):
        out.append(kit.tube("chain", [(sx, y, 1.02), (sx, y, 3.0)], 0.012, col, R.get("ru_tr_dark"), n=3))


def _back(out, col):
    P.door(out, col, "-x", X0, -0.8, FOOT)
    out.append(kit.box("stoop", X0 - 0.45, X0, -1.5, -0.1, 0.0, FOOT - 0.02, col, R.get("ru_fm_stone")))
    P.lamp(out, col, "-x", X0, -1.55, 2.4)
    P.meter(out, col, "-y", -HY, -1.5)


def farmhouse_country(col):
    out = []
    _shell(out, col)
    _windows(out, col)
    _roof(out, col)
    _porch(out, col)
    _back(out, col)
    return out


MODELS = {"farmhouse_country": farmhouse_country}
