"""The zoo's barriers and pen dressing (park.py builds them in the `park` set; render/zooView.ts lays
them out from world/grounds.ts).

Barrier panels run 3 m along Y (from -1.5 to +1.5), standing on the origin, so the client repeats
them down a fence line; their public face is +X. All are see-through above knee height, so the
animals show from the path at eye level and from the street camera above:
  zoo_rail   the perimeter railing: 2.4 m steel bars with spear tops between top and bottom rails
  zoo_pier   a brick pier where the railing turns a corner or meets the gate
  pen_fence  a pen's back and side fences: timber posts, a kick board and top rail, steel cables
  pen_front  a viewing barrier: a stone plinth with a steel handrail and close balusters
  pen_glass  a viewing barrier for the big cats and bears: the plinth with a glass screen
Dressing: rocks, a fallen log, a water trough, hay bales, an acacia (a savanna tree)."""
import math
import random

import kit
import materials as M

HALF = 1.5


def zoo_rail(col):
    steel = M.get("zoo_steel")
    out = [kit.box("post", -0.05, 0.05, -HALF, -HALF + 0.1, 0.0, 2.45, col, steel)]
    for z in (0.12, 2.18):
        out.append(kit.box("rail", -0.035, 0.035, -HALF, HALF, z - 0.03, z + 0.03, col, steel))
    n = 20
    for k in range(n):
        y = -HALF + 0.12 + k * (2 * HALF - 0.12) / n
        out.append(kit.box("bar", -0.013, 0.013, y - 0.013, y + 0.013, 0.08, 2.3, col, steel))
        out.append(kit.lathe("spear", [(2.3, 0.03), (2.42, 0.0)], col, steel, n=4, axis='Z', at=(0, y, 0)))
    return out


def zoo_pier(col):
    brick = M.get("zoo_brick")
    out = [kit.box("pier", -0.3, 0.3, -0.3, 0.3, 0.0, 2.6, col, brick, bev=0.01)]
    out.append(kit.box("cap", -0.36, 0.36, -0.36, 0.36, 2.6, 2.72, col, M.get("pk_coping"), bev=0.02))
    out.append(kit.lathe("ball", [(2.72, 0.12), (2.8, 0.17), (2.94, 0.14), (3.0, 0.0)], col, M.get("pk_coping"), n=10, axis='Z'))
    return out


def pen_fence(col):
    timber, cable = M.get("zoo_timber"), M.get("zoo_cable")
    out = [kit.box("post", -0.08, 0.08, -HALF, -HALF + 0.16, 0.0, 2.15, col, timber, bev=0.01)]
    out.append(kit.box("kick", -0.025, 0.025, -HALF, HALF, 0.0, 0.32, col, timber))
    out.append(kit.box("top", -0.06, 0.06, -HALF, HALF, 2.0, 2.1, col, timber, bev=0.01))
    for k in range(6):
        z = 0.5 + k * 0.25
        out.append(kit.tube("cable", [(0, -HALF, z), (0, HALF, z)], 0.008, col, cable, n=4))
    for k in range(1, 6):
        y = -HALF + k * 0.5
        out.append(kit.tube("stay", [(0, y, 0.32), (0, y, 2.0)], 0.007, col, cable, n=4))
    return out


def _plinth(col):
    return [kit.box("plinth", -0.2, 0.2, -HALF, HALF, 0.0, 0.55, col, M.get("pk_stone")),
            kit.box("coping", -0.24, 0.24, -HALF, HALF, 0.55, 0.62, col, M.get("pk_coping"), bev=0.015)]


def pen_front(col):
    steel = M.get("zoo_steel")
    out = _plinth(col)
    out.append(kit.box("post", -0.03, 0.03, -HALF, -HALF + 0.06, 0.62, 1.12, col, steel))
    out.append(kit.tube("handrail", [(0, -HALF, 1.12), (0, HALF, 1.12)], 0.03, col, steel, n=8))
    out.append(kit.box("midrail", -0.015, 0.015, -HALF, HALF, 0.68, 0.71, col, steel))
    for k in range(24):
        y = -HALF + 0.06 + k * 0.125
        out.append(kit.box("baluster", -0.008, 0.008, y - 0.008, y + 0.008, 0.62, 1.1, col, steel))
    return out


def pen_glass(col):
    steel = M.get("zoo_steel")
    out = _plinth(col)
    out.append(kit.box("glass", -0.015, 0.015, -HALF + 0.04, HALF - 0.04, 0.62, 2.5, col, M.get("zoo_glass")))
    out.append(kit.box("mullion", -0.05, 0.05, -HALF, -HALF + 0.08, 0.62, 2.58, col, steel))
    out.append(kit.box("cap", -0.05, 0.05, -HALF, HALF, 2.5, 2.58, col, steel))
    out.append(kit.tube("handrail", [(0.32, -HALF, 1.0), (0.32, HALF, 1.0)], 0.025, col, steel, n=8))
    for y in (-0.75, 0.75):
        out.append(kit.tube("bracket", [(0.2, y, 0.9), (0.32, y, 1.0)], 0.015, col, steel, n=4))
    return out


