"""The fishing harbor's working boats (packs: bayhaven/workboats.ts), on the hull workhull.py lofts,
fitted to the game's box (length along X, the bow forward; width; Z up from the keel). The hull's
topsides are `paint` (each boat its own color in the game), red antifouling below the waterline
the game floats them to (render/boats.ts: 22 % of the height):
  trawler   a stern trawler: high bow, the wheelhouse forward with its mast and radar, the fish hold's
            hatch amidships, the net drum aft and the gantry over the stern with the trawl doors
            hung on it
  lobster   a lobster boat: a long cabin forward with its hard top run aft on posts, the pot hauler
            on its davit at the side, an open working deck stacked with pots and marker buoys"""
import math

import boat_helm as helm
import kit
import materials as M
import workhull


def wheelhouse(col, x0, x1, hw, z0, h, roof_over=0.08):
    """A white wheelhouse on the deck, its windows all round, the roof over it."""
    white, glass = M.get("white"), M.get("glass")
    out = [kit.box("house", x0, x1, -hw, hw, z0, z0 + h, col, white, bev=0.03)]
    wz0, wz1 = z0 + h * 0.58, z0 + h * 0.86
    out.append(kit.box("win_front", x1 - 0.04, x1 + 0.03, -hw + 0.18, hw - 0.18, wz0, wz1, col, glass))
    for s in (-1, 1):
        y0, y1 = sorted((s * (hw - 0.03), s * (hw + 0.03)))
        out.append(kit.box("win_side", x0 + 0.3, x1 - 0.3, y0, y1, wz0, wz1, col, glass))
    out.append(kit.box("roof", x0 - roof_over, x1 + roof_over * 2, -hw - roof_over, hw + roof_over, z0 + h, z0 + h + 0.1, col, white))
    return out


def mast(col, x, z, h, radar=True):
    out = [kit.lathe("mast", [(0.0, 0.07), (h, 0.05), (h, 0.0)], col, M.get("white"), n=8, axis='Z', at=(x, 0, z))]
    out.append(kit.box("lamp", x - 0.08, x + 0.08, -0.08, 0.08, z + h, z + h + 0.16, col, M.get("head")))
    if radar:
        out.append(kit.box("radar", x - 0.08, x + 0.08, -0.7, 0.7, z + h * 0.6, z + h * 0.6 + 0.1, col, M.get("trim")))
    return out


def trawler(dims, col):
    L, W = dims["length"], dims["width"]
    h = workhull.H(L - 1.0, W / 2 - 0.1, 2.6, sheer=0.8, forefoot=1.0, rake=1.0, x0=-0.5)
    out = workhull.painted(h, col, M.get("paint"), M.get("fs_antifoul"), M.get("trim"), 1.15)
    out.append(workhull.deck(h, col, M.get("fs_deck"), t1=0.55))
    out += workhull.strakes(h, col, M.get("white"))
    deck = h.D
    out += wheelhouse(col, 0.6, 3.6, 1.45, deck, 2.0)
    out.append(helm.eye(col, 2.85, 0.60, deck + 1.44))
    out += mast(col, 2.0, deck + 2.1, 2.6)
    # The fish hold's hatch amidships.
    out.append(kit.box("hatch", -2.2, -0.6, -0.8, 0.8, deck, deck + 0.35, col, M.get("fs_steel")))
    # The net drum athwartships aft, the net wound on it between its flanges.
    x = -3.9
    out.append(kit.lathe("drum", [(-1.25, 0.0), (-1.25, 0.75), (-1.15, 0.75), (-1.15, 0.3), (1.15, 0.3), (1.15, 0.75), (1.25, 0.75), (1.25, 0.0)],
                         col, M.get("fs_steel"), n=16, axis='Y', at=(x, 0, deck + 0.95)))
    out.append(kit.lathe("net", [(-1.14, 0.0), (-1.14, 0.62), (1.14, 0.66), (1.14, 0.0)], col, M.get("fs_net_pile"), n=16, axis='Y', at=(x, 0, deck + 0.95)))
    for s in (-1, 1):
        y0, y1 = sorted((s * 1.25, s * 1.45))
        out.append(kit.prism("stand", [(x - 0.6, deck), (x + 0.6, deck), (x + 0.15, deck + 1.1), (x - 0.15, deck + 1.1)], y0, y1, col, M.get("yellow")))
    # The gantry over the stern, the trawl doors hung on it either side.
    gx, gh = -L / 2 + 0.6, 3.1
    for s in (-1, 1):
        y = s * (W / 2 - 0.45)
        out.append(kit.tube("leg", [(gx - 0.5, y, deck), (gx, y, deck + gh)], 0.13, col, M.get("yellow"), n=8))
        out.append(kit.tube("stay", [(gx + 1.3, y * 0.8, deck), (gx, y, deck + gh - 0.2)], 0.08, col, M.get("yellow"), n=6))
        y0, y1 = sorted((s * (W / 2 + 0.02), s * (W / 2 + 0.14)))
        out.append(kit.prism("door", [(gx - 0.9, deck - 0.3), (gx + 0.7, deck - 0.3), (gx + 0.9, deck + 0.6), (gx - 0.7, deck + 0.6)], y0, y1, col, M.get("fs_trawl_door")))
    out.append(kit.box("beam", gx - 0.15, gx + 0.15, -(W / 2 - 0.45), W / 2 - 0.45, deck + gh - 0.15, deck + gh + 0.15, col, M.get("yellow")))
    out.append(kit.lathe("block", [(-0.12, 0.0), (-0.12, 0.28), (0.12, 0.28), (0.12, 0.0)], col, M.get("trim"), n=10, axis='Y', at=(gx + 0.1, 0, deck + gh - 0.45)))
    return out


