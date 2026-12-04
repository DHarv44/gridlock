"""A horse ranch's fences and paddock pieces (park.py builds them in the `park` set; render/zooView.ts
lays them out from world/ranch.ts).

Fence panels run along Y, standing on the origin, one post at their -Y end so a run of them has a
post every panel; their outside is +X (the boards and rails are on the horses' side, -X):
  ranch_board   white three-board fencing (the road frontage, the arena), 3 m, 1.4 m high
  ranch_rail    post-and-rail paddock fencing: round posts, three rails, weathered, 3 m
  round_panel   a round pen's galvanised pipe panel, 4.2 m, 1.8 m high
  farm_gate     a five-bar tubular gate swung open and tied back along the fence: its hinge post on
                the origin, the gate lying back along -X just outside the line (+Y)
Dressing: a round bale in a ring feeder, a show jump (two wings, two striped poles), a run-in shed
(open to +X). Each stands on the origin, Z up, its front toward +X."""
import math

import kit
import materials as M

HALF = 1.5


def ranch_board(col):
    white = M.get("rn_white")
    out = [kit.box("post", -0.12, 0.0, -HALF, -HALF + 0.12, 0.0, 1.42, col, white, bev=0.01)]
    for z in (0.45, 0.86, 1.26):
        out.append(kit.box("board", -0.145, -0.12, -HALF, HALF, z - 0.075, z + 0.075, col, white))
    return out


def ranch_rail(col):
    wood = M.get("rn_rail")
    out = [kit.lathe("post", [(0.0, 0.085), (1.3, 0.085), (1.36, 0.0)], col, wood, n=7, axis='Z', at=(0, -HALF + 0.09, 0))]
    for z in (0.42, 0.82, 1.2):
        out.append(kit.tube("rail", [(-0.03, -HALF, z), (-0.03, 0.0, z + 0.012), (-0.03, HALF, z)], 0.055, col, wood, n=5))
    return out


def round_panel(col):
    galv, H = M.get("st_galv"), 2.1
    out = [kit.tube("upright", [(0, -H + 0.04, 0.0), (0, -H + 0.04, 1.82)], 0.03, col, galv, n=6)]
    for z in (0.32, 0.62, 0.92, 1.22, 1.52, 1.78):
        out.append(kit.tube("pipe", [(0, -H, z), (0, H, z)], 0.024, col, galv, n=5, caps=False))
    out.append(kit.box("foot", -0.12, 0.12, -H, -H + 0.08, 0.0, 0.03, col, galv))
    return out


def farm_gate(col):
    galv, wood = M.get("st_galv"), M.get("rn_rail")
    out = [kit.lathe("hinge_post", [(0.0, 0.1), (1.5, 0.1), (1.56, 0.0)], col, wood, n=7, axis='Z')]
    L, y = 3.3, 0.22
    frame = [(-0.12, y, 0.25), (-0.12, y, 1.32), (-L, y, 1.32), (-L, y, 0.25), (-0.12, y, 0.25)]
    out.append(kit.tube("frame", frame, 0.025, col, galv, n=5, caps=False))
    for z in (0.52, 0.79, 1.05):
        out.append(kit.tube("bar", [(-0.12, y, z), (-L, y, z)], 0.017, col, galv, n=4, caps=False))
    out.append(kit.tube("brace", [(-0.12, y, 0.25), (-L * 0.5, y, 1.32)], 0.017, col, galv, n=4, caps=False))
    for z in (0.4, 1.2):
        out.append(kit.tube("hinge", [(0.0, 0.0, z), (-0.12, y, z)], 0.02, col, M.get("rn_bar"), n=4))
    return out


def bale_feeder(col):
    """A round bale standing on end in a galvanised ring feeder."""
    galv, hay = M.get("st_galv"), M.get("zoo_hay")
    out = [kit.lathe("bale", [(0.0, 0.0), (0.0, 0.7), (0.06, 0.76), (1.14, 0.76), (1.2, 0.68), (1.2, 0.0)], col, hay, n=16, axis='Z')]
    for z in (0.25, 1.15):
        ring = [(1.0 * math.cos(2 * math.pi * k / 16), 1.0 * math.sin(2 * math.pi * k / 16), z) for k in range(17)]
        out.append(kit.tube("ring", ring, 0.03, col, galv, n=5, caps=False))
    for k in range(12):
        a = 2 * math.pi * k / 12
        out.append(kit.tube("bar", [(1.0 * math.cos(a), 1.0 * math.sin(a), 0.0), (1.0 * math.cos(a + 0.18), 1.0 * math.sin(a + 0.18), 1.15)], 0.02, col, galv, n=4))
    return out


def show_jump(col):
    """A show jump: two wing standards and two poles striped red and white, the top one at 1 m."""
    white, red = M.get("rn_white"), M.get("rn_red")
    out = []
    for sd in (-1, 1):
        y = sd * 1.85
        out.append(kit.box("wing", -0.35, 0.35, y - 0.04, y + 0.04, 0.0, 1.25, col, white, bev=0.01))
        out.append(kit.box("foot", -0.45, 0.45, y - 0.06, y + 0.06, 0.0, 0.06, col, white))
        out.append(kit.box("stripe", -0.36, 0.36, y - 0.045, y + 0.045, 0.6, 0.75, col, red))
    for z, x in ((0.5, 0.0), (1.0, 0.0)):
        for k in range(6):
            y0 = -1.8 + 3.6 * k / 6
            out.append(kit.tube("pole", [(x, y0, z), (x, y0 + 0.6, z)], 0.05, col, red if k % 2 else white, n=6))
    return out


def run_in_shed(col):
    """A field shelter 8 m wide and 4.5 deep, open to +X: timber walls, a tin roof sloping back."""
    wood, tin = M.get("rn_stall"), M.get("rn_tin")
    out = [kit.box("back", -2.25, -2.1, -4.0, 4.0, 0.0, 2.6, col, wood)]
    for y in (-4.0, 3.85):
        out.append(kit.prism("side", [(-2.25, 0.0), (2.1, 0.0), (2.1, 3.1), (-2.25, 2.6)], y, y + 0.15, col, wood))
    out.append(kit.prism("roof", [(-2.5, 2.55), (2.4, 3.13), (2.4, 3.2), (-2.5, 2.62)], -4.2, 4.2, col, tin))
    for y in (-4.0, 0.0, 3.85):
        out.append(kit.box("pole", 2.0, 2.15, y, y + 0.15, 0.0, 3.1, col, M.get("wood_dark")))
    out.append(kit.box("bedding", -2.1, 2.0, -3.85, 3.85, 0.0, 0.04, col, M.get("zoo_hay")))
    return out


MODELS = {"ranch_board": ranch_board, "ranch_rail": ranch_rail, "round_panel": round_panel, "farm_gate": farm_gate,
          "bale_feeder": bale_feeder, "show_jump": show_jump, "run_in_shed": run_in_shed}
