"""The city's street sweeper: a short-nosed truck cab (truck.py) with a big rounded hopper behind, a water tank
along each side for the spray bars, two gutter brooms out ahead of the front wheels and the main
broom under its middle, an amber beacon on the cab. Bayhaven Public Works livery: white, the orange
and navy band, its name and the Streets Division on the hopper.

Moving parts: the gutter brooms (anim `spinner`, each about its own shaft: they spin while it
works). The beacon is material `beacon`."""
import math

import kit
import materials as M
import parts
import truck


def broom(col, name, x, y, z, r):
    """A gutter broom: a dished disc of bristles on a hub, tilted a touch toward the curb."""
    out = [kit.lathe(name + "_bristles", [(z, r), (z + 0.06, r * 0.98), (z + 0.12, r * 0.55), (z + 0.14, 0.0)], col, M.get("yellow"), n=14, axis='Z', at=(x, y, 0)),
           kit.lathe(name + "_hub", [(z + 0.13, 0.16), (z + 0.2, 0.12), (z + 0.22, 0.0)], col, M.get("underbody"), n=8, axis='Z', at=(x, y, 0))]
    for k in range(6):
        a = math.pi * k / 3
        out.append(kit.tube(name + "_tuft", [(x + math.cos(a) * r * 0.5, y + math.sin(a) * r * 0.5, z + 0.1), (x + math.cos(a) * r * 1.02, y + math.sin(a) * r * 1.02, z + 0.01)],
                            0.03, col, M.get("grille"), n=3))
    for o in out:
        o["anim"], o["part"], o["pivot"] = "spinner", name, (x, y, z)
    return out


def build(vid, st, dims, col):
    L, W, H = dims["length"], dims["width"], dims["height"]
    wh = st["wheel"]
    r, tw = wh["r"], wh["w"]
    xf, xr = wh["x"][0] * L, wh["x"][1] * L
    out = []
    # The rear wheels (the cab brings the front ones) and the frame.
    for sd in (1, -1):
        out += parts.wheel("w", xr, sd * (W / 2 - 0.05 - tw / 2), r, tw, col, rim="rim", spokes=0, side=sd)
    for sd in (1, -1):
        out.append(kit.box("rail", -L / 2 + 0.2, L / 2 - 0.3, sd * W * 0.28 - 0.06, sd * W * 0.28 + 0.06, r * 0.7, r * 0.7 + 0.22, col, M.get("underbody")))
    # The cab: the trucks' (truck.py, its cabin inside), short-nosed.
    cab, c0 = truck.cab(vid, st, dims, col)
    out += cab
    c1, ch = L / 2, st["cab"]["h"]
    for sd in (1, -1):
        y = sd * (W / 2 - 0.3)
        out.append(kit.box("tail", -L / 2 - 0.02, -L / 2 + 0.01, y - 0.1, y + 0.1, 0.75, 0.95, col, M.get("tail")))
    # The beacon on the roof.
    out.append(kit.lathe("beacon_base", [(ch, 0.14), (ch + 0.05, 0.13)], col, M.get("trim"), n=10, axis='Z', at=(c0 + 0.5, 0, 0)))
    out.append(kit.lathe("beacon", [(ch + 0.05, 0.11), (ch + 0.2, 0.1), (ch + 0.24, 0.0)], col, M.get("beacon"), n=10, axis='Z', at=(c0 + 0.5, 0, 0)))
    # The hopper: rounded at the top, the back a hinged door, on the frame behind the cab.
    h0, h1, hz = -L / 2 + 0.05, c0 - 0.08, 0.95
    hop = [(h0, hz), (h1, hz), (h1, H - 0.35), (h1 - 0.25, H - 0.15), (h0 + 0.35, H - 0.15), (h0, H - 0.55)]
    out.append(kit.prism("hopper", hop, -W / 2 + 0.06, W / 2 - 0.06, col, M.get("paint"), bev=0.06, seg=2))
    out.append(kit.box("door_seam", h0 - 0.01, h0 + 0.02, -W / 2 + 0.15, W / 2 - 0.15, hz + 0.1, H - 0.65, col, M.get("grille")))
    for sd in (1, -1):
        y = sd * (W / 2 - 0.06)
        # Water tanks along the sides under the hopper, and the band and lettering above.
        out.append(kit.lathe("tank", [(h0 + 0.4, 0.22), (h1 - 0.2, 0.22)], col, M.get("white"), n=10, axis='X', at=(0, sd * (W / 2 - 0.25), 0.72)))
        yb = sd * (W / 2 - 0.04)
        out.append(kit.box("band", h0 + 0.05, h1, min(yb, yb + sd * 0.05), max(yb, yb + sd * 0.05), hz + 0.45, hz + 0.65, col, M.get("works_orange")))
        out.append(kit.box("stripe", h0 + 0.05, h1, min(yb, yb + sd * 0.05), max(yb, yb + sd * 0.05), hz + 0.38, hz + 0.43, col, M.get("navy")))
        rot = (math.pi / 2, 0, math.pi if sd > 0 else 0)
        # On the hopper's skin (W / 2 - 0.06), not standing off it.
        yt = sd * (W / 2 - 0.054)
        out.append(parts.text("name", "BAYHAVEN PUBLIC WORKS", 0.17, ((h0 + h1) / 2, yt, hz + 1.05), rot, col, "navy", depth=0.004))
        out.append(parts.text("division", "STREETS DIVISION", 0.12, ((h0 + h1) / 2, yt, hz + 0.82), rot, col, "navy", depth=0.004))
    # The main broom under the middle, in its housing; the spray bar along the front.
    mx = (xf + xr) / 2 - 0.2
    out.append(kit.box("broom_hood", mx - 0.55, mx + 0.55, -W / 2 + 0.25, W / 2 - 0.25, 0.25, 0.6, col, M.get("underbody")))
    out.append(kit.lathe("main_broom", [(-W / 2 + 0.35, 0.24), (W / 2 - 0.35, 0.24)], col, M.get("yellow"), n=10, axis='Y', at=(mx, 0, 0.26)))
    out.append(kit.tube("spray_bar", [(c1 - 0.12, -W / 2 + 0.2, 0.3), (c1 - 0.12, W / 2 - 0.2, 0.3)], 0.025, col, M.get("steel"), n=5))
    # The gutter brooms on their arms, out ahead of the front wheels at each corner.
    gx, gr = xf + r + 0.45, 0.48
    for sd, name in ((1, "broom_l"), (-1, "broom_r")):
        gy = sd * (W / 2 - 0.1)
        out.append(kit.tube("broom_arm", [(xf + 0.2, sd * (W / 2 - 0.4), 0.55), (gx, gy, 0.3)], 0.04, col, M.get("underbody"), n=5))
        out += broom(col, name, gx, gy, 0.02, gr)
    return out