def lobster(dims, col):
    L, W = dims["length"], dims["width"]
    h = workhull.H(L - 0.6, W / 2 - 0.08, 1.75, sheer=0.55, forefoot=0.7, rake=0.6, x0=-0.3)
    out = workhull.painted(h, col, M.get("paint"), M.get("fs_antifoul"), M.get("trim"), 0.75)
    out.append(workhull.deck(h, col, M.get("fs_deck"), t1=0.45))
    out += workhull.strakes(h, col, M.get("white"))
    deck = h.D
    # The cabin forward, its front raked back, the hard top carried on aft over the helm on posts.
    white, glass = M.get("white"), M.get("glass")
    # Leave an open view from the aft helm through the wheelhouse windows.
    out.append(kit.box("coaming", 0.4, 3.2, -1.15, 1.15, deck, deck + 0.9, col, white))
    for side in (-1, 1):
        ya, yb = sorted((side * 1.08, side * 1.15))
        out.append(kit.prism("pillar", [(3.2, deck + 0.9), (3.11, deck + 0.9),
                                        (2.61, deck + 1.55), (2.7, deck + 1.55)], ya, yb, col, white))
        out.append(kit.box("aft_pillar", 0.4, 0.47, ya, yb, deck + 0.9, deck + 1.55, col, white))
    out.append(kit.prism("windscreen", [(3.22, deck + 0.95), (3.25, deck + 0.95), (2.76, deck + 1.5), (2.73, deck + 1.5)], -1.0, 1.0, col, glass))
    for s in (-1, 1):
        y0, y1 = sorted((s * 1.13, s * 1.18))
        out.append(kit.box("side_win", 1.0, 2.6, y0, y1, deck + 0.95, deck + 1.35, col, glass))
    out.append(kit.box("hardtop", -1.0, 2.85, -1.25, 1.25, deck + 1.55, deck + 1.65, col, white))
    for s in (-1, 1):
        out.append(kit.tube("post", [(-0.9, s * 1.15, deck), (-0.9, s * 1.15, deck + 1.56)], 0.04, col, M.get("stainless"), n=6))
    out.append(helm.eye(col, 0.10, -0.58, deck + 1.18))
    out += mast(col, 1.6, deck + 1.65, 1.3, radar=True)
    # The pot hauler on its davit at the side, by the helm.
    s = 1
    out.append(kit.tube("davit", [(0.2, s * 1.35, deck), (0.2, s * 1.35, deck + 1.2), (0.2, s * 1.75, deck + 1.35)], 0.05, col, M.get("stainless"), n=6))
    out.append(kit.lathe("hauler", [(-0.1, 0.0), (-0.1, 0.22), (0.1, 0.22), (0.1, 0.0)], col, M.get("trim"), n=10, axis='X', at=(0.2, s * 1.35, deck + 0.9)))
    # Pots stacked on the working deck aft, two high; a few marker buoys.
    pot = M.get("fs_pot")
    for i, x in enumerate((-3.6, -2.75, -1.9)):
        for j, y in enumerate((-0.68, 0.0, 0.68)):
            if (i + j) % 4 == 3:
                continue
            for k in range(2 if (i * 3 + j) % 3 else 1):
                z = deck + k * 0.47
                out.append(kit.box("pot", x - 0.4, x + 0.4, y - 0.3, y + 0.3, z, z + 0.45, col, pot))
    for k, (x, y) in enumerate(((-1.2, -0.95), (-1.1, -0.6), (-1.35, -0.3))):
        out.append(kit.lathe("buoy", [(0.0, 0.0), (0.02, 0.14), (0.3, 0.16), (0.36, 0.0)], col, M.get(("fs_float", "red", "white")[k]), n=8, axis='Z', at=(x, y, deck)))
    return out


def build(vid, st, dims, col):
    return {"trawler": trawler, "lobster": lobster}[st["type"]](dims, col)
