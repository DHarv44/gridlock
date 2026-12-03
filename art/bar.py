"""Bar games furniture: a coin-op pool table, a dartboard in its cabinet and a shuffleboard table
(world/tables.ts pool, darts and shuffleboard spots; the client places them, render/gameTables.ts).

The pool table is a seven-foot bar table built at its real size, long side along X: a 1.98 x 0.99 m
bed of blue baize, cushions broken at the six pockets, wooden rails with sights, a solid cabinet
on four square legs, the coin mechanism and the ball window at the foot (+X) end. The dartboard
hangs facing -Y (where you throw from, like a slot machine's front), its bull 1.73 m up, 20 at the
top: the ring radii match games/darts.ts."""
import math

import kit
import materials as M

BED = 0.79              # the playing surface, metres up
PL, PW = 1.98, 0.99     # the bed
CUSH = 0.05             # cushion depth
RAIL = 0.12             # wooden rail width
CORNER, SIDE = 0.06, 0.05   # pocket mouth half widths, measured along each rail

# The darts board: radii in metres (games/darts.ts in millimetres).
BULL, OUTER_BULL, TREBLE, DOUBLE, BOARD = 0.00635, 0.0159, (0.099, 0.107), (0.162, 0.170), 0.2255
ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
BULL_UP = 1.73


def pool_table(col):
    out = []
    ox, oy = PL / 2 + CUSH + RAIL, PW / 2 + CUSH + RAIL
    top = BED + 0.045
    # Slate bed under the baize, the rails round it.
    out.append(kit.box("bed", -PL / 2 - CUSH, PL / 2 + CUSH, -PW / 2 - CUSH, PW / 2 + CUSH, BED - 0.05, BED, col, M.get("baize")))
    for y0, y1 in ((-oy, -PW / 2 - CUSH), (PW / 2 + CUSH, oy)):
        out.append(kit.box("rail", -ox, ox, y0, y1, BED - 0.1, top, col, M.get("wood_dark"), bev=0.012))
    for x0, x1 in ((-ox, -PL / 2 - CUSH), (PL / 2 + CUSH, ox)):
        out.append(kit.box("rail", x0, x1, -PW / 2 - CUSH, PW / 2 + CUSH, BED - 0.1, top, col, M.get("wood_dark"), bev=0.012))
    # Cushions: a nose of baize along each side, angled into the pocket mouths.
    h0, h1 = BED - 0.005, BED + 0.036
    for s in (-1, 1):
        y_in, y_out = s * PW / 2, s * (PW / 2 + CUSH)
        for xa, xb in ((-PL / 2 + CORNER, -SIDE), (SIDE, PL / 2 - CORNER)):
            poly = [(xa + 0.03, y_in), (xb - 0.02, y_in), (xb, y_out), (xa - 0.01, y_out)]
            out.append(kit.plan_prism("cushion", poly if s < 0 else poly[::-1], h0, h1, col, M.get("baize")))
        x_in, x_out = s * PL / 2, s * (PL / 2 + CUSH)
        poly = [(x_in, -PW / 2 + CORNER + 0.03), (x_in, PW / 2 - CORNER - 0.03), (x_out, PW / 2 - CORNER + 0.01), (x_out, -PW / 2 + CORNER - 0.01)]
        out.append(kit.plan_prism("cushion", poly if s > 0 else poly[::-1], h0, h1, col, M.get("baize")))
    # Pockets: a leather cup cut into the rail at each corner and either side.
    for x, y, r in [(sx * (PL / 2 + 0.02), sy * (PW / 2 + 0.02), 0.068) for sx in (-1, 1) for sy in (-1, 1)] + [(0, sy * (PW / 2 + 0.035), 0.062) for sy in (-1, 1)]:
        out.append(kit.lathe("pocket", [(-0.12, r * 0.8), (-0.02, r), (0.002, r)], col, M.get("leather_black"), n=16, axis='Z', at=(x, y, top)))
        out.append(kit.lathe("pocket_lip", [(0, r + 0.012), (0.006, r + 0.012)], col, M.get("chrome"), n=16, axis='Z', at=(x, y, top - 0.004), caps=False))
    # Sights on the rails: three between each pair of pockets.
    for k in (1, 2, 3):
        for x in (-PL / 2 + PL / 2 * k / 4, PL / 2 * k / 4):
            for y in (-oy + RAIL * 0.45, oy - RAIL * 0.45):
                out.append(kit.box("sight", x - 0.007, x + 0.007, y - 0.01, y + 0.01, top, top + 0.002, col, M.get("white")))
        for x in (-ox + RAIL * 0.45, ox - RAIL * 0.45):
            y = -PW / 2 + PW * k / 4
            out.append(kit.box("sight", x - 0.01, x + 0.01, y - 0.007, y + 0.007, top, top + 0.002, col, M.get("white")))
    # The cabinet and its legs; the coin slide and the ball window at the foot.
    out.append(kit.box("cabinet", -ox + 0.1, ox - 0.1, -oy + 0.1, oy - 0.1, 0.14, BED - 0.1, col, M.get("wood"), bev=0.01))
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (ox - 0.13), sy * (oy - 0.13)
            out.append(kit.box("leg", x - 0.09, x + 0.09, y - 0.09, y + 0.09, 0, BED - 0.1, col, M.get("wood_dark"), bev=0.01))
    fx = ox - 0.1
    out.append(kit.box("coin_plate", fx - 0.005, fx + 0.012, -0.16, 0.16, 0.5, 0.62, col, M.get("chrome"), bev=0.004))
    out.append(kit.box("coin_slide", fx + 0.012, fx + 0.05, -0.12, 0.12, 0.54, 0.58, col, M.get("chrome"), bev=0.004))
    out.append(kit.box("ball_window", fx - 0.004, fx + 0.006, -0.3, 0.3, 0.26, 0.34, col, M.get("glass")))
    # Chalk on the rail.
    out.append(kit.box("chalk", ox - 0.08, ox - 0.058, -oy + 0.05, -oy + 0.072, top, top + 0.022, col, M.get("navy"), bev=0.002))
    return out


