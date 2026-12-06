"""Snowmobiles: a modern trail sled on two skis and a rubber track, a long hood under a tall
windscreen, a two-up seat (the passenger's a step higher, with grab handles). x forward, Blender y to
the left, meters; built about the center of the pack's 3.1 m box. The spec's `brand` is lettered on
both side panels. Everything is static: the skis don't steer and the track doesn't run."""
import math

import kit
import materials as M
import parts
from bike import clocks, ellipse_rings, shell


def ski(sd, col):
    """A ski under each front corner: a flat runner with an upturned tip, a spindle up to the A-arms."""
    y0, y1 = sd * 0.455, sd * 0.605
    prof = [(0.5, 0.02), (1.28, 0.02), (1.46, 0.09), (1.55, 0.21), (1.50, 0.235), (1.40, 0.12), (1.24, 0.065), (0.5, 0.065)]
    out = [kit.prism("ski", prof, min(y0, y1), max(y0, y1), col, M.get("trim"), bev=0.012, seg=1)]
    ys = sd * 0.53
    out.append(kit.box("saddle", 0.86, 1.04, ys - 0.035, ys + 0.035, 0.065, 0.12, col, M.get("trim")))
    out.append(kit.tube("spindle", [(0.95, ys, 0.1), (0.94, sd * 0.5, 0.34)], 0.025, col, M.get("steel"), n=6))
    # Upper and lower A-arms in to the chassis, and the shock with its spring.
    for z, zc in ((0.22, 0.28), (0.32, 0.42)):
        out.append(kit.tube("arm", [(0.82, sd * 0.2, zc), (0.94, sd * 0.49, z), (1.06, sd * 0.2, zc)], 0.014, col, M.get("trim"), n=5, caps=False))
    out.append(kit.tube("shock", [(0.93, sd * 0.46, 0.24), (0.8, sd * 0.24, 0.6)], 0.03, col, M.get("yellow"), n=6))
    return out


def track(col):
    """The drive track in its tunnel: rubber seen from the side, rounded over the idler wheels."""
    prof = [(-1.42, 0.05), (0.02, 0.05), (0.2, 0.14), (0.22, 0.26), (0.1, 0.44), (-1.32, 0.46), (-1.5, 0.34), (-1.52, 0.16)]
    out = [kit.prism("track", prof, -0.2, 0.2, col, M.get("tyre"), bev=0.02, seg=1)]
    # The lugs show as a row of ribs along the bottom run and at the back.
    for k in range(9):
        x = -1.32 + k * 0.17
        out.append(kit.box("lug", x, x + 0.05, -0.2, 0.2, 0.025, 0.055, col, M.get("tyre")))
    return out


def tunnel(col):
    """The tunnel over the track, the running boards for the feet, the snow flap, the rear grab bar."""
    out = [kit.prism("tunnel", [(-1.56, 0.44), (0.2, 0.44), (0.28, 0.6), (-1.5, 0.62)], -0.27, 0.27, col, M.get("trim"), bev=0.015, seg=1)]
    for sd in (1, -1):
        y0, y1 = sd * 0.27, sd * 0.5
        out.append(kit.plan_prism("board", [(-0.95, min(y0, y1)), (0.3, min(y0, y1)), (0.3, max(y0, y1)), (-0.95, max(y0, y1))], 0.27, 0.3, col, M.get("steel")))
        out.append(kit.tube("board_rim", [(0.3, sd * 0.27, 0.3), (0.3, sd * 0.5, 0.31), (-0.95, sd * 0.5, 0.31), (-1.05, sd * 0.27, 0.45)], 0.014, col, M.get("trim"), n=5, caps=False))
        out.append(kit.box("skirt", -1.56, 0.2, sd * 0.27 - 0.01, sd * 0.27 + 0.01, 0.3, 0.44, col, M.get("trim")))
    out.append(kit.box("flap", -1.6, -1.56, -0.25, 0.25, 0.1, 0.44, col, M.get("trim")))
    out.append(kit.tube("grab_bar", [(-1.18, 0.26, 0.86), (-1.44, 0.26, 0.84), (-1.52, 0.17, 0.8), (-1.52, -0.17, 0.8), (-1.44, -0.26, 0.84), (-1.18, -0.26, 0.86)],
                        0.018, col, M.get("trim"), n=6))
    for sd in (1, -1):
        out.append(kit.tube("bar_leg", [(-1.47, sd * 0.24, 0.6), (-1.47, sd * 0.25, 0.83)], 0.016, col, M.get("trim"), n=5))
        out.append(kit.box("tail", -1.575, -1.555, sd * 0.06, sd * 0.2, 0.5, 0.57, col, M.get("tail")))
    return out


def seats(col):
    """Two-up: the rider's long saddle, the passenger's raised pad behind with grab handles."""
    out = [shell("seat", [(0.06, 0.1, 0.6, 0.74), (-0.08, 0.21, 0.58, 0.86), (-0.55, 0.23, 0.58, 0.86), (-0.72, 0.21, 0.58, 0.87)], col, "seat")]
    out.append(shell("pillion", [(-0.68, 0.18, 0.6, 0.94), (-0.82, 0.23, 0.6, 0.98), (-1.18, 0.22, 0.6, 0.98), (-1.3, 0.12, 0.62, 0.9)], col, "seat"))
    out.append(kit.box("seat_base", -1.32, 0.05, -0.22, 0.22, 0.58, 0.66, col, M.get("paint")))
    for sd in (1, -1):
        out.append(kit.tube("handle", [(-0.78, sd * 0.24, 0.8), (-0.84, sd * 0.3, 0.92), (-1.02, sd * 0.3, 0.93), (-1.08, sd * 0.24, 0.82)], 0.016, col, M.get("trim"), n=6))
    return out


