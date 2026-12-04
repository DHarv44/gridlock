"""A rendering works' buildings and yard (the glue factory; park.py builds them in the `park` set;
render/zooView.ts places them from world/knacker.ts, whose footprints match these):
  glue_works   the old brick works, 44 m long (Y) and 16 deep: a sawtooth-roofed hall with arched
               windows between brick pilasters, the office block at its +Y end (toward the drive),
               the painted sign band along the +X front (the road), three loading bays on a raised
               dock under a canopy along the back, steam pipes out to the stacks behind
  glue_stack   a round brick chimney 25.6 m tall on a stone plinth, iron bands and a ladder, sooty top
  gate_hut     the scale house by the gate (SCALE HOUSE): brick, flat roof, a sliding window and
               ledge on +Y (the drive), its door on -Y
  weighbridge  the truck scale: a steel plate let into the drive (along X) with its ramps
  drums        a pallet of oil drums with a couple more beside it
  skip         an open steel dumpster, rusted, half full of scrap
  pallets      a stack of old pallets
Each stands on the origin, Z up, its front toward +X."""
import math

import bpy  # noqa: F401  (parts.text needs Blender's curves)

import kit
import materials as M
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))
FACE_Y = (math.radians(90), 0, math.radians(180))

# The hall's half depth, its Y span, the office block's far end, the wall height, a roof tooth.
HX, Y0, Y1, OFF, WALL, TOOTH = 8.0, -22.0, 12.0, 22.0, 8.5, 4.25
TEETH = int((Y1 - Y0) / TOOTH)
# The stacks stand 3.5 m behind the back wall, 16 m either side of the middle (world/knacker.ts STACKS).
STACK_X, STACK_Y = -HX - 3.5, 16.0