def wedge(name, r0, r1, a0, a1, z0, z1, col, mat, n=3):
    """A slice of a ring between radii r0 and r1, angles a0..a1 clockwise from +Y (up the board)."""
    arc = [(a0 + (a1 - a0) * k / n) for k in range(n + 1)]
    poly = [(r1 * math.sin(a), r1 * math.cos(a)) for a in arc] + [(r0 * math.sin(a), r0 * math.cos(a)) for a in arc[::-1]]
    return kit.plan_prism(name, poly[::-1], z0, z1, col, M.get(mat))


def dartboard(col):
    """Built lying face up (+Z), then stood on the wall facing -Y."""
    parts = [kit.lathe("surround", [(0, BOARD), (0.038, BOARD), (0.04, BOARD - 0.004)], col, M.get("lacquer"), n=40, axis='Z')]
    face = 0.04
    step = math.pi / 10
    for k in range(20):
        a0, a1 = (k - 0.5) * step, (k + 0.5) * step
        single = "lacquer" if k % 2 == 0 else "dart_cream"
        ring = "red" if k % 2 == 0 else "green"
        for r0, r1, mat in ((OUTER_BULL, TREBLE[0], single), (TREBLE[0], TREBLE[1], ring), (TREBLE[1], DOUBLE[0], single), (DOUBLE[0], DOUBLE[1], ring)):
            parts.append(wedge("segment", r0, r1, a0, a1, face, face + 0.003, col, mat))
        # A wire spider between the segments.
        parts.append(kit.box("wire", -0.0007, 0.0007, OUTER_BULL, DOUBLE[1], face + 0.003, face + 0.0045, col, M.get("stainless")))
        kit.place(parts[-1], (0, 0, 0), (0, 0, -a0))
        # The number, a white tab on the black ring.
        a = k * step
        tab = kit.box("number", -0.009 - 0.004 * (ORDER[k] >= 10), 0.009 + 0.004 * (ORDER[k] >= 10), -0.009, 0.009, face, face + 0.002, col, M.get("dart_cream"))
        kit.place(tab, (0.197 * math.sin(a), 0.197 * math.cos(a), 0), (0, 0, -a))
        parts.append(tab)
    parts.append(kit.lathe("outer_bull", [(face, BULL), (face, OUTER_BULL), (face + 0.003, OUTER_BULL), (face + 0.003, BULL)], col, M.get("green"), n=24, axis='Z'))
    parts.append(kit.lathe("bull", [(face, BULL), (face + 0.0035, BULL)], col, M.get("red"), n=16, axis='Z'))
    for r in (TREBLE[0], TREBLE[1], DOUBLE[0], DOUBLE[1], OUTER_BULL):
        parts.append(kit.lathe("wire_ring", [(face + 0.003, r - 0.0007), (face + 0.0045, r), (face + 0.003, r + 0.0007)], col, M.get("stainless"), n=40, axis='Z', caps=False))
    # The cabinet behind it, its doors open either side.
    parts.append(kit.box("cabinet", -0.29, 0.29, -0.3, 0.3, -0.03, 0.0, col, M.get("wood_dark")))
    for x0, x1, y0, y1 in ((-0.29, 0.29, -0.31, -0.29), (-0.29, 0.29, 0.29, 0.31), (-0.31, -0.29, -0.31, 0.31), (0.29, 0.31, -0.31, 0.31)):
        parts.append(kit.box("frame", x0, x1, y0, y1, -0.03, 0.07, col, M.get("wood_dark")))
    # Each door hinged on its side of the frame, swung open past square; a scoreboard inside each.
    for s in (-1, 1):
        x0, x1 = (0.0, 0.29) if s < 0 else (-0.29, 0.0)
        door = [kit.box("door", x0, x1, -0.3, 0.3, 0.0, 0.02, col, M.get("wood"), bev=0.004)]
        for k in range(3):
            door.append(kit.box("score", x0 + 0.03, x1 - 0.03, -0.26 + k * 0.18, -0.12 + k * 0.18, -0.003, 0.0, col, M.get("canvas_white")))
        for d in door:
            kit.place(d, (s * 0.31, 0, 0.07), (0, math.radians(-160 if s < 0 else 160), 0))
        parts += door
    # Stand it on the wall: rotate about X so the face looks down -Y, the bull 1.73 m up, the back at y = 0.
    rig = kit.join("dartboard", parts, col)
    kit.place(rig, (0, 0, BULL_UP), (math.pi / 2, 0, 0))
    return [rig]


