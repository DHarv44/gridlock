"""The livestock auction's yard (docs/ARTIST-3.md item 8): the pens behind the sale barn, under open
sheds, and the chutes the trucks load at. Each on the origin, Z up, front +X:
  auction_pen       a 4 m galvanized pipe panel, 1.65 m high, five rails, its post at -Y (the ranch
                    panels' frame: a run has a post every panel). Hundreds of them: under 200
                    triangles, one material
  auction_pen_gate  a 3 m pipe gate, shut along Y, its hinge post at -Y, a chain latch at +Y
  auction_shed      one 6 m bay (Y) of the open pen shed, 24 m across (X): steel posts at both ends
                    at X -12, 0 and 12, the beams, a low green tin gable roof (ridge along Y);
                    tile it along Y every 6 m to roof the pens
  stock_trough      a galvanized water trough with rounded ends, 2.4 m, full
  loading_chute     the loading chute: a sheet-sided ramp 0.8 m wide inside rising from the alley
                    (-X) to a truck's deck height (1.05 m) at +X, cleats across its floor, a catwalk
                    along the +Y side for the hand working the cattle up
  auction_sign      the roadside sign on two posts: BAYHAVEN / LIVESTOCK AUCTION / SALE SATURDAYS"""
import math

import kit
import materials as M
import rural_materials as R
import trailer_parts as P
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))


def auction_pen(col):
    galv = M.get("st_galv")
    y0, y1 = -2.0, 2.0
    out = [kit.tube("post", [(0, y0, 0.0), (0, y0, 1.72)], 0.05, col, galv, n=6)]
    for z in (0.3, 0.62, 0.94, 1.26, 1.6):
        out.append(kit.tube("rail", [(0, y0, z), (0, y1, z)], 0.025, col, galv, n=4, caps=False))
    out.append(kit.tube("stay", [(0, 0.0, 0.3), (0, 0.0, 1.6)], 0.02, col, galv, n=4, caps=False))
    return out


def auction_pen_gate(col):
    galv, dark = M.get("st_galv"), R.get("ru_pr_dark")
    y0, y1 = -1.5, 1.5
    out = [kit.tube("hinge_post", [(0, y0, 0.0), (0, y0, 1.8)], 0.06, col, galv, n=6)]
    yh = y0 + 0.08
    frame = [(0, yh, 0.12), (0, yh, 1.62), (0, y1, 1.62), (0, y1, 0.12), (0, yh, 0.12)]
    out.append(kit.tube("frame", frame, 0.03, col, galv, n=4, caps=False))
    for z in (0.5, 0.87, 1.25):
        out.append(kit.tube("bar", [(0, yh, z), (0, y1, z)], 0.022, col, galv, n=4, caps=False))
    out.append(kit.tube("brace", [(0, yh, 0.12), (0, y1 - 0.1, 1.6)], 0.02, col, galv, n=4, caps=False))
    for z in (0.4, 1.4):
        out.append(kit.box("hinge", -0.05, 0.05, y0, yh, z - 0.05, z + 0.05, col, dark))
    out.append(kit.tube("chain", [(0, y1, 1.3), (0, y1 + 0.12, 1.25), (0, y1 + 0.12, 1.12)], 0.012, col, dark, n=3, caps=False))
    return out


def auction_shed(col):
    steel, roof = R.get("ru_pr_steel"), R.get("ru_la_roof")
    out = []
    eave, ridge, ov = 4.2, 5.0, 0.4
    for y in (-3.0, 3.0):
        for x in (-12.0, 0.0, 12.0):
            h = eave if abs(x) > 1 else ridge
            out.append(kit.box("post", x - 0.1, x + 0.1, y - 0.1, y + 0.1, 0.0, h, col, steel))
        for s in (-1, 1):
            out.append(kit.tube("beam", [(s * 12.0, y, eave - 0.1), (0.0, y, ridge - 0.1)], 0.08, col, steel, n=4, caps=False))
    for x in (-12.0, 12.0):
        out.append(kit.box("girt", x - 0.08, x + 0.08, -3.0, 3.0, eave - 0.25, eave, col, steel))
    for s in (-1, 1):
        ze = eave - ov * (ridge - eave) / 12.0
        out.append(kit.prism("roof", [(0.0, ridge), (s * (12.0 + ov), ze), (s * (12.0 + ov), ze + 0.08), (0.0, ridge + 0.08)], -3.0, 3.0, col, roof))
    return out


