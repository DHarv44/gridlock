"""Homeless camps under the rail viaduct (docs/PLAN.md, homeless camps): tents, tarps over carts,
cardboard and pallet shelters, mattresses, bags, bottles, crates and a burn barrel. Part of the
`park` set; the game places them, makes them solid and lights the barrel's fire.

Each stands on the origin, Z up, its opening toward +X, at real size (m). Lived-in, not new: faded
and sagging cloth, rain-dark cardboard, stains, nothing square. All matte, few triangles: camps
repeat across the city. The barrel's coals are `camp_coals` (role `lamp`: they glow at night); its
fire's center is (0, 0, 0.9)."""
import math

import kit
import materials as M
from camp_parts import (bottle, can, cart, crate, duffel, pallet, sheet, span, surface, trash_bag,
                        wear)


def tent_dome(col):
    """A two-person dome tent, sun-faded, one panel caved in: two crossed poles, its door open on
    the dark inside, a sleeping bag rolled at the door, a patch of tape on the side."""
    a, b, H = 1.05, 0.75, 1.1
    nyl = M.get("camp_nylon")

    def at(th, t):
        # A rounded rectangle shrinking up to the crown; the panels between the poles sag in.
        sag = 1 - 0.06 * (1 + math.cos(4 * th)) / 2 - (0.07 if 2.0 < th < 2.9 else 0.0) * math.sin(math.pi * t)
        s = math.sqrt(max(0.0, 1 - t * t)) * sag
        c, d = math.cos(th), math.sin(th)
        e = 0.6  # squarer than an ellipse
        return (a * s * math.copysign(abs(c) ** e, c), b * s * math.copysign(abs(d) ** e, d), H * t)

    n = 12
    rings = [[at(2 * math.pi * k / n, t) for k in range(n)] for t in (0.0, 0.32, 0.6, 0.82, 0.95)]
    v, f = kit.loft(rings, cap0=True, cap1=True)
    body = kit.recalc(kit.mesh("tent", v, f, col, nyl, smooth=True, sharp=60))
    wear(body, 0.012, 11)
    out = [body]
    door = [[tuple(c * 1.012 for c in at(th, t)) for th in span(-0.42 * (1 - t * 0.6), 0.42 * (1 - t * 0.6), 4)]
            for t in (0.03, 0.3, 0.55, 0.72)]
    out.append(sheet("door", door, 0.01, col, M.get("camp_dark"), up=(1, 0, 0)))
    for s in (1, -1):  # poles over the crown, corner to corner
        corner = math.atan2(s, 1.0)
        pts = [tuple(c * 1.02 for c in at(corner + (math.pi if u < 0 else 0.0), 1 - abs(u))) for u in span(-1, 1, 9)]
        out.append(kit.tube("pole", pts, 0.009, col, M.get("camp_black"), n=4))
    patch = [[tuple(c * 1.015 for c in at(th, t)) for th in span(1.45, 1.75, 2)] for t in (0.35, 0.5)]
    out.append(sheet("tape", patch, 0.004, col, M.get("camp_wire"), up=(0, 1, 0)))
    roll = kit.lathe("bag", [(-0.42, 0.0), (-0.42, 0.13), (0.42, 0.13), (0.42, 0.0)], col, M.get("camp_blanket_g"), n=8, axis='Y')
    out.append(kit.place(wear(roll, 0.015, 12, floor=-1), (1.22, 0.1, 0.12), (0, 0, 0.25)))
    return out