def shuffleboard(col):
    """A twelve-foot table, long side along X, thrown from the -X end toward +X (games/shuffleboard.ts:
    a 3.5 x 0.5 m playfield, the foul, 2 and 3 lines 1.2, 0.45 and 0.15 m from each end): waxed maple,
    gutters down both sides, a pit at each end, padded bumpers, a dark cabinet on legs."""
    out = []
    hl, hw = 1.75, 0.25           # the playfield's half length and width
    top, low = 0.80, 0.72         # the playfield's surface, the gutters' floor
    gut, pit, rail = 0.10, 0.08, 0.04
    ox, oy = hl + pit + rail, hw + gut + rail
    out.append(kit.box("playfield", -hl, hl, -hw, hw, top - 0.06, top, col, M.get("maple")))
    for s in (-1, 1):
        # A gutter down each side, a pit at each end.
        y0, y1 = (hw, hw + gut) if s > 0 else (-hw - gut, -hw)
        out.append(kit.box("gutter", -hl - pit, hl + pit, y0, y1, low - 0.03, low, col, M.get("leather_black")))
        x0, x1 = (hl, hl + pit) if s > 0 else (-hl - pit, -hl)
        out.append(kit.box("pit", x0, x1, -hw, hw, low - 0.03, low, col, M.get("leather_black")))
        # The rails along the sides, the padded bumpers across the ends.
        y0, y1 = (hw + gut, oy) if s > 0 else (-oy, -hw - gut)
        out.append(kit.box("rail", -ox, ox, y0, y1, low - 0.1, top + 0.04, col, M.get("wood_dark"), bev=0.008))
        x0, x1 = (hl + pit, ox) if s > 0 else (-ox, -hl - pit)
        out.append(kit.box("bumper", x0, x1, -hw - gut, hw + gut, low - 0.1, top + 0.04, col, M.get("leather_black"), bev=0.01))
        # The lines at each end: foul, 2, 3 (the table's played from both ends).
        for d in (1.2, 0.45, 0.15):
            x = s * (hl - d)
            out.append(kit.box("line", x - 0.004, x + 0.004, -hw, hw, top, top + 0.001, col, M.get("navy")))
    # The cabinet under it, on six legs.
    out.append(kit.box("cabinet", -ox + 0.05, ox - 0.05, -oy + 0.04, oy - 0.04, 0.18, low - 0.1, col, M.get("wood_dark"), bev=0.01))
    for x in (-ox + 0.15, 0.0, ox - 0.15):
        for y in (-oy + 0.1, oy - 0.1):
            out.append(kit.box("leg", x - 0.05, x + 0.05, y - 0.05, y + 0.05, 0, 0.2, col, M.get("wood_dark")))
    # The weights waiting in the near end's pit: four red, four blue.
    for k in range(8):
        x, y = -hl - pit / 2, -0.21 + k * 0.06
        out.append(kit.lathe("weight", [(0, 0.029), (0.022, 0.029)], col, M.get("stainless"), n=14, axis='Z', at=(x, y, low)))
        out.append(kit.lathe("weight_cap", [(0, 0.024), (0.003, 0.024)], col, M.get("red" if k < 4 else "navy"), n=14, axis='Z', at=(x, y, low + 0.022)))
    return out


MODELS = {"pool_table": pool_table, "dartboard": dartboard, "shuffleboard": shuffleboard}
