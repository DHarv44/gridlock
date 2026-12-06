"""The state prison's one-floor walk-ins (docs/ARTIST-3.md items 7.5 and 7.6), each a building and its
`_roof` (cut away when you're inside), on the origin, Z up, the front +X:
  prison_admin   14 (X) x 24 (Y), eaves 4.2. The front door (+X, middle) into the lobby, where the
                 intake desk goes; a records office behind it (doorway at Y 2, a window onto the
                 lobby). +Y: the visiting room across the whole width, a long counter down its
                 middle (Y 8.5) under a glass partition, booths with phones both sides; visitors come
                 in from the lobby (X 4.5), inmates by their own door in the +Y end (X -4.5). -Y: the
                 guard post behind a bar front with its barred gateway (X 4.5), a holding cell off it
                 (-X, bar front, a 1 m doorway at Y -8), the way out to the prison (-Y end, X 3).
                 Doorways 1.2 m.
  prison_mess    14 x 20, eaves 4.5. The kitchen across the -Y end behind the serving line (a
                 stainless counter, a sneeze guard, the tray slide on the dining side, a staff
                 doorway at X 5.8): the hood along the back wall, a walk-in cooler in the -X corner,
                 a delivery door (-Y end, X 5.6). The dining floor open for the tables. Doorways
                 1.6 m: +X at Y 4, +Y in the middle.
Desks, stools, stoves and tables are the game's furniture, placed by the plan."""
import math

import kit
import prison_parts as P
import rural_materials as R
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))
BOTH = P.INNER


def _shell(out, col, X, Y, eave, doors, windows):
    """The four outside walls: doors {face: [(middle, width, height)]}, windows {face: [middles]}."""
    out.append(kit.box("floor", -X, X, -Y, Y, 0.0, 0.05, col, R.get("ru_pr_floor")))
    for face, (axis, plane, a, b, side) in {"+x": ("y", X - P.T / 2, -Y, Y, 1), "-x": ("y", -X + P.T / 2, -Y, Y, -1),
                                            "+y": ("x", Y - P.T / 2, -X + P.T, X - P.T, 1), "-y": ("x", -Y + P.T / 2, -X + P.T, X - P.T, -1)}.items():
        P.wall(out, col, axis, plane, a, b, eave, gaps=doors.get(face, ()), side=side)
        for c in windows.get(face, ()):
            P.window(out, col, axis, plane, c, 1.6, 1.1, 2.2)


