"""Trailer homes for the trailer-park zone (Pine Acres, Shady Rest; docs/ARTIST-3.md). Each stands on
the origin, Z up, its narrow end and front toward +X (the lane), 18 m long along X and stretched by
the view to its lot's depth: single-wides 4.9 m wide (Y), double-wides 8.2 m, about 3.8 m high.
Decks and porches sit on the lane end, inside the 18 m, since the lots leave little room at the sides.
  trailer_single         an older single-wide: ribbed cream skin with a brown stripe, light crowned
                         metal roof, skirting, the tow tongue still on, wooden steps, a window AC unit
  trailer_single_deck    a newer one: blue lap siding, low shingled gable, a front deck, a dish
  trailer_single_blocks  the rough one: on cinder blocks with its axles showing, rusted roof under a
                         blue tarp held down with tires, a boarded window, metal steps
  trailer_double         a double-wide: tan lap siding, shutters, a covered front porch
  trailer_double_deck    a gray double-wide: an open deck on half the front, a dish, an AC unit out back"""
import math

import kit
import rural_materials as R
import trailer_parts as P

L = 9.0          # half the length: every home spans x -9..9 with its porch and tongue
HW1, HW2 = 2.45, 4.1


def _body(out, col, x0, x1, hw, zb, zt, skin):
    out.append(kit.box("walls", x0, x1, -hw, hw, zb, zt, col, R.get(skin)))
    out.append(kit.box("drip", x0 - 0.02, x1 + 0.02, -hw - 0.02, hw + 0.02, zb, zb + 0.08, col, R.get("ru_tr_trim")))


def trailer_single(col):
    x0, x1, hw, zb, zt = -L, L - 1.2, HW1, 0.72, 3.3
    out = []
    _body(out, col, x0, x1, hw, zb, zt, "ru_tr_cream")
    P.ribs(out, col, "ru_tr_cream", x0, x1, hw, zb + 0.08, zt - 0.05)
    out.append(kit.box("stripe", x0 - 0.02, x1 + 0.02, -hw - 0.02, hw + 0.02, 1.98, 2.16, col, R.get("ru_tr_stripe")))
    P.crown_roof(out, col, x0, x1, hw, zt, "ru_tr_roof")
    P.skirt(out, col, x0, x1, hw, zb)
    P.tongue(out, col, x1, 0.62)
    for y in (-1.15, 1.15):
        P.window(out, col, "+x", x1, y, 1.3, 2.45, 1.3)
    P.window(out, col, "-x", x0, 0.0, 1.6, 2.4, 0.9)
    for x, w, z0 in ((5.6, 1.6, 1.3), (0.6, 1.0, 1.4), (-2.6, 0.6, 2.0), (-6.0, 1.0, 1.4)):
        P.window(out, col, "+y", hw, x, z0, 2.5, w)
    for x, w, z0 in ((5.0, 1.6, 1.3), (-2.0, 1.0, 1.4), (-6.4, 1.0, 1.4)):
        P.window(out, col, "-y", -hw, x, z0, 2.5, w)
    P.ac_unit(out, col, "-y", -hw, 1.4, 1.45)
    P.door(out, col, "+y", hw, 3.2, zb)
    P.lamp(out, col, "+y", hw, 2.55, 2.35)
    P.steps(out, col, "+y", hw, 3.2, zb, 3, 0.2, 1.1)
    P.awning(out, col, "+y", hw, 3.2, 1.6, 2.98)
    P.seams(out, col, x0, x1, hw, zt)
    P.vents(out, col, [(-1.6, 0.6, _crown_z(zt, 0.6)), (-3.0, -0.9, _crown_z(zt, 0.9)), (4.4, -0.4, _crown_z(zt, 0.4))])
    P.meter(out, col, "-y", -hw, -4.2)
    return out


def _crown_z(zt, y, crown=0.24, edge=HW1 + 0.07):
    """The top of a crowned roof (P.crown_roof) at |y| from its middle."""
    return zt + 0.08 + crown * (1 - abs(y) / edge)


