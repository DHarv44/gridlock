"""A park's skating rink (park.py builds these in the `park` set): ice in winter, roller skating the
rest of the year, on the same boards. Each piece stands on its origin, Z up:
  rink_board    a 2 m dasher board along Y (-1..1), 0.1 m thick across X, its inside (the
                skating side) toward +X: yellow kick plate, white panel, blue cap rail; 1.07 m tall
  rink_gate     the same 2 m with a 1 m opening in the middle, its door swung open outside (-X)
  rink_corner   a quarter round of board, centered on the origin, radius 4 m to the board's middle,
                from +X round to +Y, its inside toward the origin
  rink_ice      the winter surface, 32 m along X by 16 m along Y, corners rounded 4 m (the boards'
                radius), 5 cm thick: red center line, blue lines, a center circle and four dots
  rink_court    the same shape the rest of the year: a roller court, teal inside a rust border,
                white center line and circle
  skate_hut     the skate rental: a red-sided hut 4 m along Y, 3 m deep, its service window and
                counter toward +X, racks of skates inside, a SKATES board on the roof, a door at -Y
  rink_bench    a lace-up bench 2.4 m along Y on a black rubber mat (3 m by 1.6 m), facing +X
A 32 by 16 m rink takes four corners (centers at (+-12, +-4)), twelve boards (or eleven and a gate)
along each long side and four along each short one."""
import math

import bpy  # noqa: F401  (parts.text needs Blender's curves)

import kit
import materials as M
from parts import text

H, CAP, KICK, T = 1.0, 0.07, 0.22, 0.05  # panel top, cap rail height, kick plate top, half thickness
L, W, R = 32.0, 16.0, 4.0                 # the surfaces
FACE_X = (math.radians(90), 0, math.radians(90))


