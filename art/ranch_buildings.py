"""A horse ranch's buildings (park.py builds them in the `park` set; render/zooView.ts places them from
world/ranch.ts, whose footprints match these):
  ranch_gate   the entrance over the drive: two tall posts, a crossbeam and the ranch's name board
               hung under it on chains (the drive runs through along X)
  farmhouse    a two-storey clapboard farmhouse, 13 m wide (Y) and 9 m deep with its porch, a
               gable roof along Y, the full-width porch on the +X front, a brick chimney
  horse_barn   the barn, 26 m long (Y) and 13 m wide: red walls, a gambrel tin roof with a cupola,
               the big doors at both ends slid open on the center aisle, the stalls either side
               (board fronts, bars above, a top door open on the outside of each), the tack room's
               door in the middle of the +X side, the hay loft door and hood up in each gable
  hay_shed     a pole barn for hay, 10 m wide and 7 deep, open to +X, stacked with square bales
Each stands on the origin, Z up, its front toward +X."""
import math

import bpy  # noqa: F401  (parts.text needs Blender's curves)

import kit
import materials as M
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))
BACK_X = (math.radians(90), 0, math.radians(-90))


def ranch_gate(col):
    wood, board = M.get("rn_rail"), M.get("rn_stall")
    out = []
    for y in (-3.4, 3.4):
        out.append(kit.box("post", -0.18, 0.18, y - 0.18, y + 0.18, 0.0, 5.2, col, wood, bev=0.02))
    out.append(kit.box("beam", -0.17, 0.17, -4.1, 4.1, 4.62, 4.98, col, wood, bev=0.02))
    out.append(kit.box("board", -0.04, 0.04, -2.5, 2.5, 3.5, 4.3, col, board, bev=0.01))
    for y in (-2.2, 2.2):
        out.append(kit.tube("chain", [(0, y, 4.3), (0, y, 4.62)], 0.015, col, M.get("rn_bar"), n=4))
    for rot, x in ((FACE_X, 0.045), (BACK_X, -0.045)):
        out.append(text("name", "SILVER SPUR RANCH", 0.4, (x, 0, 3.9), rot, col, "rn_white", depth=0.015))
    return out


def _window(out, col, x, y, z0, z1, w, face):
    """A window in a wall facing +X (face 1) or -X (-1), or +Y (2) / -Y (-2): glass in a white frame."""
    white, glass = M.get("rn_white"), M.get("glass")
    if abs(face) == 1:
        out.append(kit.box("trim", x - 0.02 * face, x + 0.05 * face, y - w / 2 - 0.1, y + w / 2 + 0.1, z0 - 0.12, z1 + 0.1, col, white) if face > 0 else
                   kit.box("trim", x - 0.05, x + 0.02, y - w / 2 - 0.1, y + w / 2 + 0.1, z0 - 0.12, z1 + 0.1, col, white))
        gx = x + 0.06 if face > 0 else x - 0.06
        out.append(kit.box("glass", min(x, gx), max(x, gx), y - w / 2, y + w / 2, z0, z1, col, glass))
    else:
        sd = 1 if face > 0 else -1
        out.append(kit.box("trim", x - w / 2 - 0.1, x + w / 2 + 0.1, min(y, y + 0.05 * sd), max(y, y + 0.05 * sd), z0 - 0.12, z1 + 0.1, col, white))
        out.append(kit.box("glass", x - w / 2, x + w / 2, min(y, y + 0.06 * sd), max(y, y + 0.06 * sd), z0, z1, col, glass))


