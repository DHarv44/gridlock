"""Snow-block igloos for the homeless camps when snow lies: each takes a tent's place in the camp, on
the same footprint, so a shelter can swap between the two where it stands (Bayhaven's camps.ts sizes:
camp_tent_dome 2.1 x 1.5 x 1.1 m, camp_tent_ridge 2.3 x 1.6 x 1.2 m). Part of the `park` set with
camp.py.

  camp_igloo_dome   for the dome tent: a dome of block courses with a low entry tunnel, a blanket
                    hung half across its mouth, flattened cardboard at the door, a bedroll by it
  camp_igloo_ridge  for the ridge tent: bigger and rougher, a blue tarp thrown over its back and
                    weighted with blocks, a crate and bottles by the door

Each stands on the origin, Z up, its entry toward +X like the tents', at real size (m), the dome
toward -X and the tunnel reaching to the footprint's +X end. Few triangles: camps repeat."""
import math

import kit
import materials as M
from camp_parts import sheet, span, wear

N, COURSES = 14, 6


def dome_at(cx, rx, ry, H, phi, th, grow=1.0):
    s = math.cos(phi) * grow
    return (cx + rx * s * math.cos(th), ry * s * math.sin(th), H * math.sin(phi))


def dome(col, cx, rx, ry, H, seed):
    """Courses of snow blocks spiraling up: each course stepped a little in from the one below and
    turned half a block, so the flat-shaded facets read as staggered blocks."""
    rings = []
    for k in range(COURSES):
        p0, p1 = (math.pi / 2) * k / (COURSES + 0.6), (math.pi / 2) * (k + 1) / (COURSES + 0.6)
        ph = (k % 2) * math.pi / N
        rings.append([dome_at(cx, rx, ry, H, p0, ph + 2 * math.pi * i / N, 1.025) for i in range(N)])
        rings.append([dome_at(cx, rx, ry, H, p1, ph + 2 * math.pi * i / N) for i in range(N)])
    v, f = kit.loft(rings, cap0=False, cap1=True)
    ob = kit.recalc(kit.mesh("igloo", v, f, col, M.get("ig_snow"), smooth=False))
    return wear(ob, 0.018, seed)


def tunnel(col, x0, x1, w, h, seed):
    """The entry tunnel: a low arch of blocks from inside the dome's wall out to x1, its mouth's rim
    and the dark inside."""
    arch = lambda x, sw, sh: [(x, sw * w / 2 * math.cos(a), sh * h * math.sin(a)) for a in span(0, math.pi, 7)]
    rings = [arch(x0, 1.0, 1.0), arch((x0 + x1) / 2, 1.03, 1.02), arch((x0 + x1) / 2, 1.0, 1.0), arch(x1, 1.0, 0.95),
             arch(x1, 0.74, 0.72), arch(x1 - 0.14, 0.74, 0.72)]
    v, f = kit.loft(rings, cap0=False, cap1=False, closed=False)
    out = [wear(kit.recalc(kit.mesh("tunnel", v, f, col, M.get("ig_snow"), smooth=False)), 0.012, seed)]
    back = [(-p[1], p[2]) for p in arch(0, 0.74, 0.72)]
    out.append(kit.place(kit.prism("inside", back, -0.01, 0.01, col, M.get("camp_dark")),
                         (x1 - 0.13, 0, 0), (0, 0, math.pi / 2)))
    return out


def igloo_dome(col):
    D, W, H = 2.1, 1.5, 1.1
    rx, ry = 0.8, W / 2
    cx = -D / 2 + rx
    out = [dome(col, cx, rx, ry, H, 31)]
    out += tunnel(col, cx + rx * 0.7, D / 2, 0.66, 0.62, 32)
    # A blanket hung over half the mouth, and flattened cardboard at the door.
    flap = [[(D / 2 + 0.01, y, z) for y in span(-0.26, 0.04, 3)] for z in span(0.02, 0.5, 3)]
    out.append(wear(sheet("flap", flap, 0.012, col, M.get("camp_blanket"), up=(1, 0, 0)), 0.02, 33))
    out.append(wear(kit.box("card", 0.62, 1.04, -0.36, 0.3, 0.0, 0.015, col, M.get("camp_card_dk")), 0.01, 34))
    roll = kit.lathe("bag", [(-0.4, 0.0), (-0.4, 0.12), (0.4, 0.12), (0.4, 0.0)], col, M.get("camp_blanket_g"), n=8, axis='X')
    out.append(kit.place(wear(roll, 0.012, 35, floor=-1), (0.58, 0.55, 0.12), (0, 0, 0.12)))
    return out


def igloo_ridge(col):
    D, W, H = 2.3, 1.6, 1.2
    rx, ry = 0.88, W / 2
    cx = -D / 2 + rx
    out = [dome(col, cx, rx, ry, H, 41)]
    out += tunnel(col, cx + rx * 0.7, D / 2, 0.7, 0.66, 42)
    # A blue tarp over the back, its edges hanging loose, held down by a few blocks.
    grid = [[dome_at(cx, rx, ry, H + 0.07, phi, th, 1.09 + 0.03 * (1 - phi)) for th in span(math.pi * 0.55, math.pi * 1.45, 6)]
            for phi in span(0.18, 1.35, 5)]
    out.append(wear(sheet("tarp", grid, 0.01, col, M.get("camp_tarp")), 0.012, 43))
    for th in (math.pi * 0.62, math.pi, math.pi * 1.38):
        p = dome_at(cx, rx, ry, H, 0.3, th, 1.12)
        out.append(kit.place(kit.box("block", -0.14, 0.14, -0.09, 0.09, 0.0, 0.16, col, M.get("ig_snow")), (p[0], p[1], 0.0), (0, 0, th)))
    out.append(wear(kit.box("crate", 0.72, 1.06, 0.4, 0.74, 0.0, 0.3, col, M.get("camp_crate_b")), 0.008, 44))
    for i, (x, y) in enumerate(((0.95, -0.5), (1.05, -0.38), (0.85, -0.42))):
        out.append(kit.lathe("bottle", [(0.0, 0.035), (0.17, 0.035), (0.22, 0.012), (0.27, 0.012)], col, M.get("camp_bottle"), n=6, axis='Z', at=(x, y, 0.0)))
    return out


MODELS = {"camp_igloo_dome": igloo_dome, "camp_igloo_ridge": igloo_ridge}


def build(mid, col):
    return MODELS[mid](col)