def _arc(name, r0, r1, z0, z1, a0, a1, n, col, mat):
    """A curved wall: the ring between radii r0 and r1 from angle a0 to a1, from z0 up to z1."""
    out = [(r1 * math.cos(a0 + (a1 - a0) * k / n), r1 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    inn = [(r0 * math.cos(a0 + (a1 - a0) * k / n), r0 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n, -1, -1)]
    return kit.plan_prism(name, out + inn, z0, z1, col, mat)


def _board(col, y0, y1):
    """One straight stretch of board from y0 to y1: kick plate, panel, cap rail."""
    return [kit.box("kick", -T, T + 0.006, y0, y1, 0.0, KICK, col, M.get("rk_kick")),
            kit.box("panel", -T, T, y0, y1, KICK, H, col, M.get("rk_board")),
            kit.box("cap", -T - 0.03, T + 0.03, y0, y1, H, H + CAP, col, M.get("rk_cap"))]


def rink_board(col):
    return _board(col, -1.0, 1.0)


def rink_gate(col):
    out = _board(col, -1.0, -0.5) + _board(col, 0.5, 1.0)
    # The door, hinged at +Y and swung open outside the rink.
    out.append(kit.box("door", -1.0, 0.0, 0.47 - T, 0.47 + T, 0.06, H, col, M.get("rk_board")))
    out.append(kit.box("door_kick", -1.0, 0.0, 0.47 - T - 0.006, 0.47 + T + 0.006, 0.06, KICK, col, M.get("rk_kick")))
    out.append(kit.box("door_cap", -1.0, 0.0, 0.47 - T - 0.02, 0.47 + T + 0.02, H, H + 0.04, col, M.get("rk_cap")))
    return out


def rink_corner(col):
    q, n = math.pi / 2, 8
    return [_arc("kick", R - T - 0.006, R + T, 0.0, KICK, 0, q, n, col, M.get("rk_kick")),
            _arc("panel", R - T, R + T, KICK, H, 0, q, n, col, M.get("rk_board")),
            _arc("cap", R - T - 0.03, R + T + 0.03, H, H + CAP, 0, q, n, col, M.get("rk_cap"))]


def _rounded(inset, n=6):
    """The surfaces' outline (32 by 16, corners rounded 4 m), `inset` meters in from it."""
    pts = []
    r, hx, hy = R - inset, L / 2 - R, W / 2 - R
    for cx, cy, a in ((hx, hy, 0.0), (-hx, hy, math.pi / 2), (-hx, -hy, math.pi), (hx, -hy, 1.5 * math.pi)):
        pts += [(cx + r * math.cos(a + math.pi / 2 * k / n), cy + r * math.sin(a + math.pi / 2 * k / n)) for k in range(n + 1)]
    return pts


def _disc(name, x, y, r, z0, z1, col, mat, n=10):
    return kit.plan_prism(name, [(x + r * math.cos(2 * math.pi * k / n), y + r * math.sin(2 * math.pi * k / n)) for k in range(n)], z0, z1, col, mat)


def _ring(name, r, w, z0, z1, col, mat, n=12):
    return [_arc(name, r - w / 2, r + w / 2, z0, z1, a, a + math.pi, n, col, mat) for a in (0.0, math.pi)]


# Painted layers stand this far proud of what they're painted on: any closer and the depth buffer
# can't tell them apart from the street camera's height (they flicker in dashes).
STEP = 0.015


def rink_ice(col):
    top, paint = 0.05, 0.05 + STEP
    out = [kit.plan_prism("ice", _rounded(T), 0.0, top, col, M.get("rk_ice"))]
    red, blue = M.get("rk_red"), M.get("rk_blue")
    out.append(kit.box("center", -0.15, 0.15, -W / 2 + T, W / 2 - T, top, paint, col, red))
    for x in (-5.5, 5.5):
        out.append(kit.box("blue", x - 0.15, x + 0.15, -W / 2 + T, W / 2 - T, top, paint, col, blue))
    out += _ring("circle", 2.5, 0.12, top, paint, col, blue)
    for x in (-10.0, 10.0):
        for y in (-3.5, 3.5):
            out.append(_disc("dot", x, y, 0.3, top, paint, col, red))
    return out


def rink_court(col):
    top = 0.05
    court, paint = top + STEP, top + 2 * STEP
    out = [kit.plan_prism("rim", _rounded(T), 0.0, top, col, M.get("rk_court_rim")),
           kit.plan_prism("court", _rounded(1.2), top, court, col, M.get("rk_court"))]
    white = M.get("rk_white")
    out.append(kit.box("center", -0.08, 0.08, -W / 2 + 1.2, W / 2 - 1.2, court, paint, col, white))
    out += _ring("circle", 2.5, 0.1, court, paint, col, white)
    return out


def skate_hut(col):
    d, w, wall = 1.5, 2.0, 2.4
    siding, trim, roof = M.get("rk_siding"), M.get("zoo_cream"), M.get("rk_roof")
    out = [kit.box("floor", -d, d, -w, w, 0.0, 0.12, col, M.get("pk_coping"))]
    # The walls: the back, the two ends (a door at -Y), and the front round the service window.
    out.append(kit.box("back", -d, -d + 0.12, -w, w, 0.12, wall, col, siding))
    out.append(kit.box("end", -d, d, w - 0.12, w, 0.12, wall, col, siding))
    out.append(kit.box("end", -d, -0.1, -w, -w + 0.12, 0.12, wall, col, siding))
    out.append(kit.box("end", 0.8, d, -w, -w + 0.12, 0.12, wall, col, siding))
    out.append(kit.box("lintel", -0.1, 0.8, -w, -w + 0.12, 2.1, wall, col, siding))
    out.append(kit.box("door", -0.06, 0.76, -w - 0.01, -w + 0.04, 0.12, 2.1, col, trim))
    out.append(kit.box("front", d - 0.12, d, -w, w, 0.12, 0.95, col, siding))
    out.append(kit.box("front", d - 0.12, d, -w, w, 2.05, wall, col, siding))
    for y0, y1 in ((-w, -w + 0.2), (w - 0.2, w)):
        out.append(kit.box("jamb", d - 0.12, d, y0, y1, 0.95, 2.05, col, siding))
    # Trim at the corners and round the window, the counter out under it.
    for x in (-d, d - 0.1):
        for s in (-1, 1):
            out.append(kit.box("corner", x - 0.02, x + 0.12, s * w - 0.06, s * w + 0.06, 0.12, wall, col, trim))
    out.append(kit.box("sill", d - 0.4, d + 0.25, -w + 0.2, w - 0.2, 0.95, 1.02, col, M.get("zoo_timber"), bev=0.01))
    out.append(kit.box("head", d - 0.02, d + 0.03, -w + 0.2, w - 0.2, 2.0, 2.08, col, trim))
    # Skates on the racks along the back wall: pairs of boots, white and black, three shelves.
    for z in (0.9, 1.4, 1.9):
        out.append(kit.box("shelf", -d + 0.12, -d + 0.5, -w + 0.2, w - 0.2, z - 0.03, z, col, M.get("zoo_timber")))
        for k in range(10):
            y = -w + 0.45 + k * 0.34
            mat = M.get("rk_white" if (k + int(z * 10)) % 3 else "rk_mat")
            for dy in (-0.06, 0.06):
                out.append(kit.box("skate", -d + 0.16, -d + 0.42, y + dy - 0.045, y + dy + 0.045, z, z + 0.2, col, mat))
    # A gable roof along Y, eaves past the walls, and the name board on its front slope.
    rise = 0.7
    out.append(kit.prism("roof", [(-d - 0.3, wall - 0.05), (0.0, wall + rise), (d + 0.3, wall - 0.05), (d + 0.3, wall + 0.05),
                                  (0.0, wall + rise + 0.1), (-d - 0.3, wall + 0.05)], -w - 0.25, w + 0.25, col, roof))
    out.append(kit.prism("gable", [(-d, wall), (0.0, wall + rise), (d, wall)], -w, -w + 0.12, col, siding))
    out.append(kit.prism("gable", [(-d, wall), (0.0, wall + rise), (d, wall)], w - 0.12, w, col, siding))
    zb = wall + 0.25
    out.append(kit.box("board", d - 0.05, d + 0.02, -1.4, 1.4, zb - 0.3, zb + 0.32, col, M.get("rk_cap"), bev=0.015))
    out.append(text("word", "SKATES", 0.4, (d + 0.025, 0, zb), FACE_X, col, "rk_white", depth=0.012))
    return out


def rink_bench(col):
    wood, iron = M.get("pk_wood"), M.get("pk_iron")
    out = [kit.box("mat", -0.9, 0.7, -1.5, 1.5, 0.0, 0.02, col, M.get("rk_mat"))]
    out.append(kit.box("seat", -0.22, 0.22, -1.2, 1.2, 0.42, 0.47, col, wood, bev=0.01))
    out.append(kit.box("back", -0.26, -0.21, -1.2, 1.2, 0.55, 0.85, col, wood, bev=0.01))
    for y in (-1.0, 0.0, 1.0):
        out.append(kit.box("leg", -0.2, 0.2, y - 0.03, y + 0.03, 0.02, 0.42, col, iron))
        out.append(kit.box("strut", -0.26, -0.21, y - 0.03, y + 0.03, 0.42, 0.85, col, iron))
    return out


MODELS = {"rink_board": rink_board, "rink_gate": rink_gate, "rink_corner": rink_corner, "rink_ice": rink_ice,
          "rink_court": rink_court, "skate_hut": skate_hut, "rink_bench": rink_bench}