def tent_ridge(col):
    """An old canvas ridge tent under an olive tarp fly that sags off its poles, guy cords to the
    ground, the door end open, boots left outside."""
    L, W = 1.1, 0.8
    canvas = M.get("camp_canvas")

    def ridge(x):
        return 1.1 - 0.1 * (1 - (x / L) ** 2)

    rings = []
    for x in span(-L, L, 5):
        h = ridge(x)
        rings.append([(x, -W, 0.0), (x, -0.45, 0.5 * h - 0.05), (x, 0.0, h), (x, 0.45, 0.5 * h - 0.05), (x, W, 0.0)])
    v, f = kit.loft(rings, cap0=True, cap1=True)
    body = wear(kit.recalc(kit.mesh("tent", v, f, col, canvas)), 0.01, 21)
    out = [body]
    out.append(kit.place(kit.prism("door", [(-0.5, 0.0), (0.5, 0.0), (0.0, 0.92)], -0.006, 0.006, col, M.get("camp_dark")),
                         (L + 0.004, 0, 0), (0, 0, math.pi / 2)))

    def fly(x, y):
        sag = 0.06 * (1 - (x / 1.3) ** 2) + 0.03 * abs(math.sin(y * 4))
        return ridge(max(-L, min(L, x))) + 0.07 - abs(y) * 0.78 - sag
    out.append(wear(sheet("fly", surface(fly, span(-1.3, 1.3, 5), span(-1.0, 1.0, 5)), 0.01, col, M.get("camp_tarp_g")), 0.03, 22))
    for x in (-L - 0.05, L + 0.05):
        out.append(kit.tube("pole", [(x, 0, 0), (x, 0, ridge(L) + 0.1)], 0.012, col, M.get("camp_black"), n=4))
    cord = M.get("camp_card")
    for x, y in ((-1.3, -1.0), (1.3, -1.0), (-1.3, 1.0), (1.3, 1.0)):
        out.append(kit.tube("guy", [(x, y, fly(x, y) - 0.01), (x * 1.25, y * 1.45, 0.0)], 0.004, col, cord, n=3))
    for y in (-0.36, -0.2):  # boots by the door
        out.append(kit.box("boot", 1.25, 1.53, y - 0.05, y + 0.05, 0.0, 0.11, col, M.get("camp_black"), bev=0.02))
        out.append(kit.box("shaft", 1.25, 1.36, y - 0.05, y + 0.05, 0.1, 0.24, col, M.get("camp_black")))
    return out


def tarp_cart(col):
    """A blue tarp tied from a shopping cart's handle to a pole stuck in a bucket of rubble,
    pulled out to the ground both sides: a low shelter with bags and a blanket under it."""
    out = cart(col, (-0.95, 0.0, 0.0), math.pi)
    px = 1.4

    def tarp(x, y):
        top = 1.1 + (x + 0.5) / (px + 0.5) * 0.24
        top -= 0.22 * math.sin(math.pi * (x + 0.5) / (px + 0.5))  # it sags between its ties
        side = 1 - (abs(y) / 1.05) ** 1.1
        belly = 0.08 * math.sin(math.pi * min(1.0, abs(y) / 1.05))  # and bellies in down each side
        return max(0.04, top * side - belly) + 0.035 * math.sin(3 * x + 2 * y)
    out.append(wear(sheet("tarp", surface(tarp, span(-0.5, px + 0.1, 6), span(-1.05, 1.05, 5)), 0.01, col, M.get("camp_tarp")), 0.025, 31))
    out.append(kit.tube("pole", [(px, 0, 0.3), (px, 0, 1.42)], 0.016, col, M.get("camp_pallet"), n=5))
    out.append(kit.lathe("bucket", [(0.0, 0.0), (0.0, 0.12), (0.32, 0.15), (0.32, 0.0)], col, M.get("camp_black"), n=8, axis='Z', at=(px, 0, 0)))
    out.append(trash_bag("bag", (0.3, -0.35, 0.0), 0.55, 32, col))
    out += duffel("duffel", (0.5, 0.3, 0.0), 0.3, col)
    blanket = surface(lambda x, y: 0.025 + 0.04 * math.sin(4 * x) * math.cos(5 * y), span(-0.1, 0.9, 4), span(-0.1, 0.55, 3))
    out.append(sheet("blanket", blanket, 0.02, col, M.get("camp_blanket")))
    return out


