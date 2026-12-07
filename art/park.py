"""Park furniture (render/parkView.ts stands these where world/parkLayout.ts puts them) and, from
zoo_pieces.py, the zoo's railings, pen barriers, gate, buildings and pen dressing (and its stands,
zoo_stands.py), and from
ranch_pieces.py / ranch_buildings.py a horse ranch's fences, buildings and paddock pieces, and from
glue_works.py the rendering works and its yard, from square_pieces.py a town square's memorial,
statue, bandstand and clock, from civic_pieces.py a civic building's portico, and from camp.py the
homeless camps' tents, shelters and clutter: one set, `park`.

Each stands on the origin, Z up, its front toward +X. A bench's origin is the middle of its seat
(world/seats.ts sits two people either side of it, facing +X): seat 0.45 m up and 0.45 m deep,
the back raked behind it. The fountain basin is built 4 m in radius and scaled to the plan's; the
centerpiece stands in it at its own size. A lamp's lantern glass is material `st_lens` (role `lamp`)."""
import math

import camp
import igloo
import civic_pieces
import gifts
import glue_works
import kit
import market_pieces
import materials as M
import ranch_buildings
import ranch_pieces
import rink_pieces
import sleigh_wreck
import square_pieces
import zoo_pieces
import zoo_buildings
import zoo_stands


def ball(name, c, r, col, mat, n=8, squash=1.0):
    prof = [(-r * squash * math.cos(math.pi * k / 5), r * math.sin(math.pi * k / 5)) for k in range(6)]
    return kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c)


def water_disc(name, z, r, col, n):
    """A water surface at height z, radius r: a thin closed slab, so it faces up whichever way it's seen."""
    return kit.lathe(name, [(z - 0.06, 0.0), (z - 0.06, r), (z, r), (z, 0.0)], col, M.get("pk_water"), n=n, axis='Z')


water = water_disc


def bench(col, distant=False):
    """A park bench: cast-iron ends (legs, arm, back standard), five timber seat slats and three back
    slats raked back 18 degrees, 1.8 m long."""
    iron, wood = M.get("pk_iron"), M.get("pk_wood")
    sides = 3 if distant else 6
    out = []
    for y in (-0.84, 0.84):
        out.append(kit.tube("leg_f", [(0.2, y, 0.0), (0.21, y, 0.43)], 0.022, col, iron, n=sides))
        out.append(kit.tube("leg_r", [(-0.27, y, 0.0), (-0.21, y, 0.43), (-0.3, y, 0.66), (-0.37, y, 0.88)], 0.024, col, iron, n=sides))
        out.append(kit.tube("rail", [(-0.23, y, 0.415), (0.24, y, 0.415)], 0.02, col, iron, n=sides))
        out.append(kit.tube("arm", [(-0.29, y, 0.65), (0.17, y, 0.66), (0.25, y, 0.62), (0.23, y, 0.43)], 0.02, col, iron, n=sides))
        if not distant:
            for x in (0.2, -0.27):
                out.append(kit.box("foot", x - 0.05, x + 0.05, y - 0.035, y + 0.035, 0.0, 0.025, col, iron))
    for k in range(5):
        x = -0.19 + k * 0.095
        out.append(kit.box("slat", x - 0.037, x + 0.037, -0.9, 0.9, 0.425, 0.455, col, wood, bev=0 if distant else 0.006))
    tilt = math.radians(18)
    for k in range(3):
        z = 0.56 + k * 0.11
        x = -0.24 - (z - 0.5) * math.tan(tilt)
        s = kit.box("back", -0.014, 0.014, -0.9, 0.9, -0.042, 0.042, col, wood, bev=0 if distant else 0.005)
        kit.place(s, (x, 0, z), (0, -tilt, 0))
        out.append(s)
    return out