def _slab(name, pts, x0, x1, col, mat):
    """A side-on polygon [(y, z)] in a wall facing X, extruded from x0 to x1 (convex pieces only)."""
    k = len(pts)
    v = [(x0, y, z) for y, z in pts] + [(x1, y, z) for y, z in pts]
    f = [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    return kit.recalc(kit.mesh(name, v, f, col, mat))


def _arch_window(out, col, x, y, face, z0=3.0, z1=6.4, w=1.7):
    """A tall window with a round head in a wall facing +X (face 1) or -X (-1): grimy panes, iron
    glazing bars, a stone sill and a half-round arch of darker brick."""
    r, zc = w / 2, z1 - w / 2
    xa, xb = sorted((x, x + face * 0.03))
    glass, bar = M.get("gw_glass"), M.get("rn_bar")
    out.append(kit.box("pane", xa, xb, y - r, y + r, z0, zc, col, glass))
    n = 8
    rim = [(y + math.cos(math.pi * k / n) * r, zc + math.sin(math.pi * k / n) * r) for k in range(n + 1)]
    out.append(_slab("head", [(y, zc)] + rim, xa, xb, col, glass))
    ra, rb = sorted((x, x + face * 0.07))
    for k in range(n):
        a0, a1 = math.pi * k / n, math.pi * (k + 1) / n
        piece = [(y + math.cos(a0) * r, zc + math.sin(a0) * r), (y + math.cos(a0) * (r + 0.24), zc + math.sin(a0) * (r + 0.24)),
                 (y + math.cos(a1) * (r + 0.24), zc + math.sin(a1) * (r + 0.24)), (y + math.cos(a1) * r, zc + math.sin(a1) * r)]
        out.append(_slab("arch", piece, ra, rb, col, M.get("gw_brick_dk")))
    sa, sb = sorted((x, x + face * 0.14))
    out.append(kit.box("sill", sa, sb, y - r - 0.15, y + r + 0.15, z0 - 0.16, z0, col, M.get("gw_stone")))
    ba, bb = sorted((x, x + face * 0.05))
    for k in (1, 2):
        z = z0 + (zc - z0) * k / 3
        out.append(kit.box("bar", ba, bb, y - r, y + r, z - 0.03, z + 0.03, col, bar))
    out.append(kit.box("bar", ba, bb, y - r, y + r, zc - 0.03, zc + 0.03, col, bar))
    out.append(kit.box("mullion", ba, bb, y - 0.03, y + 0.03, z0, z1 - 0.05, col, bar))


def _sq_window(out, col, x, y, z0, z1, w, face):
    """A sash window with a stone lintel and sill, in a wall facing +X (face 1) or -X (-1)."""
    xa, xb = sorted((x, x + face * 0.03))
    out.append(kit.box("pane", xa, xb, y - w / 2, y + w / 2, z0, z1, col, M.get("gw_glass")))
    ba, bb = sorted((x, x + face * 0.05))
    out.append(kit.box("sash", ba, bb, y - w / 2, y + w / 2, (z0 + z1) / 2 - 0.03, (z0 + z1) / 2 + 0.03, col, M.get("rn_white")))
    la, lb = sorted((x, x + face * 0.1))
    out.append(kit.box("lintel", la, lb, y - w / 2 - 0.15, y + w / 2 + 0.15, z1, z1 + 0.25, col, M.get("gw_stone")))
    out.append(kit.box("sill", la, lb, y - w / 2 - 0.1, y + w / 2 + 0.1, z0 - 0.12, z0, col, M.get("gw_stone")))


def _hall(out, col):
    brick, dark, tin = M.get("gw_brick"), M.get("gw_brick_dk"), M.get("rn_tin")
    out.append(kit.box("plinth", -HX - 0.1, HX + 0.1, Y0 - 0.1, OFF + 0.1, 0.0, 0.7, col, M.get("gw_stone")))
    for sd in (-1, 1):
        out.append(kit.box("wall", sd * HX - 0.2, sd * HX + 0.2, Y0, Y1, 0.0, WALL, col, brick))
        out.append(kit.box("band", sd * HX - 0.24, sd * HX + 0.24, Y0, Y1, WALL - 0.6, WALL - 0.35, col, dark))
        for k in range(TEETH + 1):
            y = Y0 + k * TOOTH
            out.append(kit.box("pilaster", sd * HX - 0.35, sd * HX + 0.35, y - 0.35, y + 0.35, 0.0, WALL + 0.15, col, dark))
    out.append(kit.box("end", -HX, HX, Y0 - 0.2, Y0 + 0.2, 0.0, WALL, col, brick))
    # The sawtooth roof: each tooth a tin slope rising toward +Y and a steep glazed face, brick gables.
    for k in range(TEETH):
        ya, yb = Y0 + k * TOOTH, Y0 + (k + 1) * TOOTH
        out.append(kit.box("glazing", -HX + 0.2, HX - 0.2, yb - 0.1, yb, WALL, WALL + 3.0, col, M.get("gw_glass")))
        slope = [(-HX - 0.3, ya, WALL), (HX + 0.3, ya, WALL), (HX + 0.3, yb, WALL + 3.0), (-HX - 0.3, yb, WALL + 3.0)]
        top = [(x, y, z + 0.12) for x, y, z in slope]
        out.append(kit.recalc(kit.mesh("roof", slope + top, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], col, tin)))
        for sd in (-1, 1):
            out.append(_slab("gable", [(ya, WALL), (yb, WALL), (yb, WALL + 3.0)], sd * HX - 0.2, sd * HX + 0.2, col, brick))
        if k % 2 == 0:
            out.append(kit.lathe("vent", [(0.0, 0.35), (0.9, 0.35), (1.05, 0.55), (1.15, 0.0)], col, M.get("gw_rust"), n=8, axis='Z', at=(0.0, ya + 0.6 * TOOTH, WALL + 1.8)))
    for k in range(TEETH):
        _arch_window(out, col, HX + 0.2, Y0 + (k + 0.5) * TOOTH, 1)


