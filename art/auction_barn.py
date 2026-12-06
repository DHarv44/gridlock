"""The livestock auction's sale barn (docs/ARTIST-3.md item 8; Worker B's ranching), a walk-in in
two pieces like the prison's halls, the roof cut away when you're inside:
  auction_barn       24 (X) x 32 (Y), eaves 5.5. The front (+X, a gable end) has a wide doorway into the
                     lobby (the cafe and the clerk's window go here, as furniture) and LIVESTOCK
                     AUCTION over it. Through two doorways at the lobby's ends you reach the stands,
                     seven rows of benches rising toward the front, looking down on the sale ring:
                     a sawdust floor with the scale plate, a pipe fence on a steel kickboard, a gate
                     at each end. Across the ring the auctioneer's block stands raised against the
                     back wall, with a desk, steps, and a scale readout over it. The cattle
                     come in through doors in the back wall (-X) at Y -8 and 8, along fenced
                     passages to the ring's gates. Lights over the ring and the stands.
  auction_barn_roof  the green tin gable roof (ridge along X), its gables, a ridge vent
On the origin, Z up, front +X."""
import math

import kit
import materials as M
import prison_parts as W
import rural_materials as R
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))
X, Y, EAVE, RIDGE = 12.0, 16.0, 5.5, 8.0
OUT = (("ru_la_trim", 0.0, 1.0), ("ru_la_siding", 1.0, 99.0))
IN = (("ru_la_siding", 0.0, 99.0),)
LOBBY = 6.0                                       # the lobby's back wall
RING = [(-9.0, -6.0), (-3.0, -6.0), (-1.6, -4.2), (-1.6, 4.2), (-3.0, 6.0), (-9.0, 6.0)]
ROWS, ROW_D, RISE, STAND_Y = 7, 0.9, 0.35, 10.0   # the stands: rows, depth, rise; their half width


def _pipe_fence(out, col, pts, h=1.8, every=1.6, kick=0.5, gaps=()):
    """A pipe fence along `pts` [(x, y)], steel kickboard at the foot; `gaps` are segment indexes
    left open (gateways)."""
    galv, sheet = M.get("st_galv"), R.get("ru_la_sheet")
    for i, ((x0, y0), (x1, y1)) in enumerate(zip(pts, pts[1:])):
        if i in gaps:
            continue
        for z in (kick + 0.15, 1.15, h - 0.05):
            out.append(kit.tube("rail", [(x0, y0, z), (x1, y1, z)], 0.03, col, galv, n=4, caps=False))
        d = math.hypot(x1 - x0, y1 - y0)
        ux, uy = (x1 - x0) / d, (y1 - y0) / d
        out.append(kit.mesh("kick", [(x0, y0, 0.05), (x1, y1, 0.05), (x1, y1, kick), (x0, y0, kick)], [(0, 1, 2, 3)], col, sheet))
        n = max(1, round(d / every))
        for k in range(n + 1):
            x, y = x0 + ux * d * k / n, y0 + uy * d * k / n
            out.append(kit.tube("post", [(x, y, 0.0), (x, y, h)], 0.045, col, galv, n=5))