def _boulder(name, c, r, col, mat, seed):
    """A faceted boulder: a coarse sphere, its points pushed in and out."""
    rng = random.Random(seed)
    rings = []
    for i in range(1, 5):
        a = math.pi * i / 5
        ring = []
        for k in range(7):
            t = 2 * math.pi * k / 7
            f = 0.82 + rng.random() * 0.3
            ring.append((c[0] + r * f * math.sin(a) * math.cos(t), c[1] + r * f * 0.85 * math.sin(a) * math.sin(t),
                         max(0.0, c[2] + r * 0.62 * math.cos(a))))
        rings.append(ring)
    v, f = kit.loft(rings)
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=False))


def rocks(col):
    """A rock outcrop about 3.5 m across: a big boulder with two smaller against it."""
    return [_boulder("rock", (0, 0, 0.5), 1.5, col, M.get("zoo_rock"), 3),
            _boulder("rock", (1.1, 0.9, 0.25), 0.8, col, M.get("zoo_rock_dk"), 7),
            _boulder("rock", (-1.0, -0.8, 0.2), 0.65, col, M.get("zoo_rock"), 11)]


def log(col):
    """A fallen trunk 3.6 m long, a stub of a branch, a root plate at one end."""
    bark = M.get("bark")
    out = [kit.tube("trunk", [(-1.8, 0, 0.26), (0, 0.05, 0.24), (1.8, -0.05, 0.2)], 0.26, col, bark, n=10)]
    out.append(kit.tube("branch", [(0.4, 0.15, 0.36), (0.8, 0.7, 0.62)], 0.08, col, bark, n=6))
    out.append(kit.lathe("roots", [(-1.95, 0.0), (-1.9, 0.55), (-1.75, 0.5), (-1.7, 0.0)], col, bark, n=9, axis='X', at=(0, 0, 0.3)))
    return out


def trough(col):
    """A concrete water trough 2 m long, full."""
    return [kit.box("trough", -0.35, 0.35, -1.0, 1.0, 0.0, 0.5, col, M.get("st_concrete"), bev=0.03),
            kit.box("water", -0.28, 0.28, -0.93, 0.93, 0.0, 0.45, col, M.get("pk_water"))]


def hay(col):
    """Three square bales, two on the ground and one across them."""
    h = M.get("zoo_hay")
    out = [kit.box("bale", -0.45, 0.45, -0.5, 0.0, 0.0, 0.42, col, h, bev=0.04), kit.box("bale", -0.45, 0.45, 0.02, 0.52, 0.0, 0.42, col, h, bev=0.04)]
    b = kit.box("bale", -0.25, 0.25, -0.45, 0.45, 0.0, 0.42, col, h, bev=0.04)
    kit.place(b, (0, 0, 0.42), (0, 0, 0.2))
    return out + [b]


def acacia(col):
    """A flat-topped savanna tree about 5 m high: a leaning trunk forking into a wide, thin crown."""
    bark, leaf = M.get("bark"), M.get("leaf")
    out = [kit.tube("trunk", [(0, 0, 0), (0.2, 0, 1.6), (0.35, 0.1, 2.6)], 0.16, col, bark, n=8)]
    tops = [(1.6, 0.8, 4.2), (-1.2, 1.1, 4.0), (0.6, -1.6, 4.3), (-0.9, -1.0, 4.1)]
    for t in tops:
        out.append(kit.tube("limb", [(0.35, 0.1, 2.6), ((0.35 + t[0]) / 2, (0.1 + t[1]) / 2, 3.4), t], 0.07, col, bark, n=6))
    pads = [kit.lathe("pad", [(-0.25, 0.0), (-0.2, 1.4), (0.15, 1.5), (0.3, 0.0)], col, leaf, n=10, axis='Z', at=(t[0], t[1], t[2] + 0.15)) for t in tops]
    pads.append(kit.lathe("pad", [(-0.25, 0.0), (-0.2, 1.6), (0.2, 1.6), (0.35, 0.0)], col, leaf, n=10, axis='Z', at=(0.3, 0.1, 4.45)))
    out.append(kit.fuse("crown", pads, col, voxel=0.12, tris_to=500, smooth=2))
    return out


MODELS = {"zoo_rail": zoo_rail, "zoo_pier": zoo_pier, "pen_fence": pen_fence, "pen_front": pen_front, "pen_glass": pen_glass,
          "rocks": rocks, "log": log, "trough": trough, "hay": hay, "acacia": acacia}
