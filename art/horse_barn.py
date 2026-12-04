"""The ranch's barn (ranch_buildings.py lists it, world/ranch.ts stands it on the grounds, and
world/barnLayout.ts walks it, whose walls these match), in three parts so the game can cut away
what's over you when you're inside (render/groundsCutaway.ts):
  horse_barn       up to the eaves: red walls, the big doors at both ends slid open on the aisle, six
                   stalls a side (board fronts, bars above, a sliding door on each, bedding down),
                   on the +X side the middle two bays the tack room (its own door out to the yard, a
                   doorway onto the aisle, saddles on racks, bridles hung over them), the ladder at
                   the aisle's -Y end up to the loft
  horse_barn_loft  the hay loft: its floor (the hatch the ladder comes up through, railed round), the
                   knee walls where the roof comes down, the gables with the loft doors, bales
                   stacked down both sides
  horse_barn_roof  the gambrel tin roof, the hoods over the loft doors, the cupola and weathervane
26 m long (Y), 13 m wide, on the origin, Z up, its front (the tack room's side) toward +X."""
import math

import kit
import materials as M
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))

# Half its width and length; the stall fronts' line; the stalls' first partition, width and count;
# the tack room's bays (on +X), its door out (half width) and doorway in; the ladder; the loft floor.
BW, BL = 6.5, 13.0
FRONT, STALL0, STALLS = 1.9, -11.0, 6
STALL = 22.0 / STALLS
TACK_BAYS, TACK_DOOR, TACK_IN = (2, 3), 0.55, 0.6
T0, T1 = STALL0 + TACK_BAYS[0] * STALL, STALL0 + (TACK_BAYS[-1] + 1) * STALL
LADDER_Y, LOFT = -12.2, 3.2
HATCH = (-1.9, -0.9, -BL + 0.1, -11.6)
KNEE = 5.6
GAMBREL = [(BW, 4.0), (4.6, 6.7), (0.0, 8.0)]


def _tack(sd, k):
    return sd > 0 and k in TACK_BAYS


def _shell(out, col):
    red, white, floor = M.get("rn_red"), M.get("rn_white"), M.get("rn_floor")
    # The long walls (the front one around the tack room's door), the gable ends either side of the
    # big doorway, the doors slid open over them, white-trimmed with a cross brace.
    out.append(kit.box("wall", -BW - 0.08, -BW + 0.08, -BL, BL, 0.0, 4.0, col, red))
    out.append(kit.box("wall", BW - 0.08, BW + 0.08, -BL, -TACK_DOOR, 0.0, 4.0, col, red))
    out.append(kit.box("wall", BW - 0.08, BW + 0.08, TACK_DOOR, BL, 0.0, 4.0, col, red))
    out.append(kit.box("wall", BW - 0.08, BW + 0.08, -TACK_DOOR, TACK_DOOR, 2.25, 4.0, col, red))
    for sd in (-1, 1):
        y = sd * BL
        for a, b in ((-BW, -2.0), (2.0, BW)):
            out.append(kit.box("end", a, b, y - 0.08, y + 0.08, 0.0, 4.0, col, red))
        for a, b in ((-6.0, -2.0), (2.0, 6.0)):
            yo = y + sd * 0.14
            out.append(kit.box("door", a, b, min(yo, yo + sd * 0.08), max(yo, yo + sd * 0.08), 0.05, 3.95, col, red))
            yt = yo + sd * 0.1
            for p, q in (((a, 0.1), (b, 3.9)), ((a, 3.9), (b, 0.1))):
                out.append(kit.tube("brace", [(p[0], yt, p[1]), (q[0], yt, q[1])], 0.05, col, white, n=4))
            out.append(kit.tube("edge", [(a, yt, 0.1), (a, yt, 3.9), (b, yt, 3.9), (b, yt, 0.1), (a, yt, 0.1)], 0.05, col, white, n=4, caps=False))
        out.append(kit.box("track", -6.2, 6.2, min(y, y + sd * 0.3), max(y, y + sd * 0.3), 4.0, 4.12, col, M.get("rn_bar")))
        out.append(kit.box("header", -2.1, 2.1, y - 0.1, y + 0.1, 3.85, 4.05, col, white))
    for x, y in ((-BW, -BL), (-BW, BL), (BW, -BL), (BW, BL)):
        out.append(kit.box("corner", x - 0.12, x + 0.12, y - 0.12, y + 0.12, 0.0, 4.0, col, white))
    # Outside, each stall's top door open on the wall; the tack room's door (its leaf the game's own,
    # world/doors.ts), trimmed, a window either side, its sign.
    for sd in (-1, 1):
        for k in range(STALLS):
            if _tack(sd, k):
                continue
            y = STALL0 + (k + 0.5) * STALL
            x = sd * (BW + 0.09)
            out.append(kit.box("hatch", min(x, x + sd * 0.04), max(x, x + sd * 0.04), y - 0.6, y + 0.6, 1.35, 2.35, col, floor))
            out.append(kit.box("hatch_trim", min(x, x + sd * 0.03), max(x, x + sd * 0.03), y - 0.72, y + 0.72, 1.25, 2.45, col, white))
            out.append(kit.box("top_door", min(x, x + sd * 0.06), max(x, x + sd * 0.06), y + 0.72, y + 1.9, 1.35, 2.35, col, red))
    for a, b in ((-0.7, -TACK_DOOR), (TACK_DOOR, 0.7)):
        out.append(kit.box("tack_trim", BW + 0.08, BW + 0.12, a, b, 0.0, 2.38, col, white))
    out.append(kit.box("tack_trim", BW + 0.08, BW + 0.12, -0.7, 0.7, 2.25, 2.38, col, white))
    for y in (-1.9, 1.9):
        out.append(kit.box("trim", BW + 0.08, BW + 0.13, y - 0.55, y + 0.55, 1.18, 2.4, col, white))
        out.append(kit.box("glass", BW + 0.08, BW + 0.14, y - 0.45, y + 0.45, 1.3, 2.3, col, M.get("glass")))
    out.append(text("tack", "TACK ROOM", 0.2, (BW + 0.16, 0, 2.62), FACE_X, col, "rn_white", depth=0.01))