def _gable_z(zt, zr, hw, y, over=0.3):
    """The top of a pitched roof (P.gable_roof) at |y| from its ridge."""
    drop = (zr - zt) * over / hw
    return zr + 0.12 - (zr - zt + drop) * abs(y) / (hw + over)


def trailer_single_deck(col):
    x0, x1, hw, zb, zt = -L, L - 2.8, HW1, 0.7, 3.1
    out = []
    _body(out, col, x0, x1, hw, zb, zt, "ru_tr_blue")
    P.lap(out, col, "ru_tr_trim", x0, x1, hw, zb + 0.08, zt)
    P.corners(out, col, x0, x1, hw, zb, zt)
    P.gable_roof(out, col, x0, x1, hw, zt, 3.75, "ru_tr_shingle", "ru_tr_blue", over=0.25, front=0.25)
    P.skirt(out, col, x0, x1, hw, zb, mat="ru_tr_trim")
    P.door(out, col, "+x", x1, 1.0, zb)
    P.lamp(out, col, "+x", x1, 1.75, 2.35)
    P.window(out, col, "+x", x1, -1.2, 1.3, 2.4, 1.4)
    for x, w in ((4.2, 1.4), (0.8, 1.0), (-3.0, 0.6), (-6.2, 1.0)):
        P.window(out, col, "+y", hw, x, 1.4 if w > 0.7 else 2.0, 2.45, w)
        P.window(out, col, "-y", -hw, x - 0.6, 1.4 if w > 0.7 else 2.0, 2.45, w)
    # The deck across the front end, its steps down to the lane in the middle.
    d1 = L - 0.6
    out.append(kit.box("deck", x1, d1, -hw, hw, zb - 0.16, zb - 0.04, col, R.get("ru_tr_wood")))
    for y in (-hw + 0.1, hw - 0.1):
        out.append(kit.box("joist", x1, d1, y - 0.05, y + 0.05, 0.0, zb - 0.16, col, R.get("ru_tr_wood")))
    P.rail(out, col, [(x1 + 0.05, -hw + 0.05), (d1 - 0.05, -hw + 0.05), (d1 - 0.05, -0.6)], zb - 0.04)
    P.rail(out, col, [(x1 + 0.05, hw - 0.05), (d1 - 0.05, hw - 0.05), (d1 - 0.05, 0.6)], zb - 0.04)
    P.steps(out, col, "+x", d1, 0.0, zb - 0.04, 3, 0.2, 1.1)
    P.dish(out, col, x1 - 1.2, -1.4, 3.45, math.radians(20))
    P.vents(out, col, [(-2.0, 1.0, _gable_z(zt, 3.75, hw, 1.0, 0.25)), (-4.6, -1.2, _gable_z(zt, 3.75, hw, 1.2, 0.25))])
    P.ac_unit(out, col, "-y", -hw, 2.0, 1.45)
    P.meter(out, col, "-y", -hw, -5.0)
    return out


