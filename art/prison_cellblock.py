"""The state prison's cellblock (docs/ARTIST-3.md item 7.4; Worker D's feature/prison walks it), a
walk-in in three pieces like horse_barn.py, so the game can cut away what's over you:
  prison_cellblock       up to the eaves: the tan block walls (cream over green inside) with a slit
                         window to each cell, the 1.6 m doorways at both ends of the day room, the
                         lower tier's twenty cells (ten a side, 2.5 wide and 3.5 deep, back to the
                         outside walls) behind bar fronts, each with its 1 m doorway for the door,
                         and the stairs at both ends up to the walkways, the lights over the day room
  prison_cellblock_loft  the upper tier: its floor and the 1.5 m walkways out over the day room, railed,
                         the twenty upper cells and their bar fronts, the cells' ceilings
  prison_cellblock_roof  the flat roof and parapet, skylights over the day room, rooftop units
  prison_cell_door       a cell's sliding barred door, 1 m wide, its middle on the origin, Y along
                         the bar front; hung 0.1 m out from the bars on the day room's side, shut
                         over its doorway, open 1 m toward -Y; a lock box and a food slot
16 (X) x 40 (Y) m on the origin, Z up, its front +X. The day room runs the full length between the
cells, 8.4 m wide; the upper floor is at 3.2 m and the eaves at 7 m. Bunks, tables, the guard's
desk: the game's furniture (the county jail's), placed by the plan."""
import kit
import prison_parts as P
import rural_materials as R
from parts import text

X, Y, EAVE = 8.0, 20.0, 7.0
FRONT, BACK = 4.2, 7.7            # the bar fronts' line, the cells' back (the outside wall's inner face)
CELL, CELLS = 2.5, 10
Y0 = -CELL * CELLS / 2            # the first cell's -Y side
DOOR, DOOR_H = 1.0, 2.1           # the cell doorway, its -Y side 1.5 m into the cell's front
SLIDE = 0.1                       # the door hangs this far out from the bars, on the day room's side,
                                  # and slides open toward -Y over its own cell's bars
UP, WALK = 3.2, 2.7               # the upper floor, the walkway's edge over the day room
LOWER_TOP = UP - 0.2
STAIR = (13.5, 18.5)              # the stairs: top at the walkway's end, down toward the end walls
GATE = 1.6


def _cells(out, col, z0, z1):
    """One tier's cells both sides: partitions out from the back wall, bar fronts with doorways."""
    for s in (-1, 1):
        x0, x1 = sorted((s * FRONT, s * (BACK + 0.02)))
        for k in range(CELLS + 1):
            y = Y0 + k * CELL
            out.append(kit.box("partition", x0, x1, y - 0.1, y + 0.1, z0, z1, col, R.get("ru_pr_cream")))
            out.append(kit.box("partition_low", x0, x1, y - 0.11, y + 0.11, z0, z0 + 1.2, col, R.get("ru_pr_green")))
        for k in range(CELLS):
            ya = Y0 + k * CELL + 0.1
            yd = Y0 + k * CELL + 1.5
            P.bars(out, col, "y", s * FRONT, ya, yd, z0, z1)
            # Over the doorway: the header with the door's track.
            out.append(kit.box("header", s * FRONT - 0.05, s * FRONT + 0.05, yd, yd + DOOR, z0 + DOOR_H, z1, col, R.get("ru_pr_steel")))
            tx0, tx1 = sorted((s * FRONT, s * (FRONT - SLIDE - 0.05)))
            out.append(kit.box("track", tx0, tx1, yd - DOOR, yd + DOOR, z0 + DOOR_H, z0 + DOOR_H + 0.1, col, R.get("ru_pr_dark")))
            out.append(kit.box("post", s * FRONT - 0.04, s * FRONT + 0.04, yd + DOOR, yd + DOOR + 0.12, z0, z1, col, R.get("ru_pr_steel")))