def bench_silhouette(col):
    """The same seat, raked back and two iron ends once the slat gaps are subpixel."""
    iron, wood = M.get("pk_iron"), M.get("pk_wood")
    out = [kit.box("seat", -0.227, 0.227, -0.9, 0.9, 0.425, 0.455, col, wood)]
    tilt = math.radians(18)
    back = kit.box("back", -0.014, 0.014, -0.9, 0.9, -0.15, 0.15, col, wood)
    kit.place(back, (-0.24 - 0.17 * math.tan(tilt), 0, 0.67), (0, -tilt, 0))
    out.append(back)
    for y in (-0.84, 0.84):
        out.append(kit.tube("leg_f", [(0.2, y, 0), (0.21, y, 0.43)], 0.022, col, iron, n=3))
        out.append(kit.tube("leg_r", [(-0.27, y, 0), (-0.21, y, 0.43), (-0.37, y, 0.88)], 0.022, col, iron, n=3))
    return out


def park_lamp(col):
    """A post-top park lamp: a fluted cast base, a slim post, a four-paned lantern under a cap."""
    iron = M.get("pk_iron")
    out = [kit.lathe("base", [(0, 0.17), (0.08, 0.17), (0.12, 0.13), (0.55, 0.1), (0.62, 0.075), (0.62, 0.0)], col, iron, n=10, axis='Z')]
    out.append(kit.lathe("post", [(0.6, 0.06), (3.3, 0.045), (3.36, 0.07), (3.42, 0.0)], col, iron, n=10, axis='Z'))
    out.append(kit.lathe("glass", [(3.42, 0.13), (3.82, 0.19), (3.82, 0.0)], col, M.get("st_lens"), n=4, axis='Z'))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        out.append(kit.tube("mullion", [(0.13 * math.cos(a), 0.13 * math.sin(a), 3.42), (0.19 * math.cos(a), 0.19 * math.sin(a), 3.82)], 0.012, col, iron, n=4))
    out.append(kit.lathe("cap", [(3.81, 0.24), (3.86, 0.24), (4.02, 0.05), (4.1, 0.03), (4.16, 0.0)], col, iron, n=4, axis='Z'))
    out.append(kit.lathe("finial", [(4.12, 0.03), (4.2, 0.0)], col, iron, n=6, axis='Z'))
    return out


def park_bin(col):
    """A timber-slatted trash can on an iron frame, a domed iron lid with its throat open."""
    iron, wood = M.get("pk_iron"), M.get("pk_wood")
    out = [kit.lathe("liner", [(0.02, 0.0), (0.02, 0.23), (0.85, 0.23), (0.85, 0.0)], col, M.get("st_liner"), n=12, axis='Z')]
    n = 14
    for k in range(n):
        a = 2 * math.pi * k / n
        s = kit.box("slat", -0.015, 0.015, -0.045, 0.045, 0.06, 0.84, col, wood)
        kit.place(s, (0.25 * math.cos(a), 0.25 * math.sin(a), 0), (0, 0, a))
        out.append(s)
    for z in (0.1, 0.78):
        ring = [(0.268 * math.cos(2 * math.pi * k / 16), 0.268 * math.sin(2 * math.pi * k / 16), z) for k in range(17)]
        out.append(kit.tube("band", ring, 0.015, col, iron, n=4, caps=False))
    out.append(kit.lathe("lid", [(0.84, 0.29), (0.9, 0.29), (1.0, 0.2), (1.04, 0.0)], col, iron, n=14, axis='Z'))
    return out


def fountain_basin(col):
    """The basin: a dressed-stone wall 0.5 m high, a broad coping to sit on, the water inside."""
    stone, cope = M.get("pk_stone"), M.get("pk_coping")
    out = [kit.lathe("wall", [(0.0, 4.0), (0.48, 4.0), (0.48, 3.72), (0.2, 3.72), (0.2, 0.0)], col, stone, n=40, axis='Z')]
    out.append(kit.lathe("coping", [(0.46, 4.08), (0.58, 4.08), (0.6, 4.02), (0.6, 3.66), (0.46, 3.66)], col, cope, n=40, axis='Z'))
    out.append(water("water", 0.4, 3.7, col, 40))
    return out