def loaded_cart(col):
    """A shopping cart piled with someone's things: bags over the rim, a blanket hung off the side."""
    out = cart(col)
    out.append(trash_bag("bag", (0.15, -0.08, 0.5), 0.55, 41, col))
    out.append(trash_bag("bag", (-0.18, 0.1, 0.5), 0.5, 42, col, mat="camp_duffel"))
    out += duffel("duffel", (0.05, 0.0, 0.98), 0.1, col)

    def drape(x, y):
        return 1.0 + 0.04 * math.sin(6 * x) if y < 0.27 else 1.0 - (y - 0.27) * 9
    out.append(sheet("blanket", surface(drape, span(-0.35, 0.4, 4), [0.05, 0.2, 0.28, 0.31, 0.32]), 0.015, col,
                     M.get("camp_blanket_g"), up=(0, 1, 1)))
    return out


def cardboard(col):
    """A refrigerator box laid on its side, open to +X with its flaps pushed out, the roof
    rain-dark and bowed, a flattened sheet on top held down by a brick, a blanket inside."""
    card, wet = M.get("camp_card"), M.get("camp_card_dk")
    L, W, H, t = 1.0, 0.5, 0.85, 0.012
    out = [kit.box("floor", -L - 0.1, L + 0.35, -W - 0.1, W + 0.1, 0.0, t, col, card)]
    for y in (-W, W - t):
        out.append(wear(kit.box("wall", -L, L, y, y + t, t, H, col, card), 0.012, 51))
    out.append(kit.box("back", -L, -L + t, -W, W, t, H, col, card))
    roof = surface(lambda x, y: H + 0.012 - 0.09 * (1 - (y / W) ** 2) * (1 - (x / L) ** 2), span(-L, L, 5), span(-W, W, 4))
    out.append(sheet("roof", roof, t, col, wet))
    def lid_z(x, y):
        return H + 0.03 - 0.08 * (1 - min(1.0, (y / W) ** 2)) * (1 - min(1.0, (x / L) ** 2))
    out.append(sheet("lid", surface(lid_z, span(-0.6, 0.4, 3), span(-0.55, 0.45, 3)), t, col, card))
    brick = kit.box("brick", -0.1, 0.1, -0.05, 0.05, 0.0, 0.065, col, M.get("camp_brick"))
    out.append(kit.place(brick, (-0.1, 0.05, lid_z(-0.1, 0.05) - 0.005), (0, 0, 0.4)))
    for s in (-1, 1):  # side flaps swung out
        flap = kit.box("flap", 0.0, 0.42, -t / 2, t / 2, t, H - 0.02, col, card)
        out.append(kit.place(flap, (L, s * W, 0), (0, 0, s * 0.55)))
    top = kit.box("topflap", 0.0, 0.4, -W, W, -t / 2, t / 2, col, wet)
    out.append(kit.place(top, (L, 0, H), (0, math.radians(70), 0)))
    blanket = surface(lambda x, y: 0.04 + 0.05 * math.sin(5 * x + 1) * math.cos(4 * y), span(-0.9, 1.15, 5), span(-0.4, 0.4, 3))
    out.append(sheet("blanket", blanket, 0.02, col, M.get("camp_blanket")))
    return out