def front(col, brand):
    """Hood and nose, belly pan, bumper loop, windscreen, bars and clocks, lamps, side lettering."""
    # Two-tone: the hood in the body color over black lower side panels and belly.
    v, f = kit.loft(ellipse_rings([(1.38, 0.06, 0.33, 0.4), (1.22, 0.32, 0.26, 0.56), (0.95, 0.47, 0.22, 0.72), (0.6, 0.53, 0.22, 0.86),
                                   (0.3, 0.49, 0.26, 0.94), (0.12, 0.34, 0.4, 0.94)], 16))
    low = [1 if sum(v[i][2] for i in face) / len(face) < 0.49 and len(face) == 4 else 0 for face in f]
    hood = kit.recalc(kit.mesh("hood", v, f, col, [M.get("paint"), M.get("trim")], face_mats=low, smooth=True, sharp=60))
    out = [hood]
    surf = parts.Surface([hood])
    out.append(kit.plan_prism("belly", [(0.1, -0.32), (1.12, -0.26), (1.3, -0.06), (1.3, 0.06), (1.12, 0.26), (0.1, 0.32)], 0.2, 0.3, col, M.get("trim")))
    out.append(kit.tube("bumper", [(1.1, 0.34, 0.33), (1.36, 0.2, 0.3), (1.46, 0.0, 0.3), (1.36, -0.2, 0.3), (1.1, -0.34, 0.33)], 0.02, col, M.get("trim"), n=6))
    for sd in (1, -1):
        # Swept headlamps on the nose's shoulders, a dark band between them, the side stripe and badge.
        out.append(parts.decal("head", surf, (1.02, sd * 0.24, 0.62), (0, 1, 0), (1, 0, -0.55), 0.16, 0.08, (-0.5, 0, -1), col, "head", nu=2, nv=1, depth=0.012))
        out.append(parts.decal("vent", surf, (0.62, sd * 0.36, 0.84), (1, 0, -0.1), (0, 1, 0), 0.22, 0.05, (0, 0, -1), col, "trim", nu=2, nv=1, lift=0.005))
        out.append(parts.decal("stripe", surf, (0.68, sd * 1.5, 0.515), (1, 0, 0), (0, 0, 1), 1.0, 0.022, (0, -sd, 0), col, "white", nu=8, nv=1, lift=0.009))
    out.append(parts.decal("nose_band", surf, (1.1, 0, 0.6), (0, 1, 0), (1, 0, -0.55), 0.14, 0.05, (-0.5, 0, -1), col, "trim", nu=1, nv=1, lift=0.005))
    if brand:
        for sd in (1, -1):
            out.append(parts.text("brand", brand, 0.085, (0.55, sd * 0.53, 0.615), (math.pi / 2, 0, 0 if sd < 0 else math.pi), col, "white", depth=0.004))
    # A tinted windscreen wrapped around the bars, the bars on a riser, hand guards, the clocks.
    rows = []
    for z, xb, hw in ((0.92, 0.32, 0.36), (1.12, 0.18, 0.31), (1.3, 0.06, 0.24)):
        rows.append([(xb - 0.1 * (k / 3) ** 2, hw * k / 3, z) for k in range(-3, 4)])
    v, f = kit.loft(rows, cap0=False, cap1=False, closed=False)
    g = kit.recalc(kit.mesh("screen", v, f, col, M.get("glass"), smooth=True))
    g.modifiers.new("Solid", 'SOLIDIFY').thickness = 0.008
    out.append(g)
    out.append(kit.box("console", -0.04, 0.24, -0.16, 0.16, 0.8, 0.94, col, M.get("trim"), bev=0.02))
    out.append(kit.tube("riser", [(0.05, 0, 0.92), (-0.04, 0, 1.0)], 0.022, col, M.get("trim"), n=6))
    out.append(kit.tube("bars", [(-0.08, -0.4, 1.04), (-0.05, -0.2, 1.01), (-0.04, 0, 1.0), (-0.05, 0.2, 1.01), (-0.08, 0.4, 1.04)], 0.014, col, M.get("trim"), n=6))
    for sd in (1, -1):
        out.append(kit.tube("grip", [(-0.08, sd * 0.4, 1.04), (-0.09, sd * 0.47, 1.05)], 0.02, col, M.get("tyre"), n=6))
        out.append(kit.prism("guard", [(-0.02, 0.98), (0.06, 1.02), (0.02, 1.12), (-0.08, 1.1)], sd * 0.4 - 0.08, sd * 0.4 + 0.08, col, M.get("paint")))
    out += clocks(0.07, 0.98, 0.18, 0.07, col)
    return out


def build(vid, st, dims, col):
    out = front(col, st.get("brand", ""))
    for sd in (1, -1):
        out += ski(sd, col)
    out += track(col) + tunnel(col) + seats(col)
    return out