def trailer_single_blocks(col):
    x0, x1, hw, zb, zt = -L, L - 1.2, HW1, 0.72, 3.3
    out = []
    _body(out, col, x0, x1, hw, zb, zt, "ru_tr_sage")
    P.ribs(out, col, "ru_tr_sage", x0, x1, hw, zb + 0.08, zt - 0.05)
    P.crown_roof(out, col, x0, x1, hw, zt, "ru_tr_rust")
    # A tarp over the leaking middle of the roof, draped over the edges, weighted with old tires.
    a, b, y = -3.6, 1.8, hw + 0.1
    out.append(P.along_x("tarp", [(-y, zt - 0.35), (-hw + 0.3, zt + 0.17), (0, zt + 0.36), (hw - 0.3, zt + 0.17), (y, zt - 0.35),
                                  (y + 0.03, zt - 0.35), (hw - 0.3, zt + 0.21), (0, zt + 0.40), (-hw + 0.3, zt + 0.21), (-y - 0.03, zt - 0.35)],
                         a, b, col, R.get("ru_tr_tarp")))
    for x, yy in ((-2.6, -1.1), (0.9, 0.9), (-0.6, -0.2)):
        t = kit.lathe("roof_tire", [(0.0, 0.17), (0.0, 0.32), (0.18, 0.32), (0.18, 0.17)], col, R.get("ru_tr_dark"), n=10, axis='Z')
        out.append(kit.place(t, (x, yy, zt + 0.32 - abs(yy) * 0.07)))
    P.chassis(out, col, x0, x1, zb)
    P.tongue(out, col, x1, 0.62)
    for y in (-1.15, 1.15):
        P.window(out, col, "+x", x1, y, 1.3, 2.45, 1.3)
    P.window(out, col, "+y", hw, 5.6, 1.3, 2.5, 1.6)
    P.window(out, col, "+y", hw, 0.6, 1.4, 2.5, 1.0, glass="ru_tr_wood")    # boarded over
    P.window(out, col, "+y", hw, -6.0, 1.4, 2.5, 1.0)
    for x in (5.0, -2.0, -6.4):
        P.window(out, col, "-y", -hw, x, 1.4, 2.5, 1.0)
    P.door(out, col, "+y", hw, 3.2, zb, skin="ru_tr_sage")
    P.steps(out, col, "+y", hw, 3.2, zb, 3, 0.2, 0.9, mat="ru_tr_dark")
    out.append(kit.tube("handrail", [(3.75, hw + 0.6, 0.9), (3.75, hw + 0.05, zb + 0.95)], 0.025, col, R.get("ru_tr_dark"), n=4))
    P.dish(out, col, -7.6, 1.6, zt + 0.15, math.radians(-30))
    P.seams(out, col, x0, x1, hw, zt)
    P.vents(out, col, [(-5.4, 0.5, _crown_z(zt, 0.5)), (4.0, -0.7, _crown_z(zt, 0.7))])
    P.meter(out, col, "-y", -hw, -4.2)
    return out


def trailer_double(col):
    x0, x1, hw, zb, zt = -L, L - 2.6, HW2, 0.62, 3.0
    out = []
    _body(out, col, x0, x1, hw, zb, zt, "ru_tr_tan")
    P.lap(out, col, "ru_tr_trim", x0, x1, hw, zb + 0.08, zt)
    P.corners(out, col, x0, x1, hw, zb, zt)
    P.gable_roof(out, col, x0, x1, hw, zt, 3.8, "ru_tr_brown", "ru_tr_tan", over=0.3, front=0.0)
    P.skirt(out, col, x0, x1, hw, zb)
    P.door(out, col, "+x", x1, -1.5, zb)
    P.lamp(out, col, "+x", x1, -0.75, 2.3)
    P.window(out, col, "+x", x1, 1.9, 1.2, 2.4, 2.0)
    for face, plane in (("+y", hw), ("-y", -hw)):
        for x in (4.0, 0.0, -4.2):
            P.window(out, col, face, plane, x, 1.3, 2.4, 1.1)
            P.shutters(out, col, face, plane, x, 1.25, 2.45, 1.1)
        P.window(out, col, face, plane, -7.4, 1.95, 2.4, 0.6)
    # The covered porch on the front end: deck, posts, its own shed roof under the main one's eave.
    d1 = L - 0.5
    out.append(kit.box("porch", x1, d1, -hw + 0.3, hw - 0.3, zb - 0.16, zb - 0.04, col, R.get("ru_tr_wood")))
    out.append(kit.box("porch_skirt", x1, d1 - 0.05, -hw + 0.35, hw - 0.35, 0.0, zb - 0.16, col, R.get("ru_tr_skirt")))
    for y in (-hw + 0.45, -1.0, 1.0, hw - 0.45):
        out.append(kit.box("porch_post", d1 - 0.2, d1 - 0.08, y - 0.06, y + 0.06, zb - 0.04, 2.72, col, R.get("ru_tr_trim")))
    out.append(kit.prism("porch_roof", [(x1, 3.0), (d1 + 0.15, 2.66), (d1 + 0.15, 2.78), (x1, 3.12)], -hw + 0.1, hw - 0.1, col, R.get("ru_tr_brown")))
    P.rail(out, col, [(d1 - 0.14, -hw + 0.45), (d1 - 0.14, -1.0)], zb - 0.04, mat="ru_tr_trim")
    P.rail(out, col, [(d1 - 0.14, 1.0), (d1 - 0.14, hw - 0.45)], zb - 0.04, mat="ru_tr_trim")
    P.steps(out, col, "+x", d1, 0.0, zb - 0.04, 2, 0.25, 1.9)
    P.vents(out, col, [(-2.4, 1.4, _gable_z(zt, 3.8, hw, 1.4)), (-5.0, -1.8, _gable_z(zt, 3.8, hw, 1.8)), (1.2, -1.0, _gable_z(zt, 3.8, hw, 1.0))])
    P.meter(out, col, "-y", -hw, -6.0)
    return out