def _stalls(out, col):
    board, bar, hay = M.get("rn_stall"), M.get("rn_bar"), M.get("zoo_hay")
    out.append(kit.box("floor", -BW, BW, -BL, BL, 0.0, 0.02, col, M.get("rn_floor")))
    for sd in (-1, 1):
        x = sd * FRONT
        # The board fronts (the tack room's wall full height, its doorway in the middle), the cap rail.
        if sd > 0:
            for a, b in ((-BL + 0.2, T0), (T1, BL - 0.2)):
                out.append(kit.box("front", x - 0.05, x + 0.05, a, b, 0.0, 1.3, col, board))
            for a, b in ((T0, -TACK_IN), (TACK_IN, T1)):
                out.append(kit.box("tack_wall", x - 0.05, x + 0.05, a, b, 0.0, 2.3, col, board))
            out.append(kit.box("tack_head", x - 0.05, x + 0.05, -TACK_IN, TACK_IN, 2.1, 2.3, col, board))
        else:
            out.append(kit.box("front", x - 0.05, x + 0.05, -BL + 0.2, BL - 0.2, 0.0, 1.3, col, board))
        out.append(kit.box("cap_rail", x - 0.06, x + 0.06, -BL + 0.2, BL - 0.2, 2.25, 2.32, col, bar))
        for k in range(STALLS + 1):
            if _tack(sd, k - 1) and _tack(sd, k):
                continue
            y = STALL0 + k * STALL
            out.append(kit.box("partition", min(x, sd * BW), max(x, sd * BW), y - 0.06, y + 0.06, 0.0, 2.3, col, board))
        for k in range(STALLS):
            if _tack(sd, k):
                continue
            ya, yb = STALL0 + k * STALL, STALL0 + (k + 1) * STALL
            out.append(kit.box("bedding", min(x, sd * BW) + 0.06, max(x, sd * BW) - 0.06, ya + 0.06, yb - 0.06, 0.02, 0.07, col, hay))
            for j in range(int((yb - ya - 0.3) / 0.3)):
                y = ya + 0.3 + j * 0.3
                out.append(kit.box("bar", x - 0.015, x + 0.015, y - 0.015, y + 0.015, 1.3, 2.25, col, bar))
            _stall_door(out, col, sd, (ya + yb) / 2)
    # The end bays behind the fronts: feed rooms, swept boards.
    for sd in (-1, 1):
        for y0, y1 in ((-BL + 0.1, STALL0 - 0.06), (-STALL0 + 0.06, BL - 0.1)):
            out.append(kit.box("feed_floor", min(sd * FRONT, sd * BW) + 0.06, max(sd * FRONT, sd * BW) - 0.1, y0, y1, 0.02, 0.04, col, board))