def prison_admin(col):
    X, Y, E, D = 7.0, 12.0, 4.2, 1.2
    out = []
    _shell(out, col, X, Y, E, {"+x": [(0.0, D, 2.2)], "+y": [(-4.5, D, 2.2)], "-y": [(3.0, D, 2.2)]},
           {"+x": [-8.5, -3.0, 3.0, 8.5], "-x": [-8.5, 0.0, 8.5], "+y": [3.0], "-y": [-3.0]})
    # The front: a canopy over the door, the name on the wall over it.
    out.append(kit.box("canopy", X, X + 1.6, -1.6, 1.6, 2.8, 2.95, col, R.get("ru_pr_steel")))
    out.append(text("sign", "ADMINISTRATION", 0.32, (X + 0.01, 0.0, 3.5), FACE_X, col, "ru_pr_steel", depth=0.03))
    # The lobby's back wall: the records office behind it.
    P.wall(out, col, "y", -1.0, -5.0, 5.0, E, gaps=[(2.0, D, 2.2)], outer=BOTH, t=0.2)
    P.window(out, col, "y", -1.0, -2.2, 1.8, 1.0, 2.0, t=0.2)
    # The visiting room: its wall off the lobby, the counter and partition, the booths.
    P.wall(out, col, "x", 5.0, -X + P.T, X - P.T, E, gaps=[(4.5, D, 2.2)], outer=BOTH, t=0.2)
    yc, x0, x1 = 8.5, -X + P.T, X - P.T
    out.append(kit.box("counter", x0, x1, yc - 0.3, yc + 0.3, 0.0, 0.75, col, R.get("ru_pr_green")))
    out.append(kit.box("counter_top", x0, x1, yc - 0.35, yc + 0.35, 0.75, 0.8, col, R.get("ru_pr_stain")))
    out.append(kit.box("partition", x0, x1, yc - 0.02, yc + 0.02, 0.8, 2.3, col, R.get("ru_glass")))
    out.append(kit.box("partition_head", x0, x1, yc - 0.06, yc + 0.06, 2.3, E, col, R.get("ru_pr_cream")))
    n = 9
    for k in range(n + 1):
        x = x0 + k * (x1 - x0) / n
        out.append(kit.box("mullion", x - 0.04, x + 0.04, yc - 0.05, yc + 0.05, 0.8, 2.3, col, R.get("ru_pr_steel")))
        if 0 < k < n:
            out.append(kit.box("divider", x - 0.03, x + 0.03, yc - 0.65, yc + 0.65, 0.8, 1.85, col, R.get("ru_pr_cream")))
        if k < n:
            xm = x + (x1 - x0) / n / 2
            for s in (-1, 1):
                out.append(kit.box("phone", xm + 0.3, xm + 0.42, min(s * 0.06, s * 0.14) + yc, max(s * 0.06, s * 0.14) + yc, 1.25, 1.55, col, R.get("ru_pr_dark")))
    # The guard post: a bar front across from the lobby with its gateway; the holding cell.
    P.wall(out, col, "x", -5.0, -X + P.T, -1.0, E, outer=BOTH, t=0.2)
    for a, b in ((-1.0, 3.9), (5.1, X - P.T)):
        P.bars(out, col, "x", -5.0, a, b, 0.0, 2.6)
    out.append(kit.box("bar_head", -1.0, X - P.T, -5.06, -4.94, 2.6, E, col, R.get("ru_pr_cream")))
    P.frame(out, col, "x", -5.0, 3.9, 5.1, 2.2, t=0.1)
    out.append(kit.box("gate_head", 3.9, 5.1, -5.05, -4.95, 2.2, 2.6, col, R.get("ru_pr_steel")))
    for a, b in ((-Y + P.T, -8.5), (-7.5, -5.0)):
        P.bars(out, col, "y", -1.0, a, b, 0.0, 2.6)
    out.append(kit.box("cell_head", -1.06, -0.94, -8.5, -7.5, 2.2, 2.6, col, R.get("ru_pr_steel")))
    out.append(kit.box("cell_bar_head", -1.06, -0.94, -Y + P.T, -5.0, 2.6, E, col, R.get("ru_pr_cream")))
    # Lights at the ceiling, clear of the walls and the partition.
    for x in (-4.0, 3.0):
        for y in (-8.5, -2.5, 2.0, 7.0, 10.5):
            P.light(out, col, x, y, E)
    return out


def prison_admin_roof(col):
    out = []
    P.flat_roof(out, col, 7.0, 12.0, 4.2)
    P.hvac(out, col, -3.5, -6.0, 4.5)
    P.hvac(out, col, -3.5, 6.0, 4.5)
    return out