def fountain_tier(col):
    """The centerpiece: a fluted column, a wide lower bowl with water falling from its lip in a sheet,
    a smaller upper bowl, a finial with its jet."""
    stone, water = M.get("pk_coping"), M.get("pk_water")
    out = [kit.lathe("plinth", [(0.3, 0.75), (0.55, 0.75), (0.6, 0.55), (0.6, 0.0)], col, stone, n=16, axis='Z')]
    out.append(kit.lathe("column", [(0.58, 0.36), (0.75, 0.3), (1.15, 0.26), (1.22, 0.4), (1.3, 0.0)], col, stone, n=16, axis='Z'))
    out.append(kit.lathe("bowl", [(1.22, 0.3), (1.34, 1.1), (1.5, 1.5), (1.58, 1.5), (1.58, 1.4), (1.42, 1.4), (1.42, 0.0)], col, stone, n=28, axis='Z'))
    out.append(water_disc("bowl_water", 1.53, 1.42, col, 28))
    # Water spilling over the lip in streams, curving out a little as it falls into the basin.
    for k in range(18):
        a = 2 * math.pi * (k + 0.5) / 18
        c, s = math.cos(a), math.sin(a)
        out.append(kit.tube("stream", [(1.55 * c, 1.55 * s, 1.52), (1.62 * c, 1.62 * s, 1.2), (1.7 * c, 1.7 * s, 0.42)], 0.016, col, M.get("pk_spray"), n=4))
    out.append(kit.lathe("stem", [(1.55, 0.2), (2.1, 0.15), (2.2, 0.28), (2.25, 0.0)], col, stone, n=12, axis='Z'))
    out.append(kit.lathe("cup", [(2.2, 0.15), (2.3, 0.62), (2.38, 0.7), (2.43, 0.7), (2.43, 0.6), (2.3, 0.0)], col, stone, n=20, axis='Z'))
    out.append(water_disc("cup_water", 2.39, 0.62, col, 20))
    out.append(kit.lathe("finial", [(2.38, 0.1), (2.7, 0.07), (2.78, 0.12), (2.9, 0.0)], col, stone, n=10, axis='Z'))
    out.append(kit.lathe("jet", [(2.88, 0.05), (3.5, 0.03), (3.6, 0.0)], col, M.get("pk_spray"), n=8, axis='Z'))
    return out


def planter(col):
    """A round stone planter 1.1 m across the radius: a shrub in the middle, flowers round it."""
    out = [kit.lathe("tub", [(0.0, 1.1), (0.45, 1.1), (0.52, 1.16), (0.58, 1.16), (0.58, 1.0), (0.42, 1.0), (0.42, 0.0)], col, M.get("pk_stone"), n=24, axis='Z')]
    out.append(kit.lathe("soil", [(0.46, 1.02), (0.5, 0.0)], col, M.get("pk_soil"), n=24, axis='Z'))
    out.append(ball("shrub", (0, 0, 0.75), 0.48, col, M.get("pk_shrub"), n=9, squash=0.9))
    mats = ["pk_flower_r", "pk_flower_y", "pk_flower_w", "pk_flower_p"]
    for k in range(14):
        a = 2 * math.pi * k / 14
        out.append(ball("flower", (0.78 * math.cos(a), 0.78 * math.sin(a), 0.55), 0.16, col, M.get(mats[k % 4]), n=6, squash=0.7))
    return out


MODELS = {"bench": bench, "park_lamp": park_lamp, "park_bin": park_bin, "fountain_basin": fountain_basin,
          "fountain_tier": fountain_tier, "planter": planter, **zoo_pieces.MODELS, **zoo_buildings.MODELS, **zoo_stands.MODELS,
          **ranch_pieces.MODELS, **ranch_buildings.MODELS, **glue_works.MODELS, **square_pieces.MODELS, **civic_pieces.MODELS,
          **market_pieces.MODELS, **camp.MODELS, **igloo.MODELS, **rink_pieces.MODELS, **gifts.MODELS}


def build(mid, col):
    return MODELS[mid](col)


# Nicky Claus's crash site (sleigh_wreck.py).
MODELS.update(sleigh_wreck.MODELS)
# The same slats and ironwork at a distance, without the bevels or foot plates.
MODELS["bench_far"] = lambda col: bench(col, distant=True)
MODELS["bench_silhouette"] = bench_silhouette
