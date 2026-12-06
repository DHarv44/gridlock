"""Nicky Claus's sleigh (SANTA.md): North Pole Logistics' one sleigh behind eight reindeer, one
flying vehicle (`nicky_sleigh`). x forward, Blender y to the left, z up, meters about the center of
the pack's box. The reindeer are reindeer.py's, in four pairs on a gangline: Dasher and Dancer lead,
then Prancer and Vixen, Comet and Cupid, and Donder and Blitzen at the wheel, Blitzen (off side,
nearest Nicky) wearing the nose screen. They're caught mid-leap (front legs reaching, hind legs
pushing back), so the whole team and sleigh are one static mesh with no moving parts. Their coats are
`paint`; everything else keeps its color.

The sleigh: old wood, swelled and scrolled, NORTH POLE LOGISTICS hand-painted down both sides, new
chrome runners with an orange Pay Later tag, a velvet seat for Nicky (one seat: the driver's) and the
sack and the stolen boxes re-wrapped in brown paper with a red stamp behind him.

Seat (for the pack, in an 11 m box): x -4.07, y 0, cushion top z 0.92; his hands at x -3.65, z 1.2."""
import math

import kit
import materials as M
import parts
import tack
import team
from reindeer import Reindeer, leap
from sleigh import strip

TEAM = [("dasher", "dancer"), ("prancer", "vixen"), ("comet", "cupid"), ("donder", "blitzen")]  # lead first


def sleigh(xs, col):
    """The sleigh about x = xs: its own x from -1.45 (back) to +1.6 (the dash's scroll)."""
    X = lambda x: xs + x  # noqa: E731
    wood, dark, gold = M.get("wood"), M.get("wood_dark"), M.get("np_gold")
    out = []
    path = [(-1.42, 0.22), (-1.36, 0.06), (-1.2, 0.04), (0.9, 0.04), (1.25, 0.12), (1.48, 0.36), (1.52, 0.64), (1.44, 0.82),
            (1.3, 0.84), (1.24, 0.72), (1.32, 0.66)]
    ry = 0.62
    for sd in (1, -1):
        out.append(kit.tube("runner", [(X(x), sd * ry, z) for x, z in path], 0.032, col, M.get("chrome"), n=6))
        for x in (-1.0, -0.2, 0.6):
            out.append(kit.tube("knee", [(X(x), sd * ry, 0.06), (X(x + 0.04), sd * (ry - 0.04), 0.46)], 0.026, col, dark, n=5))
        out.append(kit.box("pay_later", X(0.95), X(1.13), sd * ry - 0.04 if sd > 0 else -ry - 0.045, sd * ry + 0.045 if sd > 0 else -ry + 0.04,
                           0.12, 0.2, col, M.get("rd_ad"), bev=0.008))
    for x in (-1.0, -0.2, 0.6):
        out.append(kit.box("beam", X(x - 0.04), X(x + 0.08), -ry - 0.03, ry + 0.03, 0.42, 0.48, col, dark))
    # The body: high at the back, dipping at the seat, rising to the dash; swelled sides.
    xs_l = [-1.4, -1.15, -0.6, 0.0, 0.6, 1.0, 1.22]
    zt = [1.5, 1.46, 1.1, 1.02, 1.08, 1.22, 1.32]
    zb = [0.46, 0.46, 0.46, 0.46, 0.5, 0.62, 0.8]
    ht = [0.7, 0.77, 0.8, 0.8, 0.78, 0.7, 0.58]
    hb = 0.58
    rings = [[(X(x), -t, top), (X(x), -hb, b + 0.07), (X(x), -hb + 0.07, b), (X(x), hb - 0.07, b), (X(x), hb, b + 0.07), (X(x), t, top)]
             for x, top, b, t in zip(xs_l, zt, zb, ht)]
    v, f = kit.loft(rings, closed=False)
    body = kit.recalc(kit.mesh("body", v, f, col, wood, smooth=True, sharp=50))
    body.modifiers.new("Solid", 'SOLIDIFY').thickness = 0.035
    out.append(body)
    for sd in (1, -1):
        out.append(kit.tube("rim", [(X(x), sd * t, top) for x, top, t in zip(xs_l, zt, ht)], 0.03, col, dark, n=6))
        out.append(kit.tube("trim", [(X(x), sd * (t * 0.8 + hb * 0.2 + 0.006), top * 0.8 + b * 0.2) for x, top, b, t in zip(xs_l, zt, zb, ht)],
                            0.009, col, gold, n=4))
        # NORTH POLE LOGISTICS, hand-painted on the swell.
        tilt = math.atan2(0.8 - hb, 1.02 - 0.46)
        out.append(parts.text("lettering", "NORTH POLE LOGISTICS", 0.105, (X(0.12), sd * 0.745, 0.8), (math.pi / 2 + tilt, 0, 0 if sd < 0 else math.pi),
                              col, "np_gold", depth=0.004))
    out.append(kit.tube("rim", [(X(xs_l[0]), -ht[0], zt[0]), (X(xs_l[0]), ht[0], zt[0])], 0.03, col, dark, n=6))
    # The dash: a board rising from the nose and rolling forward into a scroll.
    scroll = [(1.16, 0.84), (1.24, 1.12), (1.3, 1.38), (1.38, 1.56), (1.5, 1.64), (1.6, 1.6), (1.62, 1.5), (1.56, 1.44), (1.5, 1.48)]
    out.append(kit.prism("dash", [(X(x), z) for x, z in strip(scroll, 0.05)], -0.52, 0.52, col, dark, bev=0.01))
    out.append(kit.tube("dash_trim", [(X(1.5), 0.53, 1.65), (X(1.5), -0.53, 1.65)], 0.016, col, gold, n=5))
    # Nicky's seat, its back against the cargo, and the sack and boxes behind.
    vel = M.get("sl_velvet")
    out.append(kit.box("cushion", X(-0.35), X(0.3), -0.65, 0.65, 0.74, 0.92, col, vel, bev=0.04, seg=2))
    out.append(kit.prism("seatback", [(X(-0.4), 0.9), (X(-0.33), 0.9), (X(-0.42), 1.36), (X(-0.5), 1.36)], -0.7, 0.7, col, vel, bev=0.025))
    out += cargo(X, col)
    return out