def pallet_shelter(col):
    """Three pallets stood on edge for walls, one laid for a floor, an olive tarp over the top
    weighed down with bricks and hanging off the sides."""
    # A pallet is built flat (1.2 long in x, 1.0 wide in y, deck up); stood on its long edge it is
    # 1.0 tall, its deck facing into the shelter.
    up = math.radians(90)
    out = [pallet("floor", col, (-0.2, 0.0, 0.0), (0, 0, 0))]
    out.append(pallet("back", col, (-0.97, 0.0, 0.5), (up, 0, up)))
    for s in (-1, 1):
        out.append(pallet("side", col, (-0.2, s * 0.65, 0.5), (s * up, 0, s * 0.03)))

    def tarp(x, y):
        z = 1.05 - 0.07 * (1 - (y / 0.66) ** 2) if abs(y) < 0.66 else 1.05 - (abs(y) - 0.66) * 2.2
        return z - (0.3 * (x - 0.4) / 0.35 if x > 0.4 else 0.0)
    out.append(wear(sheet("tarp", surface(tarp, span(-1.05, 0.75, 5), span(-0.95, 0.95, 7)), 0.01, col, M.get("camp_tarp_g")), 0.02, 61))
    for x, y in ((-0.75, -0.66), (0.15, 0.66)):
        out.append(kit.place(kit.box("brick", -0.1, 0.1, -0.05, 0.05, 0.0, 0.065, col, M.get("camp_brick")), (x, y, 1.03), (0, 0, 0.3)))
    out.append(kit.box("card", -0.7, 0.4, -0.5, 0.5, 0.144, 0.156, col, M.get("camp_card")))
    return out


def mattress(col):
    """A stained single mattress on flattened cardboard, a blanket kicked back, a pillow."""
    def top(x, y):
        return 0.21 - 0.025 * (1 - (x / 0.95) ** 2) * (1 - (y / 0.48) ** 2) + 0.006 * math.sin(7 * x)
    out = [kit.box("card", -1.05, 1.0, -0.6, 0.55, 0.0, 0.012, col, M.get("camp_card_dk")),
           kit.place(kit.box("card", -0.5, 0.5, -0.4, 0.4, 0.0, 0.01, col, M.get("camp_card")), (0.7, 0.35, 0.002), (0, 0, 0.3))]
    out.append(sheet("mattress", surface(top, span(-0.95, 0.95, 6), span(-0.48, 0.48, 4)), 0.19, col, M.get("camp_mattress")))
    for (x0, x1), (y0, y1) in (((-0.6, -0.1), (-0.3, 0.1)), ((0.3, 0.7), (0.05, 0.35))):
        out.append(sheet("stain", surface(lambda x, y: top(x, y) + 0.005, span(x0, x1, 3), span(y0, y1, 3)), 0.004, col, M.get("camp_stain")))

    def blanket(x, y):
        on = top(min(0.94, x), max(-0.47, min(0.47, y))) + 0.03 + 0.05 * math.sin(6 * x) * (x > 0.1)
        return on if y < 0.5 else max(0.02, on - (y - 0.5) * 2.4)
    out.append(sheet("blanket", surface(blanket, span(-0.2, 0.95, 5), span(-0.5, 0.62, 5)), 0.025, col, M.get("camp_blanket"), up=(0, 1, 1)))
    pillow = kit.box("pillow", -0.16, 0.16, -0.27, 0.27, 0.0, 0.1, col, M.get("camp_mattress"), bev=0.04)
    out.append(kit.place(pillow, (-0.75, 0.0, 0.19), (0, 0, 0.12)))
    return out


def bags(col):
    """Trash bags heaped against each other and a duffel: a camp's belongings."""
    out = [trash_bag("bag", (0.0, 0.0, 0.0), 0.62, 71, col), trash_bag("bag", (-0.35, 0.25, 0.0), 0.5, 72, col),
           trash_bag("bag", (0.25, 0.3, 0.0), 0.42, 73, col, lean=0.3)]
    out += duffel("duffel", (-0.2, -0.32, 0.0), -0.4, col)
    return out


