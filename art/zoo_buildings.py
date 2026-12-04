"""The zoo's buildings (park.py builds them in the `park` set; render/zooView.ts places them):
  zoo_gate      the entrance arch over the 10 m gateway: brick pillars, an arched name board
  ticket_booth  a kiosk by the gate, its window facing +X
  keeper_hut    the keepers' hut in the service yard: brick plinth, rendered walls, pitched roof
  shelter       an animal house at the back of a pen: three timber walls, open to +X, straw floor
  sign_board    an exhibit sign on two posts: a blank face 1.2 x 0.8 m (centre 0.04 m in front of
                the posts, 1.3 m up) that the client letters with the exhibit's name
Each stands on the origin, Z up, its front toward +X."""
import math

import bpy  # noqa: F401  (parts.text needs Blender's curves)

import kit
import materials as M
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))
BACK_X = (math.radians(90), 0, math.radians(-90))


def zoo_gate(col):
    brick, green, cream = M.get("zoo_brick"), M.get("zoo_green"), "zoo_cream"
    out = []
    for y in (-6.0, 6.0):
        out.append(kit.box("pillar", -0.55, 0.55, y - 0.55, y + 0.55, 0.0, 5.0, col, brick, bev=0.02))
        out.append(kit.box("cap", -0.65, 0.65, y - 0.65, y + 0.65, 5.0, 5.18, col, M.get("pk_coping"), bev=0.03))
        out.append(kit.lathe("finial", [(5.18, 0.22), (5.35, 0.3), (5.6, 0.2), (5.75, 0.0)], col, M.get("pk_coping"), n=10, axis='Z', at=(0, y, 0)))
    out.append(kit.box("beam", -0.12, 0.12, -5.45, 5.45, 4.2, 4.45, col, green))
    arc = [(y, 5.35 + 0.75 * math.cos(math.pi * y / 9.6)) for y in [4.6 - 9.2 * k / 12 for k in range(13)]]
    board = kit.prism("board", [(-4.6, 4.45), (4.6, 4.45)] + arc, -0.07, 0.07, col, green, bev=0.02)
    kit.place(board, (0, 0, 0), (0, 0, math.radians(90)))
    out.append(board)
    for rot, x in ((FACE_X, 0.08), (BACK_X, -0.08)):
        out.append(text("name", "BAYHAVEN ZOO", 0.9, (x, 0, 4.98), rot, col, cream, depth=0.02))
    # Scrolls of ironwork from the beam up to the pillars.
    for sd in (-1, 1):
        pts = [(0, sd * (5.45 - 0.5 * (1 - math.cos(math.pi * k / 8))), 4.45 + 0.6 * math.sin(math.pi * k / 16)) for k in range(9)]
        out.append(kit.tube("scroll", pts, 0.03, col, green, n=6))
    return out


def ticket_booth(col):
    cream, green = M.get("zoo_render"), M.get("zoo_green")
    out = [kit.box("walls", -1.1, 1.1, -1.3, 1.3, 0.0, 2.5, col, cream, bev=0.02)]
    out.append(kit.box("roof", -1.4, 1.55, -1.6, 1.6, 2.5, 2.72, col, green, bev=0.03))
    out.append(kit.box("window", 1.1, 1.13, -0.8, 0.8, 1.0, 2.05, col, M.get("glass")))
    out.append(kit.box("counter", 1.1, 1.42, -0.9, 0.9, 0.96, 1.02, col, M.get("zoo_timber")))
    out.append(kit.box("plinth", -1.14, 1.14, -1.34, 1.34, 0.0, 0.3, col, M.get("zoo_brick")))
    out.append(text("tickets", "TICKETS", 0.16, (1.56, 0, 2.61), FACE_X, col, "zoo_cream", depth=0.01))
    return out


def keeper_hut(col):
    out = [kit.box("plinth", -2.25, 2.25, -3.0, 3.0, 0.0, 0.9, col, M.get("zoo_brick"))]
    out.append(kit.box("walls", -2.2, 2.2, -2.95, 2.95, 0.9, 2.8, col, M.get("zoo_render")))
    out.append(kit.prism("roof", [(-2.6, 2.72), (2.6, 2.72), (0.0, 4.05)], -3.3, 3.3, col, M.get("zoo_roof"), bev=0.02))
    out.append(kit.box("door", 2.2, 2.26, 1.1, 2.1, 0.0, 2.1, col, M.get("zoo_timber")))
    for y in (-1.6, -0.2):
        out.append(kit.box("window", 2.2, 2.24, y - 0.5, y + 0.5, 1.2, 2.1, col, M.get("glass")))
        out.append(kit.box("sill", 2.2, 2.32, y - 0.58, y + 0.58, 1.12, 1.2, col, M.get("pk_coping")))
    out.append(text("staff", "STAFF ONLY", 0.14, (2.28, 1.6, 2.3), FACE_X, col, "zoo_green", depth=0.01))
    return out


def shelter(col):
    timber, roof = M.get("zoo_timber"), M.get("zoo_roof")
    out = [kit.box("back", -2.1, -1.9, -3.0, 3.0, 0.0, 2.7, col, timber)]
    for y in (-3.0, 2.8):
        out.append(kit.prism("side", [(-2.1, 0.0), (2.0, 0.0), (2.0, 3.2), (-2.1, 2.7)], y, y + 0.2, col, timber))
    out.append(kit.prism("roof", [(-2.4, 2.62), (2.35, 3.22), (2.35, 3.38), (-2.4, 2.78)], -3.25, 3.25, col, roof))
    out.append(kit.box("straw", -1.9, 1.9, -2.8, 2.8, 0.0, 0.05, col, M.get("zoo_hay")))
    for y in (-2.0, 0.0, 2.0):
        out.append(kit.box("batten", -1.9, -1.86, y - 0.04, y + 0.04, 0.0, 2.75, col, M.get("wood_dark")))
    return out


def sign_board(col):
    green = M.get("zoo_green")
    out = []
    for y in (-0.55, 0.55):
        out.append(kit.box("post", -0.05, 0.05, y - 0.05, y + 0.05, 0.0, 1.75, col, green))
    out.append(kit.box("frame", -0.03, 0.03, -0.66, 0.66, 0.84, 1.76, col, green, bev=0.01))
    out.append(kit.box("face", 0.03, 0.04, -0.6, 0.6, 0.9, 1.7, col, M.get("zoo_sign")))
    out.append(kit.box("hood", -0.08, 0.12, -0.7, 0.7, 1.76, 1.82, col, green, bev=0.01))
    return out


MODELS = {"zoo_gate": zoo_gate, "ticket_booth": ticket_booth, "keeper_hut": keeper_hut, "shelter": shelter, "sign_board": sign_board}