def auction_barn(col):
    out = []
    out.append(kit.box("floor", -X, X, -Y, Y, 0.0, 0.05, col, M.get("st_concrete")))
    # The outside walls: the front's double doorway, the back's two cattle doors, windows down the sides.
    for s in (-1, 1):
        gaps = [(0.0, 2.6, 2.6)] if s > 0 else [(-8.0, 2.4, 2.6), (8.0, 2.4, 2.6)]
        W.wall(out, col, "y", s * (X - W.T / 2), -Y, Y, EAVE, gaps=gaps, side=s, outer=OUT, inner=IN)
        W.wall(out, col, "x", s * (Y - W.T / 2), -X + W.T, X - W.T, EAVE, side=s, outer=OUT, inner=IN)
        for x in (-6.0, 0.0, 6.0, 9.5):
            W.window(out, col, "x", s * (Y - W.T / 2), x, 1.8, 2.6, 3.8)
    for y in (-8.0, -4.0, 4.0, 8.0):
        W.window(out, col, "y", X - W.T / 2, y, 1.8, 1.2, 2.4)
    out.append(kit.box("canopy", X, X + 1.8, -2.2, 2.2, 3.0, 3.15, col, R.get("ru_la_roof")))
    out.append(text("sign", "LIVESTOCK AUCTION", 0.55, (X + 0.01, 0.0, 4.2), FACE_X, col, "ru_la_trim", depth=0.04))
    # The lobby's back wall, its doorways onto the stands' side aisles.
    W.wall(out, col, "y", LOBBY, -Y + W.T, Y - W.T, EAVE, gaps=[(-12.0, 1.8, 2.4), (12.0, 1.8, 2.4)], outer=IN, inner=IN, t=0.2)
    # The stands: stepped rows from the ring's side up to the lobby wall, a bench along each.
    prof = [(-1.0, 0.0)]
    for k in range(ROWS):
        x0, z = -1.0 + k * ROW_D, (k + 1) * RISE
        prof += [(x0, z), (x0 + ROW_D, z)]
    prof += [(LOBBY - 0.1, ROWS * RISE), (LOBBY - 0.1, 0.0)]
    out.append(kit.prism("stands", prof, -STAND_Y, STAND_Y, col, M.get("st_concrete")))
    for k in range(ROWS):
        x0, z = -1.0 + k * ROW_D, (k + 1) * RISE
        out.append(kit.box("bench", x0 + 0.1, x0 + 0.5, -STAND_Y + 0.1, STAND_Y - 0.1, z + 0.38, z + 0.45, col, R.get("ru_la_board")))
        for y in (-STAND_Y + 0.4, 0.0, STAND_Y - 0.4):
            out.append(kit.box("bench_leg", x0 + 0.25, x0 + 0.35, y - 0.04, y + 0.04, z, z + 0.38, col, R.get("ru_la_trim")))
    W.railing(out, col, [(-1.0, -STAND_Y, 0.0), (-1.0, STAND_Y, 0.0)], every=2.5)
    for s in (-1, 1):
        W.railing(out, col, [(-1.0, s * STAND_Y, 0.0), (LOBBY - 0.1, s * STAND_Y, ROWS * RISE)], every=2.5)
    # The ring: sawdust, the scale plate before the block, the pipe fence with a gate gap at each end.
    out.append(kit.plan_prism("ring_floor", RING, 0.05, 0.08, col, R.get("ru_la_dirt")))
    out.append(kit.box("scale", -9.0, -6.5, -2.5, 2.5, 0.08, 0.1, col, R.get("ru_pr_dark")))
    ring = [(-9.0, -6.0), (-7.2, -6.0), (-5.6, -6.0), (-3.0, -6.0), (-1.6, -4.2), (-1.6, 4.2), (-3.0, 6.0), (-5.6, 6.0), (-7.2, 6.0), (-9.0, 6.0)]
    _pipe_fence(out, col, ring, gaps=(1, 7))
    # The cattle's passages: from the back doors to the ring's gates, fenced off from the side aisles.
    for s in (-1, 1):
        _pipe_fence(out, col, [(-1.6, s * 6.0), (-1.6, s * (Y - W.T))])
        _pipe_fence(out, col, [(-9.0, s * 6.0), (-9.0, s * 4.6)])
    # The auctioneer's block against the back wall: a raised wooden floor with a steel face to the
    # ring, a wooden desk (the green trim reads black indoors), steps, the scale readout.
    xb = -X + W.T
    out.append(kit.box("block", xb, -9.3, -4.0, 4.0, 0.0, 1.4, col, R.get("ru_la_board")))
    out.append(kit.box("block_face", -9.32, -9.28, -4.0, 4.0, 0.0, 1.4, col, R.get("ru_la_sheet")))
    out.append(kit.box("desk", -9.8, -9.3, -3.5, 3.5, 1.4, 2.5, col, R.get("ru_la_board")))
    out.append(kit.box("desk_top", -10.0, -9.2, -3.6, 3.6, 2.5, 2.56, col, R.get("ru_la_trim")))
    W.stair(out, col, xb, xb + 1.0, 6.4, 4.0, 1.4, mat="ru_la_board")
    out.append(kit.box("readout", xb, xb + 0.12, -2.0, 2.0, 3.0, 4.2, col, R.get("ru_pr_dark")))
    out.append(text("weight", "1,240 LB", 0.55, (xb + 0.13, 0.0, 3.6), FACE_X, col, "ru_lamp", depth=0.01))
    # Lights: over the ring, and in rows over the stands.
    W.light(out, col, -5.5, 0.0, EAVE - 0.2, along="y", n=3, gap=4.0)
    for x in (1.0, 4.0):
        W.light(out, col, x, 0.0, EAVE - 0.2, along="y", n=4, gap=5.0)
    W.light(out, col, 9.0, 0.0, EAVE - 0.2, along="y", n=4, gap=7.0)
    return out


def _sheet(name, x0, x1, ya, za, yb, zb, t, col, mat):
    """A slab t thick from the line (ya, za) to (yb, zb) across the width, running x0..x1."""
    v = [(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)]
    v += [(x, y, z + t) for x, y, z in v]
    f = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return kit.recalc(kit.mesh(name, v, f, col, mat))


def auction_barn_roof(col):
    roof, siding, trim = R.get("ru_la_roof"), R.get("ru_la_siding"), R.get("ru_la_trim")
    out = []
    ov, t = 0.5, 0.12
    ze = EAVE - ov * (RIDGE - EAVE) / Y
    # The two slopes, ridge along X at Y 0, overhanging the walls all round; the gables at the ends.
    for s in (-1, 1):
        out.append(_sheet("roof", -X - ov, X + ov, 0.0, RIDGE, s * (Y + ov), ze, t, col, roof))
        x0, x1 = sorted((s * X, s * (X - W.T)))
        v = [(x0, -Y, EAVE), (x0, Y, EAVE), (x0, 0.0, RIDGE), (x1, -Y, EAVE), (x1, Y, EAVE), (x1, 0.0, RIDGE)]
        out.append(kit.recalc(kit.mesh("gable", v, [(0, 1, 2), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], col, siding)))
    out.append(kit.box("ridge_vent", -X + 1.0, X - 1.0, -0.5, 0.5, RIDGE + 0.05, RIDGE + 0.4, col, trim))
    return out


MODELS = {"auction_barn": auction_barn, "auction_barn_roof": auction_barn_roof}
