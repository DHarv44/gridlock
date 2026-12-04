"""A warehouse's walls past its doors (industrial.py's kit; laid out by render/industrialKit.ts):
the rainwater down the walls, the air in and out, and a canopy over the office door. Each stands with
its back on the wall at X = 0, facing +X (out), centered on Y = 0 along the wall, its Z as noted:
  spout_head    where the roof drains: a scupper through the parapet and the collector head under
                it, flaring down to the pipe. Z = 0 at the roof's edge (the client sets it there)
  spout_pipe    the downspout, a rectangular galvanized pipe 1 m tall (the client stretches it from
                the head down to the shoe)
  spout_shoe    the pipe's foot: an elbow kicking the water out onto a concrete splash block
  wall_fan      an exhaust fan high on a wall: its steel box, a weather hood over it, and the
                slats of its gravity shutter. Z = 0 at its middle
  wall_louver   an intake louver low on a wall: a framed panel of slanted blades over a dark
                plenum. Z = 0 at its foot
  office_canopy a flat steel canopy over the office's glazed door (the building shader paints the
                door, render/buildingStreetFloor.ts), on two tie rods, a downlight under it that
                lights at night (material role `lamp`). Z = 0 at the door's head
Everything is a few boxes: a city's warehouses carry hundreds of them."""
import kit
import materials as M

PIPE_X0, PIPE_X1, PIPE_W = 0.02, 0.11, 0.05


def spout_head(col):
    galv = M.get("st_galv")
    out = [kit.box("scupper", -0.02, 0.14, -0.13, 0.13, 0.0, 0.12, col, galv)]
    head = [(0.0, 0.06), (0.28, 0.06), (0.28, -0.2), (PIPE_X1 + 0.01, -0.42), (0.0, -0.42)]
    out.append(kit.prism("head", head, -0.16, 0.16, col, galv, bev=0.006))
    return out


def spout_pipe(col):
    return [kit.box("pipe", PIPE_X0, PIPE_X1, -PIPE_W, PIPE_W, 0.0, 1.0, col, M.get("st_galv"))]


def spout_shoe(col):
    galv = M.get("st_galv")
    shoe = [(PIPE_X0, 0.3), (PIPE_X1, 0.3), (PIPE_X1, 0.18), (0.42, 0.09), (0.42, 0.04), (0.3, 0.04), (PIPE_X0, 0.12)]
    out = [kit.prism("shoe", shoe, -PIPE_W, PIPE_W, col, galv)]
    out.append(kit.box("splash", 0.12, 0.8, -0.17, 0.17, 0.0, 0.045, col, M.get("st_concrete"), bev=0.01))
    return out


def wall_fan(col):
    galv, dark = M.get("st_galv"), M.get("st_liner")
    out = [kit.box("box", 0.0, 0.32, -0.5, 0.5, -0.5, 0.42, col, galv, bev=0.01)]
    # The weather hood: sloping out and down over the shutter, its cheeks either side.
    out.append(kit.prism("hood", [(0.0, 0.42), (0.0, 0.62), (0.5, 0.44), (0.5, 0.36)], -0.54, 0.54, col, galv))
    out.append(kit.box("recess", 0.32, 0.335, -0.44, 0.44, -0.44, 0.34, col, dark))
    for k in range(5):  # the gravity shutter's slats, hanging closed
        z = -0.4 + k * 0.155
        out.append(kit.prism("slat", [(0.33, z + 0.13), (0.37, z + 0.12), (0.39, z), (0.35, z)], -0.43, 0.43, col, galv))
    return out


def wall_louver(col):
    galv, dark = M.get("st_galv"), M.get("st_liner")
    w, h = 0.6, 0.9
    out = [kit.box("plenum", 0.0, 0.04, -w + 0.04, w - 0.04, 0.04, h - 0.04, col, dark)]
    for y0, y1 in ((-w, -w + 0.05), (w - 0.05, w)):
        out.append(kit.box("jamb", 0.0, 0.08, y0, y1, 0.0, h, col, galv))
    for z0, z1 in ((0.0, 0.05), (h - 0.05, h)):
        out.append(kit.box("rail", 0.0, 0.08, -w, w, z0, z1, col, galv))
    for k in range(7):  # blades slanting down and out, rain off the face
        z = 0.1 + k * 0.11
        out.append(kit.prism("blade", [(0.02, z + 0.07), (0.05, z + 0.08), (0.09, z + 0.01), (0.06, z)], -w + 0.05, w - 0.05, col, galv))
    return out


def office_canopy(col):
    grey, galv = M.get("in_grey"), M.get("st_galv")
    out = [kit.box("slab", 0.0, 1.15, -1.1, 1.1, 0.25, 0.4, col, grey, bev=0.01)]
    out.append(kit.box("fascia", 1.1, 1.18, -1.12, 1.12, 0.22, 0.42, col, grey))
    for s in (-1, 1):
        out.append(kit.tube("rod", [(0.0, s * 0.9, 1.35), (1.08, s * 0.9, 0.42)], 0.016, col, galv, n=5))
        out.append(kit.box("lug", 0.0, 0.04, s * 0.9 - 0.06, s * 0.9 + 0.06, 1.28, 1.42, col, galv))
    out.append(kit.box("light", 0.45, 0.75, -0.14, 0.14, 0.21, 0.25, col, M.get("st_lens")))
    return out


MODELS = {"spout_head": spout_head, "spout_pipe": spout_pipe, "spout_shoe": spout_shoe, "wall_fan": wall_fan,
          "wall_louver": wall_louver, "office_canopy": office_canopy}