def farmhouse(col):
    siding, white, roof = M.get("rn_siding"), M.get("rn_white"), M.get("rn_shingle")
    x0, x1, hy = -4.4, 2.3, 6.4
    out = [kit.box("foundation", x0 - 0.1, x1 + 0.1, -hy - 0.1, hy + 0.1, 0.0, 0.6, col, M.get("pk_stone"))]
    out.append(kit.box("walls", x0, x1, -hy, hy, 0.6, 6.2, col, siding))
    rx = (x0 + x1) / 2
    out.append(kit.prism("gable", [(x0, 6.2), (x1, 6.2), (rx, 8.55)], -hy, hy, col, siding))
    out.append(kit.prism("roof", [(x0 - 0.5, 6.05), (rx, 8.75), (x1 + 0.5, 6.05), (x1 + 0.5, 6.2), (rx, 8.92), (x0 - 0.5, 6.2)], -hy - 0.45, hy + 0.45, col, roof))
    for x, y in ((x0, -hy), (x0, hy), (x1, -hy), (x1, hy)):
        out.append(kit.box("corner", x - 0.08, x + 0.08, y - 0.08, y + 0.08, 0.6, 6.2, col, white))
    out.append(kit.box("frieze", x0 - 0.03, x1 + 0.03, -hy - 0.03, hy + 0.03, 5.95, 6.2, col, white))
    out.append(kit.box("chimney", rx - 1.6, rx - 0.8, 4.1, 4.9, 6.0, 9.7, col, M.get("zoo_brick")))
    # The porch: a deck the width of the house, posts, a rail, its own low roof; steps to the door.
    out.append(kit.box("deck", x1, 4.5, -hy, hy, 0.0, 0.62, col, M.get("wood_grey")))
    out.append(kit.box("steps", 4.5, 5.1, -1.0, 1.0, 0.0, 0.32, col, M.get("wood_grey")))
    for y in (-6.2, -3.1, -1.05, 1.05, 3.1, 6.2):
        out.append(kit.box("post", 4.25, 4.43, y - 0.09, y + 0.09, 0.62, 3.35, col, white))
    for a, b in ((-6.2, -1.05), (1.05, 6.2)):
        out.append(kit.box("rail", 4.29, 4.39, a, b, 1.42, 1.5, col, white))
        out.append(kit.box("rail", 4.29, 4.39, a, b, 0.72, 0.78, col, white))
        for k in range(int((b - a) / 0.25)):
            y = a + 0.12 + k * 0.25
            out.append(kit.box("spindle", 4.31, 4.37, y - 0.025, y + 0.025, 0.78, 1.42, col, white))
    out.append(kit.prism("porch_roof", [(x1 - 0.1, 3.75), (4.75, 3.3), (4.75, 3.42), (x1 - 0.1, 3.88)], -hy - 0.2, hy + 0.2, col, roof))
    out.append(kit.box("door", x1, x1 + 0.06, -0.5, 0.5, 0.62, 2.78, col, M.get("rn_green")))
    out.append(kit.box("door_trim", x1, x1 + 0.04, -0.62, 0.62, 0.62, 2.9, col, white))
    for y in (-4.6, -2.4, 2.4, 4.6):
        _window(out, col, x1, y, 1.35, 2.75, 0.9, 1)
    for y in (-4.6, -1.6, 1.6, 4.6):
        _window(out, col, x1, y, 3.95, 5.35, 0.9, 1)
    for z0, z1 in ((1.35, 2.75), (3.95, 5.35)):
        for y in (-4.2, 0.0, 4.2):
            _window(out, col, x0, y, z0, z1, 0.9, -1)
        for x in (-3.0, 0.4):
            _window(out, col, x, hy, z0, z1, 0.9, 2)
            _window(out, col, x, -hy, z0, z1, 0.9, -2)
    return out


# The barn: half its width, half its length, the eaves, the gambrel's knee and the ridge (x, z).
BW, BL = 6.5, 13.0
GAMBREL = [(BW, 4.0), (4.6, 6.7), (0.0, 8.0)]