def prison_mess(col):
    X, Y, E, D = 7.0, 10.0, 4.5, 1.6
    out = []
    _shell(out, col, X, Y, E, {"+x": [(4.0, D, 2.4)], "+y": [(0.0, D, 2.4)], "-y": [(5.6, D, 2.4)]},
           {"+x": [-1.0, 8.0], "-x": [-1.0, 3.5, 8.0], "+y": [-4.5, 4.5]})
    out.append(kit.box("canopy", X, X + 1.5, 2.6, 5.4, 2.9, 3.05, col, R.get("ru_pr_steel")))
    out.append(text("sign", "DINING HALL", 0.32, (X + 0.01, 4.0, 3.55), FACE_X, col, "ru_pr_steel", depth=0.03))
    yk = -4.0
    out.append(kit.box("tile", -X + P.T, X - P.T, -Y + P.T, yk, 0.05, 0.07, col, R.get("ru_pr_tile")))
    # The serving line: wall to the corner, the open counter, the staff doorway, the last of the wall.
    for a, b in ((-X + P.T, -5.0), (5.0 - 0.1, 5.0), (6.6, X - P.T)):
        if b > a:
            out.append(kit.box("serve_wall", a, b, yk - 0.1, yk + 0.1, 0.0, E, col, R.get("ru_pr_cream")))
    out.append(kit.box("serve_wall_low", -X + P.T, -5.0, yk - 0.11, yk + 0.11, 0.0, 1.2, col, R.get("ru_pr_green")))
    out.append(kit.box("serve_head", -5.0, 5.0, yk - 0.1, yk + 0.1, 2.3, E, col, R.get("ru_pr_cream")))
    out.append(kit.box("serve_head", 5.0, 6.6, yk - 0.1, yk + 0.1, 2.4, E, col, R.get("ru_pr_cream")))
    P.frame(out, col, "x", yk, 5.0, 6.6, 2.4, t=0.2)
    stain = R.get("ru_pr_stain")
    out.append(kit.box("counter", -5.0, 4.9, yk - 0.35, yk + 0.35, 0.0, 0.9, col, stain))
    out.append(kit.box("wells", -4.6, 4.5, yk - 0.25, yk + 0.25, 0.9, 0.93, col, R.get("ru_pr_dark")))
    guard = kit.box("sneeze_guard", -4.8, 4.7, -0.01, 0.01, 0.0, 0.6, col, R.get("ru_glass"))
    out.append(kit.place(guard, (0, yk + 0.32, 1.05), (math.radians(-25), 0, 0)))
    for x in (-4.8, -1.6, 1.6, 4.7):
        out.append(kit.box("guard_post", x - 0.02, x + 0.02, yk + 0.3, yk + 0.34, 0.9, 1.6, col, stain))
    for dy in (0.55, 0.8):
        out.append(kit.tube("tray_slide", [(-5.0, yk + dy, 0.86), (4.9, yk + dy, 0.86)], 0.022, col, stain, n=4))
    for x in (-4.0, 0.0, 4.0):
        out.append(kit.box("slide_arm", x - 0.03, x + 0.03, yk + 0.35, yk + 0.8, 0.82, 0.86, col, stain))
    # The kitchen: the hood along the back wall, its duct; the walk-in cooler in the -X corner.
    yb = -Y + P.T
    out.append(kit.box("hood", -4.0, 4.0, yb, yb + 1.2, 2.1, 2.7, col, stain))
    out.append(kit.box("hood_filter", -3.9, 3.9, yb + 0.05, yb + 1.15, 2.08, 2.1, col, R.get("ru_pr_dark")))
    out.append(kit.box("duct", -0.4, 0.4, yb, yb + 0.6, 2.7, E, col, stain))
    cx0, cy1 = -X + P.T, -6.8
    out.append(kit.box("cooler", cx0, -4.6, yb, cy1, 0.0, 2.6, col, stain))
    out.append(kit.box("cooler_door", -4.6, -4.56, -9.0, -7.9, 0.05, 2.1, col, R.get("ru_pr_white")))
    out.append(kit.box("cooler_latch", -4.56, -4.5, -8.05, -7.95, 1.0, 1.2, col, R.get("ru_pr_dark")))
    # Lights: three rows over the dining floor, two over the kitchen.
    for x in (-3.5, 0.0, 3.5):
        P.light(out, col, x, 3.0, E, along="y", n=3, gap=4.0)
    for x in (-3.0, 3.0):
        P.light(out, col, x, -7.0, E, along="x")
    return out


def prison_mess_roof(col):
    out = []
    P.flat_roof(out, col, 7.0, 10.0, 4.5)
    for x in (-2.0, 2.0):
        out.append(kit.box("exhaust_curb", x - 0.5, x + 0.5, -9.0, -8.0, 4.8, 5.1, col, R.get("ru_pr_steel")))
        out.append(kit.lathe("exhaust", [(0.0, 0.45), (0.5, 0.3), (0.55, 0.0)], col, R.get("ru_pr_stain"), n=8, axis="Z", at=(x, -8.5, 5.1), smooth=False))
    P.hvac(out, col, -3.5, 5.0, 4.8)
    return out


MODELS = {"prison_admin": prison_admin, "prison_admin_roof": prison_admin_roof,
          "prison_mess": prison_mess, "prison_mess_roof": prison_mess_roof}