def prison_cellblock(col):
    out = []
    out.append(kit.box("floor", -X, X, -Y, Y, 0.0, 0.05, col, R.get("ru_pr_floor")))
    # The outside walls: a slit window to each cell, both tiers; the ends' doorways onto the day room.
    for s in (-1, 1):
        P.wall(out, col, "y", s * (X - P.T / 2), -Y, Y, EAVE, side=s)
        for k in range(CELLS):
            y = Y0 + (k + 0.5) * CELL
            for z0 in (1.2, UP + 1.2):
                P.window(out, col, "y", s * (X - P.T / 2), y, 0.2, z0, z0 + 1.1)
        P.wall(out, col, "x", s * (Y - P.T / 2), -X + P.T, X - P.T, EAVE, gaps=[(0.0, GATE, 2.4)], side=s)
        for x in (-5.5, 5.5):
            P.window(out, col, "x", s * (Y - P.T / 2), x, 1.2, 1.4, 2.4)
        # Outside over each door: a hood and the block's name.
        out.append(kit.box("hood", -1.4, 1.4, min(s * Y, s * (Y + 1.0)), max(s * Y, s * (Y + 1.0)), 2.7, 2.85, col, R.get("ru_pr_steel")))
        out.append(text("sign", "CELL BLOCK A", 0.45, (0.0, s * (Y + 0.01), 3.6), (1.5707963267948966, 0, 0 if s < 0 else 3.141592653589793), col, "ru_pr_steel", depth=0.03))
    _cells(out, col, 0.05, LOWER_TOP)
    # The stairs at both ends up to the walkways, railed on the day room's side.
    for sx in (-1, 1):
        xa, xb = sorted((sx * WALK, sx * FRONT))
        for sy in (-1, 1):
            ya, yb = sy * STAIR[1], sy * STAIR[0]
            P.stair(out, col, xa, xb, ya, yb, UP)
            P.railing(out, col, [(sx * WALK, ya, 0.0), (sx * WALK, yb, UP)], every=2.6)
    # Two rows of lights high over the day room, hung from the roof deck.
    for x in (-1.8, 1.8):
        P.light(out, col, x, 0.0, EAVE - 0.3, along="y", n=6, gap=6.0)
    return out


def prison_cellblock_loft(col):
    out = []
    floor, under = R.get("ru_pr_floor"), R.get("ru_pr_gray")
    for s in (-1, 1):
        x0, x1 = sorted((s * WALK, s * BACK))
        # The upper floor over the lower cells, the walkway along its front to the stairs' tops.
        out.append(kit.box("upper_floor", x0, x1, Y0, -Y0, LOWER_TOP, UP, col, floor))
        xa, xb = sorted((s * WALK, s * FRONT))
        for sy in (-1, 1):
            ya, yb = sorted((sy * -Y0, sy * STAIR[0]))
            out.append(kit.box("walkway", xa, xb, ya, yb, LOWER_TOP, UP, col, floor))
        out.append(kit.box("walk_edge", xa, xa + 0.12, -STAIR[0], STAIR[0], LOWER_TOP - 0.25, LOWER_TOP, col, under))
        out.append(kit.box("walk_edge", xb - 0.12, xb, -STAIR[0], STAIR[0], LOWER_TOP - 0.25, LOWER_TOP, col, under))
        P.railing(out, col, [(s * WALK, -STAIR[0], UP), (s * WALK, STAIR[0], UP)], every=2.5)
        # The upper cells' ceilings, a little under the eaves.
        cx0, cx1 = sorted((s * FRONT, s * BACK))
        out.append(kit.box("cell_ceiling", cx0, cx1, Y0 - 0.1, -Y0 + 0.1, UP + 3.0, UP + 3.15, col, R.get("ru_pr_cream")))
    _cells(out, col, UP, UP + 3.0)
    return out


def prison_cellblock_roof(col):
    out = []
    P.flat_roof(out, col, X, Y, EAVE)
    # Skylights down the middle over the day room, wired glass in steel curbs.
    for k in range(4):
        y = -12.0 + k * 8.0
        out.append(kit.box("skylight_curb", -1.4, 1.4, y - 1.6, y + 1.6, EAVE + 0.3, EAVE + 0.55, col, R.get("ru_pr_steel")))
        out.append(kit.box("skylight", -1.25, 1.25, y - 1.45, y + 1.45, EAVE + 0.55, EAVE + 0.62, col, R.get("ru_pr_pane")))
    P.hvac(out, col, -5.5, -14.0, EAVE + 0.3)
    P.hvac(out, col, 5.5, 14.0, EAVE + 0.3)
    return out


def prison_cell_door(col):
    steel, dark = R.get("ru_pr_steel"), R.get("ru_pr_dark")
    out = []
    h, w = DOOR_H - 0.02, DOOR / 2
    for y in (-w, w - 0.05):
        out.append(kit.box("stile", -0.03, 0.03, y, y + 0.05, 0.02, h, col, steel))
    for z in (0.02, 1.0, h - 0.06):
        out.append(kit.box("rail", -0.03, 0.03, -w, w, z, z + 0.06, col, steel))
    for k in range(1, 6):
        y = -w + k * DOOR / 6
        out.append(kit.tube("bar", [(0, y, 0.08), (0, y, h - 0.06)], 0.016, col, steel, n=3, caps=False))
    # The food slot's plate across the middle, the lock box on the closing edge (+Y), both faces.
    out.append(kit.box("slot_plate", -0.035, 0.035, -0.3, 0.3, 0.95, 1.2, col, steel))
    out.append(kit.box("slot", -0.04, 0.04, -0.2, 0.2, 1.06, 1.12, col, dark))
    out.append(kit.box("lock", -0.09, 0.09, w - 0.22, w - 0.02, 0.95, 1.3, col, dark))
    return out


MODELS = {"prison_cellblock": prison_cellblock, "prison_cellblock_loft": prison_cellblock_loft,
          "prison_cellblock_roof": prison_cellblock_roof, "prison_cell_door": prison_cell_door}
