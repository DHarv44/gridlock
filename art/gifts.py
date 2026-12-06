"""Nicky Claus's gifts (docs/SANTA.md, "His gifts"), the pickups he drops: in the `park` prop set.

  gift_box   a parcel lifted off a Swiftbox truck and re-wrapped in plain brown paper: a red ribbon
             both ways round it and a bow on top, NOT SWIFTBOX hand-stamped in red on the lid (a
             little askew), and a scrap of Swiftbox's orange tape still on one corner
  gift_coal  a lump of coal with the same red ribbon and bow (for Swiftbox staff and bounty hunters)

Each stands on the origin, Z up, its front toward +X; the box is 0.42 x 0.32 x 0.26 m, the coal about
0.26 m across."""
import math
import random

import bmesh
import bpy

import kit
import materials as M
import parts

RIBBON = "fh_red"


def bow(x, y, z, col, s=1.0):
    """A ribbon bow: two loops, two tails and a knot, sitting on a surface at height z."""
    red = M.get(RIBBON)
    out = []
    for sd in (1, -1):
        loop = [(x, y, z), (x + 0.02 * s, y + sd * 0.05 * s, z + 0.07 * s), (x, y + sd * 0.1 * s, z + 0.05 * s),
                (x - 0.02 * s, y + sd * 0.06 * s, z + 0.015 * s), (x, y, z + 0.01 * s)]
        out.append(kit.tube("bow_loop", loop, 0.012 * s, col, red, n=5))
        out.append(kit.prism("bow_tail", [(x + 0.01 * s, z + 0.005), (x + 0.05 * s, z + 0.005), (x + 0.1 * s, z + 0.002), (x + 0.03 * s, z + 0.012)],
                             y + (0.005 if sd > 0 else -0.035) * s, y + (0.035 if sd > 0 else -0.005) * s, col, red))
    out.append(kit.box("knot", x - 0.02 * s, x + 0.02 * s, y - 0.02 * s, y + 0.02 * s, z, z + 0.035 * s, col, red, bev=0.008 * s))
    return out


def gift_box(col):
    hx, hy, h = 0.21, 0.16, 0.26
    paper, red = M.get("np_paper"), M.get(RIBBON)
    out = [kit.box("parcel", -hx, hx, -hy, hy, 0.0, h, col, paper, bev=0.012, seg=2)]
    # The ribbon both ways round, over the top and down every side.
    w, e = 0.022, 0.003
    out.append(kit.box("ribbon", -hx - e, hx + e, -w, w, -0.001, h + e, col, red))
    out.append(kit.box("ribbon", -w - 0.04, w - 0.04, -hy - e, hy + e, -0.001, h + e, col, red))
    out += bow(-0.04, 0.0, h + e, col)
    # NOT SWIFTBOX, stamped on the lid in a red box border, turned a little.
    a = math.radians(-9)
    cx, cy = 0.1, 0.06
    stamp = M.get("np_stamp")
    out.append(parts.text("stamp", "NOT\nSWIFTBOX", 0.032, (cx, cy, h + 0.004), (0, 0, a + math.pi / 2), col, "np_stamp", depth=0.001))
    for (u0, v0), (u1, v1) in (((-0.04, -0.075), (0.04, -0.075)), ((0.04, -0.075), (0.04, 0.075)), ((0.04, 0.075), (-0.04, 0.075)), ((-0.04, 0.075), (-0.04, -0.075))):
        p = [(cx + u * math.cos(a) - v * math.sin(a), cy + u * math.sin(a) + v * math.cos(a), h + 0.004) for u, v in ((u0, v0), (u1, v1))]
        out.append(kit.tube("stamp_edge", p, 0.0035, col, stamp, n=4))
    # Swiftbox's orange tape, still on a back corner under the paper's torn edge.
    out.append(kit.box("tape", -hx - 0.002, -hx + 0.06, hy - 0.05, hy + 0.002, h - 0.06, h + 0.002, col, M.get("gf_tape")))
    out.append(kit.box("tear", -hx + 0.055, -hx + 0.075, hy - 0.06, hy + 0.003, h - 0.07, h + 0.003, col, paper))
    return out


def gift_coal(col):
    """A lump of coal: a jagged knob of facets, tied round with the ribbon and its bow."""
    me = bpy.data.meshes.new("coal")
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.12)
    rng = random.Random(7)
    for v in bm.verts:
        k = 0.78 + 0.4 * rng.random()
        v.co.x *= k * 1.1
        v.co.y *= k
        v.co.z = v.co.z * k * 0.8 + 0.1
    bm.to_mesh(me)
    bm.free()
    coal = bpy.data.objects.new("coal", me)
    col.objects.link(coal)
    coal.data.materials.append(M.get("gf_coal"))
    out = [coal]
    # Tied both ways round, tight enough that the lump's corners poke through.
    ts = [2 * math.pi * i / 14 for i in range(15)]
    out.append(kit.tube("ribbon", [(0.115 * math.cos(t), 0.1 * math.sin(t), 0.1) for t in ts], 0.011, col, M.get(RIBBON), n=4))
    out.append(kit.tube("ribbon", [(0.0, 0.1 * math.cos(t), 0.1 + 0.092 * math.sin(t)) for t in ts], 0.011, col, M.get(RIBBON), n=4))
    out += bow(0.0, 0.0, 0.19, col, s=0.8)
    return out


MODELS = {"gift_box": gift_box, "gift_coal": gift_coal}