def horse_barn(col):
    red, white, tin, floor = M.get("rn_red"), M.get("rn_white"), M.get("rn_tin"), M.get("rn_floor")
    out = []
    # Long walls, and each gable end: the gambrel above the doorway, the wall either side of it.
    for sd in (-1, 1):
        out.append(kit.box("wall", sd * BW - 0.08, sd * BW + 0.08, -BL, BL, 0.0, 4.0, col, red))
    gable = [(-BW, 4.0), (BW, 4.0), (4.6, 6.7), (0.0, 8.0), (-4.6, 6.7)]
    for sd in (-1, 1):
        y = sd * BL
        out.append(kit.prism("gable", gable, y - 0.08, y + 0.08, col, red))
        for a, b in ((-BW, -2.0), (2.0, BW)):
            out.append(kit.box("end", a, b, y - 0.08, y + 0.08, 0.0, 4.0, col, red))
        # The doors slid open over the wall either side, white-trimmed with a cross brace.
        for a, b in ((-6.0, -2.0), (2.0, 6.0)):
            yo = y + sd * 0.14
            out.append(kit.box("door", a, b, min(yo, yo + sd * 0.08), max(yo, yo + sd * 0.08), 0.05, 3.95, col, red))
            yt = yo + sd * 0.1
            for p, q in (((a, 0.1), (b, 3.9)), ((a, 3.9), (b, 0.1))):
                out.append(kit.tube("brace", [(p[0], yt, p[1]), (q[0], yt, q[1])], 0.05, col, white, n=4))
            out.append(kit.tube("edge", [(a, yt, 0.1), (a, yt, 3.9), (b, yt, 3.9), (b, yt, 0.1), (a, yt, 0.1)], 0.05, col, white, n=4, caps=False))
        out.append(kit.box("track", -6.2, 6.2, min(y, y + sd * 0.3), max(y, y + sd * 0.3), 4.0, 4.12, col, M.get("rn_bar")))
        out.append(kit.box("header", -2.1, 2.1, y - 0.1, y + 0.1, 3.85, 4.05, col, white))
        # The hay loft door (open, dark inside) and the hood over it.
        out.append(kit.box("loft", -0.9, 0.9, min(y, y + sd * 0.1), max(y, y + sd * 0.1), 5.0, 6.6, col, floor))
        out.append(kit.box("loft_trim", -1.05, 1.05, min(y, y + sd * 0.06), max(y, y + sd * 0.06), 4.88, 6.72, col, white))
        out.append(kit.prism("hood", [(-1.2, 7.25), (0.0, 7.85), (1.2, 7.25), (1.2, 7.35), (0.0, 7.95), (-1.2, 7.35)], min(y, y + sd * 1.2), max(y, y + sd * 1.2), col, tin))
        out.append(kit.tube("hay_arm", [(0, y + sd * 1.1, 7.2), (0, y + sd * 1.1, 6.6)], 0.03, col, M.get("rn_bar"), n=4))
    # The gambrel roof: lower and upper slopes either side, overhanging the walls and the ends.
    for sd in (-1, 1):
        for (xa, za), (xb, zb) in ((GAMBREL[0], GAMBREL[1]), (GAMBREL[1], GAMBREL[2])):
            ex = 0.45 if xa == BW else 0.0
            pa = (sd * (xa + ex), za - ex * (zb - za) / (xa - xb))
            out.append(kit.prism("roof", [pa, (sd * xb, zb), (sd * xb, zb + 0.14), (pa[0], pa[1] + 0.14)], -BL - 0.35, BL + 0.35, col, tin))
    for x, y in ((-BW, -BL), (-BW, BL), (BW, -BL), (BW, BL)):
        out.append(kit.box("corner", x - 0.12, x + 0.12, y - 0.12, y + 0.12, 0.0, 4.0, col, white))
    # The cupola on the ridge, louvred, and a weathervane.
    out.append(kit.box("cupola", -0.65, 0.65, -0.65, 0.65, 7.6, 8.9, col, white))
    for k in range(4):
        z = 8.05 + k * 0.18
        for sd in (-1, 1):
            out.append(kit.box("louvre", sd * 0.66 - 0.02, sd * 0.66 + 0.02, -0.5, 0.5, z, z + 0.07, col, M.get("rn_bar")))
    out.append(kit.prism("cap", [(-0.9, 8.9), (0.0, 9.6), (0.9, 8.9)], -0.9, 0.9, col, tin))
    out.append(kit.tube("vane", [(0, 0, 9.6), (0, 0, 10.4)], 0.02, col, M.get("rn_bar"), n=4))
    out.append(kit.tube("arrow", [(0, -0.45, 10.2), (0, 0.45, 10.2)], 0.025, col, M.get("rn_bar"), n=4))
    # Each side: a stall's top door open on the outside wall, all down its length; on the +X
    # side the tack room's door in the middle instead.
    for sd in (-1, 1):
        for k in range(6):
            y = -BL + 2.0 + (k + 0.5) * (2 * BL - 4.0) / 6
            x = sd * (BW + 0.09)
            if sd > 0 and k in (2, 3):
                continue
            out.append(kit.box("hatch", min(x, x + sd * 0.04), max(x, x + sd * 0.04), y - 0.6, y + 0.6, 1.35, 2.35, col, floor))
            out.append(kit.box("hatch_trim", min(x, x + sd * 0.03), max(x, x + sd * 0.03), y - 0.72, y + 0.72, 1.25, 2.45, col, white))
            out.append(kit.box("top_door", min(x, x + sd * 0.06), max(x, x + sd * 0.06), y + 0.72, y + 1.9, 1.35, 2.35, col, red))
    out.append(kit.box("tack_door", BW + 0.08, BW + 0.14, -0.55, 0.55, 0.0, 2.25, col, M.get("rn_green")))
    out.append(kit.box("tack_trim", BW + 0.08, BW + 0.12, -0.7, 0.7, 0.0, 2.38, col, white))
    _window(out, col, BW + 0.08, -1.9, 1.3, 2.3, 0.9, 1)
    _window(out, col, BW + 0.08, 1.9, 1.3, 2.3, 0.9, 1)
    out.append(text("tack", "TACK ROOM", 0.2, (BW + 0.16, 0, 2.62), FACE_X, col, "rn_white", depth=0.01))
    # Inside, seen through the doors: the aisle, the stall fronts (boards, bars above), the loft floor.
    out.append(kit.box("aisle", -1.9, 1.9, -BL, BL, 0.0, 0.03, col, floor))
    out.append(kit.box("loft_floor", -BW, BW, -BL, BL, 3.2, 3.32, col, M.get("rn_stall")))
    for sd in (-1, 1):
        x = sd * 1.9
        out.append(kit.box("fronts", x - 0.05, x + 0.05, -BL + 0.2, BL - 0.2, 0.0, 1.3, col, M.get("rn_stall")))
        out.append(kit.box("cap_rail", x - 0.06, x + 0.06, -BL + 0.2, BL - 0.2, 2.25, 2.32, col, M.get("rn_bar")))
        for a, b in ((-BL + 0.3, -BL + 7.6), (BL - 7.6, BL - 0.3)):
            for k in range(int((b - a) / 0.32)):
                y = a + k * 0.32
                out.append(kit.box("bar", x - 0.015, x + 0.015, y - 0.015, y + 0.015, 1.3, 2.25, col, M.get("rn_bar")))
        for k in range(7):
            y = -BL + 2.0 + k * (2 * BL - 4.0) / 6
            out.append(kit.box("partition", min(x, sd * BW), max(x, sd * BW), y - 0.04, y + 0.04, 0.0, 2.3, col, M.get("rn_stall")))
    return out