def stock_trough(col):
    galv = M.get("st_galv")
    out = []
    # Solid up to the water line, a thin wall above it so the water shows from above.
    out.append(kit.box("tank", -0.35, 0.35, -0.85, 0.85, 0.0, 0.5, col, galv))
    for s in (-1, 1):
        out.append(kit.lathe("end", [(0.0, 0.35), (0.5, 0.35)], col, galv, n=8, axis="Z", at=(0.0, s * 0.85, 0.0), smooth=False))
        out.append(kit.lathe("end_wall", [(0.5, 0.35), (0.6, 0.35)], col, galv, n=8, axis="Z", at=(0.0, s * 0.85, 0.0), caps=False, smooth=False))
        out.append(kit.box("wall", min(s * 0.33, s * 0.35), max(s * 0.33, s * 0.35), -0.85, 0.85, 0.5, 0.6, col, galv))
    out.append(kit.box("water", -0.33, 0.33, -0.85, 0.85, 0.5, 0.56, col, R.get("ru_la_water")))
    for s in (-1, 1):
        out.append(kit.lathe("water_end", [(0.5, 0.33), (0.56, 0.33)], col, R.get("ru_la_water"), n=8, axis="Z", at=(0.0, s * 0.85, 0.0), smooth=False))
    out.append(kit.tube("rim", [(0.36, -0.85, 0.6), (0.36, 0.85, 0.6)], 0.025, col, galv, n=4, caps=False))
    out.append(kit.tube("rim", [(-0.36, -0.85, 0.6), (-0.36, 0.85, 0.6)], 0.025, col, galv, n=4, caps=False))
    return out


def loading_chute(col):
    sheet, galv, board = R.get("ru_la_sheet"), M.get("st_galv"), R.get("ru_la_board")
    out = []
    x0, xr, x1, deck = -3.0, 1.6, 2.6, 1.05
    def floor(x):
        return 0.0 if x <= x0 else deck if x >= xr else deck * (x - x0) / (xr - x0)
    # The ramp's floor and the level end, solid underneath; cleats across the slope.
    out.append(kit.prism("ramp", [(x0, 0.0), (xr, deck), (x1, deck), (x1, 0.0)], -0.4, 0.4, col, board))
    for k in range(1, 11):
        x = x0 + k * (xr - x0) / 11
        out.append(kit.box("cleat", x - 0.03, x + 0.03, -0.38, 0.38, floor(x), floor(x) + 0.05, col, galv))
    # The sides: sheet steel 1.6 m over the floor, following the slope, on pipe posts.
    for s in (-1, 1):
        y = s * 0.43
        a, b = sorted((y, y + s * 0.03))
        out.append(kit.prism("side", [(x0, 0.0), (xr, deck), (x1, deck), (x1, deck + 1.6), (xr, deck + 1.6), (x0, 1.6)], a, b, col, sheet))
        for x in (x0, -0.7, xr, x1):
            out.append(kit.tube("post", [(x, y + s * 0.05, 0.0), (x, y + s * 0.05, floor(x) + 1.75)], 0.045, col, galv, n=5))
        out.append(kit.tube("top_rail", [(x0, y + s * 0.05, 1.75), (xr, y + s * 0.05, deck + 1.75), (x1, y + s * 0.05, deck + 1.75)], 0.03, col, galv, n=4, caps=False))
    # The catwalk along the +Y side, its railing.
    out.append(kit.box("catwalk", -1.0, x1, 0.5, 1.1, 0.95, 1.0, col, galv))
    for x in (-0.9, x1 - 0.1):
        out.append(kit.box("catwalk_leg", x - 0.04, x + 0.04, 1.0, 1.08, 0.0, 0.95, col, galv))
    out.append(kit.tube("catwalk_rail", [(-1.0, 1.1, 2.0), (x1, 1.1, 2.0)], 0.025, col, galv, n=4, caps=False))
    for x in (-1.0, 0.8, x1):
        out.append(kit.tube("catwalk_post", [(x, 1.1, 1.0), (x, 1.1, 2.0)], 0.025, col, galv, n=4, caps=False))
    return out


def auction_sign(col):
    wood, trim, white = R.get("ru_la_board"), R.get("ru_la_trim"), "ru_la_siding"
    out = []
    for y in (-1.9, 1.9):
        out.append(kit.box("post", -0.08, 0.08, y - 0.08, y + 0.08, 0.0, 3.4, col, wood))
    out.append(kit.box("board", -0.05, 0.05, -2.2, 2.2, 1.4, 3.3, col, trim))
    for line, size, z in (("BAYHAVEN", 0.3, 2.9), ("LIVESTOCK AUCTION", 0.34, 2.38), ("SALE SATURDAYS 10 AM", 0.22, 1.85)):
        out.append(text("sign", line, size, (0.06, 0.0, z), FACE_X, col, white, depth=0.01))
    return out


MODELS = {"auction_pen": auction_pen, "auction_pen_gate": auction_pen_gate, "auction_shed": auction_shed,
          "stock_trough": stock_trough, "loading_chute": loading_chute, "auction_sign": auction_sign}