def _office(out, col):
    brick, stone = M.get("gw_brick"), M.get("gw_stone")
    out.append(kit.box("office", -HX, HX, Y1, OFF, 0.0, 7.2, col, brick))
    out.append(kit.box("parapet", -HX - 0.15, HX + 0.15, Y1 - 0.15, OFF + 0.15, 7.2, 7.8, col, M.get("gw_brick_dk")))
    out.append(kit.box("coping", -HX - 0.2, HX + 0.2, Y1 - 0.2, OFF + 0.2, 7.8, 7.95, col, stone))
    for z0, z1 in ((1.3, 2.9), (4.4, 6.0)):
        for y in (14.0, 17.0):
            _sq_window(out, col, HX, y, z0, z1, 1.3, 1)
            _sq_window(out, col, -HX, y, z0, z1, 1.3, -1)
        for x in (-4.5, 0.0, 4.5):
            out.append(kit.box("pane", x - 0.65, x + 0.65, OFF, OFF + 0.03, z0, z1, col, M.get("gw_glass")))
            out.append(kit.box("lintel", x - 0.8, x + 0.8, OFF, OFF + 0.1, z1, z1 + 0.25, col, stone))
    _sq_window(out, col, HX, 20.0, 4.4, 6.0, 1.3, 1)
    out.append(kit.box("door", HX, HX + 0.04, 19.4, 20.6, 0.7, 3.0, col, M.get("rn_green")))
    out.append(kit.box("fanlight", HX, HX + 0.04, 19.4, 20.6, 3.05, 3.45, col, M.get("gw_glass")))
    out.append(kit.box("step", HX, HX + 1.0, 19.1, 20.9, 0.0, 0.35, col, stone))
    out.append(kit.box("step", HX, HX + 0.6, 19.1, 20.9, 0.35, 0.7, col, stone))
    out.append(kit.box("plate", HX, HX + 0.03, 18.75, 19.15, 1.6, 1.9, col, M.get("gw_cream")))


def _front_sign(out, col):
    # Proud of the pilasters (which stand out to HX + 0.35).
    out.append(kit.box("sign", HX + 0.36, HX + 0.46, -19.0, 9.0, 6.75, 8.0, col, M.get("gw_sign")))
    out.append(text("name", "HARLAN BROS. RENDERING CO.", 0.78, (HX + 0.48, -5.0, 7.5), FACE_X, col, "gw_cream", depth=0.02))
    out.append(text("trade", "GLUE - TALLOW - BONE MEAL", 0.34, (HX + 0.48, -5.0, 6.95), FACE_X, col, "gw_cream", depth=0.02))


def _dock(out, col):
    """The back: a raised concrete dock under a tin canopy, three roller doors onto it."""
    dx = -HX - 2.2
    out.append(kit.box("dock", dx, -HX, -17.0, 9.0, 0.0, 1.2, col, M.get("gw_conc")))
    out.append(kit.box("dock_edge", dx - 0.1, dx + 0.05, -17.0, 9.0, 0.95, 1.25, col, M.get("in_yellow")))
    for y in (-14.0, -4.0, 6.0):
        out.append(kit.box("roller", -HX - 0.24, -HX - 0.2, y - 1.8, y + 1.8, 1.2, 5.2, col, M.get("gw_door")))
        for k in range(14):
            z = 1.35 + k * 0.28
            out.append(kit.box("slat", -HX - 0.27, -HX - 0.24, y - 1.8, y + 1.8, z, z + 0.04, col, M.get("rn_bar")))
        out.append(kit.box("roll_box", -HX - 0.6, -HX - 0.2, y - 1.95, y + 1.95, 5.2, 5.75, col, M.get("gw_door")))
        for yy in (y - 2.0, y + 2.0):
            out.append(kit.box("bumper", dx - 0.2, dx - 0.05, yy - 0.25, yy + 0.25, 0.3, 1.0, col, M.get("rn_bar")))
    for y in (-9.0, 1.0):
        _arch_window(out, col, -HX - 0.2, y, -1)
    out.append(kit.prism("canopy", [(dx - 0.6, 5.6), (-HX, 6.3), (-HX, 6.42), (dx - 0.6, 5.72)], -17.5, 9.5, col, M.get("rn_tin")))
    for y in (-17.0, -9.0, 1.0, 9.0):
        out.append(kit.tube("stay", [(dx - 0.5, y, 5.62), (-HX, y, 7.4)], 0.04, col, M.get("rn_bar"), n=4))
    # Lagged steam pipes from the hall into the two stacks behind it, on posts.
    for y in (-STACK_Y, STACK_Y):
        out.append(kit.tube("pipe", [(-HX - 0.2, y, 7.0), (STACK_X + 1.0, y, 7.0)], 0.22, col, M.get("gw_cream"), n=8))
        out.append(kit.tube("post", [(-HX - 1.6, y, 0.0), (-HX - 1.6, y, 6.8)], 0.08, col, M.get("gw_rust"), n=6, caps=False))


