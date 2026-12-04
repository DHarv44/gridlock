"""A civic building's portico (park.py builds them in the `park` set; render/civicView.ts stands them
where world/portico.ts lays it out), in pale limestone:
  portico_steps   the landing along the front wall and three steps down to the pavement, 1 m across
                  (scaled to the portico's width)
  portico_column  a Tuscan column on its plinth, standing on the landing
  portico_roof    the entablature over the columns and the pediment, its roof running back to the
                  wall, 1 m across (scaled to the portico's width)
Each stands on the origin at the foot of the front wall, Z up, facing +X (out, onto the street);
across is Y. Heights match world/portico.ts: the landing 0.36 m up, the columns 6.3 m to the top
of the abacus, the pediment's apex at 8.95 m."""
import kit
import materials as M

LANDING = 0.36
TOP = 6.66      # the columns' tops: the entablature's foot
EAVE = 7.5      # the cornice's top: the pediment's foot
APEX = 8.95


def portico_steps(col):
    """The landing out to 2.6 m, then three treads 0.4 m deep, each 0.09 m lower, to 3.8 m."""
    stone = M.get("civ_stone")
    prof = [(0.0, 0.0), (3.8, 0.0), (3.8, 0.09), (3.4, 0.09), (3.4, 0.18), (3.0, 0.18), (3.0, 0.27), (2.6, 0.27), (2.6, LANDING), (0.0, LANDING)]
    out = [kit.prism("steps", prof, -0.5, 0.5, col, stone)]
    # A darker nosing along each tread's front edge.
    for x, z in ((2.6, LANDING), (3.0, 0.27), (3.4, 0.18), (3.8, 0.09)):
        out.append(kit.box("nosing", x - 0.05, x + 0.012, -0.5, 0.5, z - 0.03, z + 0.004, col, M.get("civ_trim")))
    return out


def portico_column(col):
    """A Tuscan column: a square plinth, a torus at the foot of the shaft, the shaft tapering a little
    to its neck, the echinus swelling out under a square abacus."""
    stone = M.get("civ_stone")
    out = [kit.box("plinth", -0.44, 0.44, -0.44, 0.44, LANDING, LANDING + 0.2, col, stone, bev=0.015)]
    z0 = LANDING + 0.2
    prof = [(z0, 0.0), (z0, 0.41), (z0 + 0.07, 0.44), (z0 + 0.14, 0.41), (z0 + 0.18, 0.35), (2.6, 0.35), (4.6, 0.33),
            (6.12, 0.29), (6.15, 0.32), (6.19, 0.30), (6.34, 0.40), (6.42, 0.44), (6.42, 0.0)]
    out.append(kit.lathe("shaft", prof, col, stone, n=20, axis='Z'))
    out.append(kit.box("abacus", -0.47, 0.47, -0.47, 0.47, 6.42, TOP, col, stone, bev=0.012))
    return out


def beam(name, a, b, x0, x1, t, col, mat):
    """A sloping member from (y, z) `a` to `b`, `t` deep vertically, from x0 out to x1: built of its
    corners, so it stays true when the piece is stretched across."""
    (ya, za), (yb, zb) = a, b
    v = [(x, y, z) for x in (x0, x1) for (y, z) in ((ya, za), (yb, zb), (yb, zb + t), (ya, za + t))]
    f = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return kit.recalc(kit.mesh(name, v, f, col, mat))


def portico_roof(col):
    """The entablature (architrave, frieze, a projecting cornice) on the columns, the pediment over it
    (a triangle of stone under raking cornices), and its leaded roof running back to the wall."""
    stone, trim, lead = M.get("civ_stone"), M.get("civ_trim"), M.get("civ_roof")
    out = [
        kit.box("architrave", 0.0, 2.62, -0.5, 0.5, TOP, TOP + 0.34, col, stone),
        kit.box("fascia", 2.6, 2.64, -0.5, 0.5, TOP + 0.3, TOP + 0.34, col, trim),
        kit.box("frieze", 0.0, 2.58, -0.5, 0.5, TOP + 0.34, EAVE - 0.18, col, stone),
        kit.box("cornice", 0.0, 2.82, -0.5, 0.5, EAVE - 0.18, EAVE, col, trim),
    ]
    # The pediment: a solid gable, its tympanum set in a little behind the raking cornices.
    v = [(0.0, -0.5, EAVE), (0.0, 0.5, EAVE), (0.0, 0.0, APEX), (2.66, -0.5, EAVE), (2.66, 0.5, EAVE), (2.66, 0.0, APEX)]
    f = [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (0, 3, 5, 2), (1, 2, 5, 4)]
    out.append(kit.recalc(kit.mesh("pediment", v, f, col, [stone, lead], face_mats=[0, 0, 0, 1, 1])))
    for s in (-1, 1):
        out.append(beam("raking", (s * 0.52, EAVE - 0.02), (0.0, APEX - 0.02), 0.0, 2.84, 0.2, col, trim))
    return out


MODELS = {"portico_steps": portico_steps, "portico_column": portico_column, "portico_roof": portico_roof}