def trailer_double_deck(col):
    x0, x1, hw, zb, zt = -L + 0.7, L - 2.2, HW2, 0.62, 3.0
    out = []
    _body(out, col, x0, x1, hw, zb, zt, "ru_tr_gray")
    P.lap(out, col, "ru_tr_trim", x0, x1, hw, zb + 0.08, zt)
    P.corners(out, col, x0, x1, hw, zb, zt)
    P.gable_roof(out, col, x0, x1, hw, zt, 3.8, "ru_tr_shingle", "ru_tr_gray", over=0.3, front=0.3)
    P.skirt(out, col, x0, x1, hw, zb)
    P.door(out, col, "+x", x1, -1.6, zb)
    P.lamp(out, col, "+x", x1, -0.85, 2.3)
    P.window(out, col, "+x", x1, 2.3, 1.25, 2.4, 1.6)
    for face, plane in (("+y", hw), ("-y", -hw)):
        for x in (4.4, 0.6, -3.4):
            P.window(out, col, face, plane, x, 1.3, 2.4, 1.2)
        P.window(out, col, face, plane, -6.6, 1.95, 2.4, 0.6)
    # An open deck on the door's half of the front, steps off its side toward the lane.
    d1 = L - 0.5
    out.append(kit.box("deck", x1, d1, -hw + 0.2, 0.4, zb - 0.16, zb - 0.04, col, R.get("ru_tr_wood")))
    out.append(kit.box("deck_skirt", x1, d1 - 0.05, -hw + 0.25, 0.35, 0.0, zb - 0.16, col, R.get("ru_tr_wood")))
    P.rail(out, col, [(x1 + 0.05, -hw + 0.25), (d1 - 0.05, -hw + 0.25), (d1 - 0.05, -2.1)], zb - 0.04)
    P.rail(out, col, [(d1 - 0.05, -0.9), (d1 - 0.05, 0.35), (x1 + 0.05, 0.35)], zb - 0.04)
    P.steps(out, col, "+x", d1, -1.5, zb - 0.04, 2, 0.25, 1.1)
    P.dish(out, col, x1 - 1.0, 2.6, 3.25, math.radians(15))
    # The AC condenser out back, on its pad.
    out.append(kit.box("ac_pad", -L, x0, -2.6, -1.4, 0.0, 0.08, col, R.get("ru_tr_block")))
    out.append(kit.box("condenser", -L + 0.05, x0 - 0.05, -2.5, -1.5, 0.08, 0.82, col, R.get("ru_tr_trim")))
    out.append(kit.lathe("fan", [(0.0, 0.32), (0.02, 0.32), (0.02, 0.0)], col, R.get("ru_tr_dark"), n=10, axis='Z', at=(-L + 0.35, -2.0, 0.82)))
    P.vents(out, col, [(-1.8, -1.5, _gable_z(zt, 3.8, hw, 1.5)), (-4.4, 1.2, _gable_z(zt, 3.8, hw, 1.2))])
    P.meter(out, col, "+y", hw, -5.6)
    return out


MODELS = {"trailer_single": trailer_single, "trailer_double": trailer_double, "trailer_single_deck": trailer_single_deck,
          "trailer_single_blocks": trailer_single_blocks, "trailer_double_deck": trailer_double_deck}