def _stall_door(out, col, sd, y):
    """A stall's door slid shut on the aisle side of its front: a red board panel braced white, bars
    above, a latch."""
    red, white, bar = M.get("rn_red"), M.get("rn_white"), M.get("rn_bar")
    xa, xb = sd * (FRONT - 0.1), sd * (FRONT - 0.06)
    x0, x1 = min(xa, xb), max(xa, xb)
    out.append(kit.box("stall_door", x0, x1, y - 0.65, y + 0.65, 0.05, 1.3, col, red))
    xf = sd * FRONT - sd * 0.12
    for p, q in (((y - 0.6, 0.1), (y + 0.6, 1.25)), ((y - 0.6, 1.25), (y + 0.6, 0.1))):
        out.append(kit.tube("door_brace", [(xf, p[0], p[1]), (xf, q[0], q[1])], 0.03, col, white, n=4))
    out.append(kit.box("door_rail", x0, x1, y - 0.65, y + 0.65, 2.18, 2.24, col, bar))
    for j in range(8):
        yy = y - 0.56 + j * 0.16
        out.append(kit.box("door_bar", x0 + 0.01, x1 - 0.01, yy - 0.012, yy + 0.012, 1.3, 2.18, col, bar))
    out.append(kit.box("latch", min(xf, xf - sd * 0.04), max(xf, xf - sd * 0.04), y + 0.5, y + 0.6, 1.0, 1.08, col, bar))


def _tack_room(out, col):
    """Saddles on racks down both its walls, bridles hung above them, a plank floor."""
    leather, dark, black, wood = M.get("leather"), M.get("leather_dark"), M.get("leather_black"), M.get("wood_dark")
    out.append(kit.box("tack_floor", FRONT + 0.05, BW - 0.08, T0 + 0.06, T1 - 0.06, 0.02, 0.04, col, M.get("rn_stall")))
    for y0, sd in ((T0 + 0.06, 1), (T1 - 0.06, -1)):
        ya, yb = y0, y0 + sd * 0.48
        lo, hi = min(ya, yb), max(ya, yb)
        for x in (3.5, 4.5, 5.5):
            out.append(kit.box("rack", x - 0.05, x + 0.05, lo, hi, 1.12, 1.2, col, wood))
            out.append(kit.box("seat", x - 0.26, x + 0.26, lo + 0.04, hi, 1.2, 1.36, col, leather, bev=0.03))
            out.append(kit.box("cantle", x - 0.24, x + 0.24, (lo + 0.02) if sd > 0 else (hi - 0.1), (lo + 0.12) if sd > 0 else (hi - 0.02), 1.36, 1.48, col, leather, bev=0.02))
            out.append(kit.box("horn", x - 0.04, x + 0.04, (hi - 0.08) if sd > 0 else (lo + 0.02), (hi - 0.02) if sd > 0 else (lo + 0.08), 1.36, 1.52, col, dark))
            for s in (-1, 1):
                out.append(kit.box("fender", min(s * 0.26, s * 0.3) + x, max(s * 0.26, s * 0.3) + x, lo + 0.1, hi - 0.06, 0.72, 1.3, col, dark))
            # A bridle on a hook over each saddle.
            yh = y0 + sd * 0.03
            out.append(kit.box("hook", x - 0.02, x + 0.02, min(y0, yh + sd * 0.05), max(y0, yh + sd * 0.05), 1.95, 1.99, col, wood))
            out.append(kit.tube("bridle", [(x - 0.1, yh, 1.97), (x - 0.14, yh, 1.6), (x, yh, 1.5), (x + 0.14, yh, 1.6), (x + 0.1, yh, 1.97)], 0.012, col, black, n=4, caps=False))
            out.append(kit.tube("reins", [(x, yh, 1.5), (x, yh, 1.25)], 0.01, col, black, n=4))


def _ladder(out, col):
    """Up the -X stall front at the aisle's -Y end, through the hatch."""
    wood = M.get("wood_dark")
    for y in (LADDER_Y - 0.33, LADDER_Y + 0.33):
        out.append(kit.box("ladder", -1.78, -1.7, y - 0.04, y + 0.04, 0.0, LOFT + 0.75, col, wood))
    for k in range(12):
        z = 0.3 + k * 0.28
        out.append(kit.box("rung", -1.77, -1.71, LADDER_Y - 0.3, LADDER_Y + 0.3, z, z + 0.04, col, wood))


def horse_barn(col):
    out = []
    _shell(out, col)
    _stalls(out, col)
    _tack_room(out, col)
    _ladder(out, col)
    return out