def glue_works(col):
    out = []
    _hall(out, col)
    _office(out, col)
    _front_sign(out, col)
    _dock(out, col)
    return out


def glue_stack(col):
    brick, soot, iron = M.get("gw_brick"), M.get("gw_soot"), M.get("rn_bar")
    out = [kit.box("plinth", -1.6, 1.6, -1.6, 1.6, 0.0, 1.6, col, M.get("gw_stone"), bev=0.04)]
    out.append(kit.lathe("shaft", [(1.6, 1.25), (21.5, 0.92)], col, brick, n=16, axis='Z', caps=False))
    out.append(kit.lathe("sooty", [(21.4, 0.925), (24.4, 0.85)], col, soot, n=16, axis='Z', caps=False))
    out.append(kit.lathe("cap", [(24.4, 0.85), (24.5, 1.08), (25.2, 1.08), (25.3, 0.98), (25.6, 0.98), (25.6, 0.72), (24.9, 0.72)], col, soot, n=16, axis='Z', caps=False))
    for z in (6.0, 11.0, 16.0, 20.5):
        rr = 1.25 + (0.92 - 1.25) * (z - 1.6) / 19.9 + 0.04
        out.append(kit.lathe("band", [(z, rr), (z + 0.18, rr)], col, iron, n=16, axis='Z', caps=False))
    # The ladder up its +X side, standing off the brick.
    for y in (-0.22, 0.22):
        out.append(kit.tube("rail", [(1.42, y, 1.6), (1.12, y, 24.4)], 0.025, col, iron, n=4))
    for k in range(76):
        z = 1.9 + k * 0.3
        x = 1.42 + (1.12 - 1.42) * (z - 1.6) / 22.8
        out.append(kit.box("rung", x - 0.015, x + 0.015, -0.22, 0.22, z - 0.015, z + 0.015, col, iron))
    return out


def gate_hut(col):
    stone = M.get("gw_stone")
    out = [kit.box("walls", -1.4, 1.4, -1.7, 1.7, 0.0, 2.6, col, M.get("gw_brick"))]
    out.append(kit.box("roof", -1.65, 1.65, -1.95, 1.95, 2.6, 2.82, col, M.get("gw_conc")))
    # The sliding window onto the drive (+Y), a ledge under it, the sign above.
    out.append(kit.box("window", -0.9, 0.9, 1.7, 1.73, 1.05, 2.05, col, M.get("gw_glass")))
    out.append(kit.box("frame", -0.03, 0.03, 1.7, 1.75, 1.05, 2.05, col, M.get("rn_white")))
    out.append(kit.box("ledge", -1.0, 1.0, 1.7, 2.05, 0.98, 1.05, col, stone))
    out.append(kit.box("sign", -1.2, 1.2, 1.7, 1.74, 2.15, 2.5, col, M.get("gw_sign")))
    out.append(text("sign", "SCALE HOUSE", 0.2, (0.0, 1.76, 2.32), FACE_Y, col, "gw_cream", depth=0.01))
    out.append(kit.box("door", -0.45, 0.45, -1.73, -1.7, 0.0, 2.1, col, M.get("rn_green")))
    _sq_window(out, col, 1.4, 0.0, 1.1, 2.0, 1.0, 1)
    out.append(kit.box("pipe", -1.25, -1.15, 1.7, 1.8, 0.0, 2.8, col, M.get("rn_bar")))
    return out