def bottles(col):
    """Empties: green and brown bottles standing and fallen, cans, one crushed, a paper sack."""
    out = [bottle("b", (0.0, 0.0, 0.0), (0, 0, 0), col), bottle("b", (0.12, 0.08, 0.0), (0, 0, 0), col, "camp_bottle_b", 0.25),
           bottle("b", (-0.15, 0.12, 0.036), (math.pi / 2, 0, 0.6), col), bottle("b", (0.1, -0.15, 0.03), (math.pi / 2, 0, 2.2), col, "camp_bottle_b", 0.25),
           can("c", (0.22, 0.0, 0.0), (0, 0, 0), col), can("c", (-0.05, -0.12, 0.033), (math.pi / 2, 0, 1.0), col),
           can("c", (0.2, 0.18, 0.0), (0, 0, 0.5), col, crushed=True)]
    sack = kit.box("sack", -0.07, 0.07, -0.045, 0.045, 0.0, 0.22, col, M.get("camp_card"))
    out.append(kit.place(wear(sack, 0.01, 81, floor=0.05), (-0.22, -0.05, 0.0), (0, 0, 0.3)))
    out.append(bottle("b", (-0.22, -0.05, 0.0), (0, 0, 0), col))
    return out


def crates(col):
    """Two milk crates turned over for seats, a folded blanket on one."""
    out = crate("crate", col, (0.0, -0.2, 0.0), 0.1, "camp_crate_b") + crate("crate", col, (0.05, 0.22, 0.0), -0.25, "camp_crate_r")
    out.append(kit.place(kit.box("cushion", -0.15, 0.15, -0.14, 0.14, 0.0, 0.04, col, M.get("camp_blanket_g"), bev=0.012), (0.0, -0.2, 0.28), (0, 0, 0.3)))
    return out


def barrel(col):
    """A 55-gallon drum burned through: rust below, charred black at the rim, vent holes knocked
    in low down, a rebar grill across the top, coals and the ends of burning boards inside."""
    rust, char = M.get("camp_rust"), M.get("camp_char")
    low = kit.lathe("drum", [(0.0, 0.0), (0.0, 0.29), (0.02, 0.3), (0.28, 0.3), (0.3, 0.312), (0.32, 0.3), (0.58, 0.3),
                             (0.6, 0.312), (0.62, 0.3), (0.72, 0.3), (0.72, 0.0)], col, rust, n=12, axis='Z')
    up = kit.lathe("rim", [(0.72, 0.3), (0.88, 0.298), (0.9, 0.29), (0.9, 0.282), (0.72, 0.282)],
                   col, char, n=12, axis='Z', caps=False)
    out = [wear(low, 0.006, 91), up]
    for k in range(4):
        a = k * math.pi / 2 + 0.4
        hole = kit.box("vent", -0.012, 0.012, -0.05, 0.05, 0.08, 0.15, col, char)
        out.append(kit.place(hole, (0.296 * math.cos(a), 0.296 * math.sin(a), 0.0), (0, 0, a)))
    out.append(kit.lathe("coals", [(0.7, 0.0), (0.7, 0.278), (0.76, 0.2), (0.79, 0.0)], col, M.get("camp_coals"), n=8, axis='Z'))
    for k, (x, y, lean) in enumerate(((0.08, -0.05, 0.5), (-0.1, 0.06, -0.6), (0.0, 0.12, 0.3))):
        board = kit.box("board", -0.02, 0.02, -0.05, 0.05, 0.0, 0.32, col, char if k else M.get("camp_pallet"))
        out.append(kit.place(board, (x, y, 0.72), (lean, lean * 0.5, k * 1.1)))
    for y in (-0.12, 0.12):
        out.append(kit.tube("grill", [(-0.3, y, 0.905), (0.3, y, 0.905)], 0.008, col, char, n=4))
    return out


MODELS = {"camp_tent_dome": tent_dome, "camp_tent_ridge": tent_ridge, "camp_tarp_cart": tarp_cart,
          "camp_cart": loaded_cart, "camp_cardboard": cardboard, "camp_pallet": pallet_shelter,
          "camp_mattress": mattress, "camp_bags": bags, "camp_bottles": bottles, "camp_crates": crates,
          "camp_barrel": barrel}