def horse_barn_loft(col):
    red, white, board, hay = M.get("rn_red"), M.get("rn_white"), M.get("rn_stall"), M.get("zoo_hay")
    out = []
    # The floor around the hatch, the rail around the hatch's open sides.
    hx0, hx1, hy0, hy1 = HATCH
    z0 = LOFT - 0.14
    out.append(kit.box("loft_floor", -BW, BW, hy1, BL, z0, LOFT, col, board))
    out.append(kit.box("loft_floor", -BW, hx0, -BL, hy1, z0, LOFT, col, board))
    out.append(kit.box("loft_floor", hx1, BW, -BL, hy1, z0, LOFT, col, board))
    for x, y in ((hx1, hy0), (hx1, hy1), (hx0, hy1)):
        out.append(kit.box("post", x - 0.04, x + 0.04, y - 0.04, y + 0.04, LOFT, LOFT + 1.0, col, M.get("wood_dark")))
    for z in (LOFT + 0.5, LOFT + 0.96):
        out.append(kit.box("rail", hx1 - 0.03, hx1 + 0.03, hy0, hy1, z, z + 0.05, col, M.get("wood_dark")))
        out.append(kit.box("rail", hx0, hx1, hy1 - 0.03, hy1 + 0.03, z, z + 0.05, col, M.get("wood_dark")))
    # The knee walls where the roof comes down too low to stand.
    for sd in (-1, 1):
        out.append(kit.box("knee", min(sd * KNEE, sd * (KNEE + 0.2)), max(sd * KNEE, sd * (KNEE + 0.2)), -BL, BL, LOFT, 5.2, col, board))
    # The gables, the loft door open in each, trimmed white.
    gable = [(-BW, 4.0), (BW, 4.0), (4.6, 6.7), (0.0, 8.0), (-4.6, 6.7)]
    for sd in (-1, 1):
        y = sd * BL
        out.append(kit.prism("gable", gable, y - 0.08, y + 0.08, col, red))
        out.append(kit.box("loft_door", -0.9, 0.9, min(y, y + sd * 0.1), max(y, y + sd * 0.1), 5.0, 6.6, col, M.get("rn_floor")))
        out.append(kit.box("loft_trim", -1.05, 1.05, min(y, y + sd * 0.06), max(y, y + sd * 0.06), 4.88, 6.72, col, white))
    # Square bales stacked two high down both sides.
    for sd in (-1, 1):
        xa, xb = (3.3, KNEE - 0.05) if sd > 0 else (-KNEE + 0.05, -3.3)
        for y0, y1 in ((-9.5, -2.5), (2.5, 10.5)):
            for z in (LOFT, LOFT + 0.88):
                out.append(kit.box("bales", xa, xb, y0, y1, z, z + 0.86, col, hay, bev=0.05))
            xs = xa if sd > 0 else xb
            for j in range(1, int((y1 - y0) / 1.15)):
                yy = y0 + j * 1.15
                out.append(kit.box("seam", xs - 0.01, xs + 0.01, yy - 0.02, yy + 0.02, LOFT + 0.02, LOFT + 1.72, col, M.get("rn_floor")))
    return out


def horse_barn_roof(col):
    tin, bar = M.get("rn_tin"), M.get("rn_bar")
    out = []
    # The gambrel: lower and upper slopes either side, overhanging the walls and the ends.
    for sd in (-1, 1):
        for (xa, za), (xb, zb) in ((GAMBREL[0], GAMBREL[1]), (GAMBREL[1], GAMBREL[2])):
            ex = 0.45 if xa == BW else 0.0
            pa = (sd * (xa + ex), za - ex * (zb - za) / (xa - xb))
            out.append(kit.prism("roof", [pa, (sd * xb, zb), (sd * xb, zb + 0.14), (pa[0], pa[1] + 0.14)], -BL - 0.35, BL + 0.35, col, tin))
    # The hood over each loft door, the hay arm under it.
    for sd in (-1, 1):
        y = sd * BL
        out.append(kit.prism("hood", [(-1.2, 7.25), (0.0, 7.85), (1.2, 7.25), (1.2, 7.35), (0.0, 7.95), (-1.2, 7.35)], min(y, y + sd * 1.2), max(y, y + sd * 1.2), col, tin))
        out.append(kit.tube("hay_arm", [(0, y + sd * 1.1, 7.2), (0, y + sd * 1.1, 6.6)], 0.03, col, bar, n=4))
    # The cupola on the ridge, louvred, and a weathervane.
    out.append(kit.box("cupola", -0.65, 0.65, -0.65, 0.65, 7.6, 8.9, col, M.get("rn_white")))
    for k in range(4):
        z = 8.05 + k * 0.18
        for sd in (-1, 1):
            out.append(kit.box("louvre", sd * 0.66 - 0.02, sd * 0.66 + 0.02, -0.5, 0.5, z, z + 0.07, col, bar))
    out.append(kit.prism("cap", [(-0.9, 8.9), (0.0, 9.6), (0.9, 8.9)], -0.9, 0.9, col, tin))
    out.append(kit.tube("vane", [(0, 0, 9.6), (0, 0, 10.4)], 0.02, col, bar, n=4))
    out.append(kit.tube("arrow", [(0, -0.45, 10.2), (0, 0.45, 10.2)], 0.025, col, bar, n=4))
    return out


MODELS = {"horse_barn": horse_barn, "horse_barn_loft": horse_barn_loft, "horse_barn_roof": horse_barn_roof}