def weighbridge(col):
    tread, frame = M.get("gw_tread"), M.get("rn_bar")
    out = [kit.box("plate", -3.5, 3.5, -1.5, 1.5, 0.0, 0.1, col, tread)]
    for sd in (-1, 1):
        out.append(kit.prism("ramp", [(sd * 3.5, 0.1), (sd * 4.4, 0.0), (sd * 3.5, 0.0)], -1.5, 1.5, col, tread))
        out.append(kit.box("edge", -3.5, 3.5, sd * 1.5 - 0.06, sd * 1.5 + 0.06, 0.0, 0.12, col, frame))
    for x in (-1.75, 0.0, 1.75):
        out.append(kit.box("seam", x - 0.03, x + 0.03, -1.5, 1.5, 0.1, 0.11, col, frame))
    return out


def drums(col):
    out = [kit.box("pallet", -0.62, 0.62, -0.62, 0.62, 0.0, 0.14, col, M.get("rn_stall"))]
    spots = [(-0.3, -0.3, 0.14, "gw_drum_b"), (0.3, -0.3, 0.14, "gw_drum_r"), (-0.3, 0.3, 0.14, "gw_rust"),
             (0.3, 0.3, 0.14, "gw_drum_b"), (1.0, -0.1, 0.0, "gw_rust"), (0.95, 0.65, 0.0, "gw_drum_r")]
    for x, y, z, m in spots:
        out.append(kit.lathe("drum", [(0.0, 0.0), (0.0, 0.28), (0.88, 0.28), (0.88, 0.0)], col, M.get(m), n=12, axis='Z', at=(x, y, z)))
        for h in (0.3, 0.6):
            out.append(kit.lathe("hoop", [(h, 0.292), (h + 0.03, 0.292)], col, M.get(m), n=12, axis='Z', at=(x, y, z), caps=False))
    return out


def skip(col):
    steel, rust = M.get("in_yellow"), M.get("gw_rust")
    side = [(-1.9, 0.15), (1.9, 0.15), (2.4, 1.5), (-2.4, 1.5)]
    out = [kit.prism("side", side, -0.95, -0.85, col, steel), kit.prism("side", side, 0.85, 0.95, col, steel)]
    out.append(kit.box("floor", -1.9, 1.9, -0.9, 0.9, 0.12, 0.2, col, rust))
    for sd in (-1, 1):
        out.append(kit.prism("end", [(sd * 1.9, 0.15), (sd * 2.4, 1.5), (sd * 2.32, 1.5), (sd * 1.82, 0.15)], -0.9, 0.9, col, steel))
    for x in (-1.0, 0.0, 1.0):
        for y in (-1.0, 0.95):
            out.append(kit.box("rib", x - 0.06, x + 0.06, y, y + 0.05, 0.15, 1.45, col, rust))
    out.append(kit.box("scrap", -1.6, 1.4, -0.75, 0.75, 0.2, 0.9, col, M.get("gw_conc"), bev=0.2))
    out.append(kit.box("scrap", -0.6, 0.9, -0.6, 0.5, 0.9, 1.25, col, rust, bev=0.15))
    for x in (-2.0, 2.0):
        out.append(kit.box("skid", x - 0.1, x + 0.1, -0.7, 0.7, 0.0, 0.15, col, M.get("rn_bar")))
    return out


def pallets(col):
    out = []
    for k in range(6):
        z, dx = k * 0.15, 0.05 * (k % 3) - 0.05
        out.append(kit.box("deck", -0.6 + dx, 0.6 + dx, -0.5, 0.5, z + 0.1, z + 0.14, col, M.get("rn_stall")))
        for y in (-0.42, 0.0, 0.42):
            out.append(kit.box("block", -0.6 + dx, 0.6 + dx, y - 0.05, y + 0.05, z, z + 0.1, col, M.get("rn_floor")))
    return out


MODELS = {"glue_works": glue_works, "glue_stack": glue_stack, "gate_hut": gate_hut, "weighbridge": weighbridge,
          "drums": drums, "skip": skip, "pallets": pallets}