def hay_shed(col):
    tin, pole, hay = M.get("rn_tin"), M.get("wood_dark"), M.get("zoo_hay")
    out = []
    for y in (-4.85, -1.65, 1.65, 4.85):
        out.append(kit.lathe("pole", [(0.0, 0.12), (4.3, 0.12), (4.35, 0.0)], col, pole, n=7, axis='Z', at=(3.3, y, 0)))
        out.append(kit.lathe("pole", [(0.0, 0.12), (3.3, 0.12), (3.35, 0.0)], col, pole, n=7, axis='Z', at=(-3.3, y, 0)))
    out.append(kit.prism("roof", [(-3.8, 3.2), (3.8, 4.25), (3.8, 4.33), (-3.8, 3.28)], -5.4, 5.4, col, tin))
    out.append(kit.box("back", -3.45, -3.35, -5.0, 5.0, 0.0, 3.2, col, M.get("rn_stall")))
    for k, (x1, z1) in enumerate(((1.8, 0.9), (1.2, 1.8), (0.4, 2.7))):
        out.append(kit.box("bales", -3.2, x1, -4.6, 4.6, z1 - 0.9, z1, col, hay, bev=0.05))
        for j in range(1, 8):
            y = -4.6 + j * 9.2 / 8 + (0.3 if k % 2 else 0)
            out.append(kit.box("seam", x1, x1 + 0.01, y - 0.02, y + 0.02, z1 - 0.88, z1 - 0.02, col, M.get("rn_floor")))
    return out


MODELS = {"ranch_gate": ranch_gate, "farmhouse": farmhouse, "horse_barn": horse_barn, "hay_shed": hay_shed}