def gift(name, x, y, z, sx, sy, sz, col):
    """A box in plain brown paper, tied with twine, the red NOT SWIFTBOX stamp on its top."""
    paper, twine = M.get("np_paper"), M.get("np_twine")
    out = [kit.box(name, x - sx, x + sx, y - sy, y + sy, z, z + 2 * sz, col, paper, bev=0.01)]
    out.append(kit.box("twine", x - 0.008, x + 0.008, y - sy - 0.004, y + sy + 0.004, z - 0.002, z + 2 * sz + 0.004, col, twine))
    out.append(kit.box("twine", x - sx - 0.004, x + sx + 0.004, y - 0.008, y + 0.008, z - 0.002, z + 2 * sz + 0.004, col, twine))
    out.append(kit.box("stamp", x + sx * 0.25, x + sx * 0.8, y + sy * 0.25, y + sy * 0.75, z + 2 * sz, z + 2 * sz + 0.006, col, M.get("np_stamp")))
    return out


def cargo(X, col):
    sack = kit.lathe("sack", [(0.0, 0.0), (0.0, 0.4), (0.25, 0.52), (0.55, 0.5), (0.82, 0.36), (0.95, 0.14), (1.0, 0.1), (1.08, 0.16), (1.12, 0.0)],
                     col, M.get("np_sack"), n=10, axis='Z', at=(X(-0.95), 0.12, 0.5))
    out = [sack, kit.lathe("tie", [(-0.03, 0.0), (-0.03, 0.12), (0.03, 0.12), (0.03, 0.0)], col, M.get("np_twine"), n=8, axis='Z', at=(X(-0.95), 0.12, 1.5))]
    for x, y, z, sx, sy, sz in [(-0.7, -0.36, 0.5, 0.17, 0.17, 0.14), (-1.15, -0.33, 0.5, 0.15, 0.2, 0.16), (-0.72, -0.4, 0.78, 0.13, 0.12, 0.11),
                                (-1.1, -0.42, 0.82, 0.12, 0.16, 0.09), (-1.2, 0.38, 0.5, 0.12, 0.14, 0.18), (-0.62, 0.4, 0.5, 0.13, 0.13, 0.1),
                                (-0.9, -0.25, 1.0, 0.1, 0.1, 0.09)]:
        out += gift("gift", X(x), y, z, sx, sy, sz, col)
    return out


def build(vid, st, dims, col):
    L = dims["length"]
    hs, rd = st["horse"], st["reindeer"]
    rdims = {"length": rd[0], "width": rd[1], "height": rd[2]}
    spread, gap = st.get("spread", 0.38), st.get("row", 2.0)
    xs = -L / 2 + 1.45  # the sleigh's center: its back at the box's back
    out = sleigh(xs, col)
    hands = (xs + 0.4, 0.0, 1.2)
    wheel_x = xs + 1.62 + 0.25 + 0.68 * rd[0] / 1.9  # the wheel pair's tails just ahead of the scroll
    evens = []
    for i, pair in enumerate(reversed(TEAM)):  # from the wheel forward
        xr = wheel_x + i * gap
        xe = xr - 0.85 * rd[0] / 1.9
        evens.append(xe)
        for name, sd in zip(pair, (1, -1)):
            r = Reindeer(hs, rdims, col, at=(xr, sd * spread), key=name, antlers=st.get("antlers", 1.0))
            r.build()
            if name == "blitzen":
                r.nose_screen()
            leap(r)
            out += r.out
            ends = [(xe, sd * spread + 0.22, 0.6), (xe, sd * spread - 0.22, 0.6)]
            out += tack.harness(r, hs.get("harness", {}), ends)
            out += tack.bridle(r, dict(hs.get("bridle", {})), reins="driven", to=hands if i == 0 else None)
            out += team.bells(r, col, n=5)
        out.append(kit.tube("evener", [(xe, spread + 0.26, 0.6), (xe, -spread - 0.26, 0.6)], 0.022, col, M.get("wood_dark"), n=6))
    out.append(kit.tube("gangline", [(xs + 1.2, 0.0, 0.62)] + [(xe, 0.0, 0.6) for xe in evens], 0.018, col, M.get("leather_black"), n=5))
    return out
