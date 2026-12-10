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
import park_furniture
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


MODELS = {**park_furniture.MODELS, "fountain_basin": fountain_basin, "fountain_tier": fountain_tier,
          **zoo_pieces.MODELS, **zoo_buildings.MODELS, **zoo_stands.MODELS,
          **ranch_pieces.MODELS, **ranch_buildings.MODELS, **glue_works.MODELS, **square_pieces.MODELS, **civic_pieces.MODELS,
          **market_pieces.MODELS, **camp.MODELS, **igloo.MODELS, **rink_pieces.MODELS, **gifts.MODELS}


def build(mid, col):
    return MODELS[mid](col)


# Nicky Claus's crash site (sleigh_wreck.py).
MODELS.update(sleigh_wreck.MODELS)
