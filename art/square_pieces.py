"""A town square's set pieces (park.py builds them in the `park` set; render/parkView.ts stands them
where world/squareLayout.ts puts them):
  square_memorial  a war memorial: granite steps, a die with bronze panels, an obelisk
  square_statue    the founder in bronze on a moulded granite pedestal
  bandstand        a Victorian bandstand, built 4 m to its corners and scaled to the plan's round
  square_clock     a cast-iron post clock with four enamel faces
Each stands on the origin, Z up, its front toward +X (the bandstand's open side and steps, the
statue's gaze, the memorial's wreath)."""
import math

import kit
import materials as M


def ball(name, c, r, col, mat, n=10, squash=1.0):
    prof = [(-r * squash * math.cos(math.pi * k / 6), r * math.sin(math.pi * k / 6)) for k in range(7)]
    return kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c)


def steps(col, mat, widths, rise):
    """Square steps, widest first, each `rise` high: the top of the last one is len(widths) * rise."""
    return [kit.box("step", -hw, hw, -hw, hw, k * rise, (k + 1) * rise, col, mat, bev=0.02) for k, hw in enumerate(widths)]


def square_memorial(col):
    """A war memorial 6.4 m high: three granite steps, a plinth, a die with a bronze panel of names
    on each face, a moulded cornice, and a tapering obelisk to a point with a bronze laurel wreath
    hung on its front."""
    g, b = M.get("sq_granite"), M.get("sq_bronze")
    out = steps(col, g, (1.8, 1.5, 1.22), 0.18)
    out.append(kit.box("plinth", -0.98, 0.98, -0.98, 0.98, 0.54, 0.7, col, g, bev=0.02))
    out.append(kit.box("die", -0.85, 0.85, -0.85, 0.85, 0.7, 2.0, col, g, bev=0.015))
    for q in range(4):
        p = kit.box("panel", 0.85, 0.872, -0.55, 0.55, 0.95, 1.75, col, b, bev=0.006)
        kit.place(p, rot=(0, 0, q * math.pi / 2))
        out.append(p)
        rim = kit.box("panel_rim", 0.85, 0.89, -0.6, 0.6, 1.75, 1.8, col, g)
        kit.place(rim, rot=(0, 0, q * math.pi / 2))
        out.append(rim)
    out.append(kit.box("cornice", -1.0, 1.0, -1.0, 1.0, 2.0, 2.14, col, g, bev=0.02))
    out.append(kit.box("blocking", -0.78, 0.78, -0.78, 0.78, 2.14, 2.3, col, g, bev=0.01))
    # The obelisk: four faces (a lathe of four, turned square to the axes), half 0.58 m at its foot.
    s2 = math.sqrt(2)
    ob = kit.lathe("obelisk", [(2.3, 0.58 * s2), (5.9, 0.36 * s2), (6.4, 0.0)], col, g, n=4, axis='Z', smooth=False)
    kit.place(ob, rot=(0, 0, math.pi / 4))
    out.append(ob)
    # The wreath: a ring of laurel, leaves round it, tied with a ribbon hanging below.
    wz, wx, wr = 2.95, 0.58 - (2.95 - 2.3) * (0.22 / 3.6) + 0.05, 0.24
    ring = [(wx, wr * math.cos(2 * math.pi * k / 24), wz + wr * math.sin(2 * math.pi * k / 24)) for k in range(25)]
    out.append(kit.tube("wreath", ring, 0.04, col, b, n=6, caps=False))
    for k in range(16):
        a = 2 * math.pi * k / 16
        out.append(ball("leaf", (wx + 0.02, (wr + 0.03 * (-1) ** k) * math.cos(a), wz + (wr + 0.03 * (-1) ** k) * math.sin(a)), 0.05, col, b, n=5, squash=0.6))
    for s in (-1, 1):
        out.append(kit.tube("ribbon", [(wx, 0.0, wz - wr), (wx + 0.01, s * 0.06, wz - wr - 0.18), (wx + 0.01, s * 0.09, wz - wr - 0.32)], 0.02, col, b, n=4))
    return out


def square_statue(col):
    """The city's founder in bronze, about 2.2 m tall, on a granite pedestal 2.5 m high: two steps,
    a base moulding, the pedestal with a bronze plaque on its front, a cornice; he stands in a frock
    coat, right arm out over the square, a rolled charter in his left hand."""
    g, b = M.get("sq_granite"), M.get("sq_bronze")
    out = steps(col, g, (1.5, 1.22), 0.18)
    out.append(kit.box("base", -0.84, 0.84, -0.84, 0.84, 0.36, 0.54, col, g, bev=0.03))
    out.append(kit.box("pedestal", -0.68, 0.68, -0.68, 0.68, 0.54, 2.2, col, g, bev=0.015))
    out.append(kit.box("plaque", 0.68, 0.7, -0.38, 0.38, 1.05, 1.65, col, b, bev=0.005))
    out.append(kit.box("cornice", -0.82, 0.82, -0.82, 0.82, 2.2, 2.36, col, g, bev=0.03))
    out.append(kit.box("top", -0.72, 0.72, -0.72, 0.72, 2.36, 2.44, col, g, bev=0.01))
    out.append(kit.box("slab", -0.42, 0.42, -0.4, 0.4, 2.44, 2.52, col, b, bev=0.02))
    f = 2.52
    # Legs and shoes, the left a little forward.
    for y, fwd in ((0.13, 0.08), (-0.13, -0.02)):
        out.append(kit.tube("leg", [(fwd, y, f + 0.08), (fwd * 0.5, y * 0.95, f + 0.55), (0.0, y * 0.9, f + 1.0)], 0.095, col, b, n=8))
        out.append(kit.box("shoe", fwd - 0.1, fwd + 0.2, y - 0.07, y + 0.07, f, f + 0.1, col, b, bev=0.03))
    # The frock coat: skirts to the knee, then the body, buttoned, to the shoulders.
    skirt = kit.lathe("skirt", [(f + 0.52, 0.34), (f + 0.8, 0.3), (f + 1.1, 0.25)], col, b, n=14, axis='Z', caps=False)
    skirt.scale = (0.78, 1.0, 1.0)
    out.append(skirt)
    body = kit.lathe("body", [(f + 1.05, 0.25), (f + 1.4, 0.28), (f + 1.62, 0.31), (f + 1.74, 0.28), (f + 1.8, 0.14), (f + 1.8, 0.0)], col, b, n=14, axis='Z')
    body.scale = (0.7, 1.0, 1.0)
    out.append(body)
    out.append(kit.tube("collar", [(0.0, 0.0, f + 1.76), (0.0, 0.0, f + 1.86)], 0.085, col, b, n=10))
    out.append(ball("head", (0.02, 0.0, f + 2.0), 0.13, col, b))
    out.append(ball("hair", (-0.02, 0.0, f + 2.06), 0.12, col, b, n=10, squash=0.7))
    # Right arm out over the square, the hand open; the left down, holding the charter.
    out.append(kit.tube("arm_r", [(0.0, -0.3, f + 1.68), (0.22, -0.4, f + 1.6), (0.55, -0.46, f + 1.74)], 0.07, col, b, n=8))
    out.append(ball("hand_r", (0.62, -0.47, f + 1.76), 0.06, col, b, n=8, squash=0.6))
    out.append(kit.tube("arm_l", [(0.0, 0.3, f + 1.68), (0.06, 0.35, f + 1.32), (0.18, 0.31, f + 1.12)], 0.07, col, b, n=8))
    out.append(ball("hand_l", (0.2, 0.3, f + 1.08), 0.06, col, b, n=8))
    out.append(kit.tube("charter", [(0.2, 0.18, f + 1.08), (0.2, 0.44, f + 1.06)], 0.045, col, b, n=8))
    return out


def bandstand(col):
    """A Victorian bandstand, 4 m to its corners: an octagonal brick plinth 0.9 m up with a granite
    coping and three steps up on its open front (+X), a boarded floor, eight slim cream-painted
    iron columns joined by arched lace brackets, a railing round the other seven sides, and an ogee
    roof in verdigris copper to a finial."""
    brick, g, iron, roof, boards = M.get("zoo_brick"), M.get("sq_granite"), M.get("sq_cream"), M.get("sq_roof"), M.get("sq_boards")
    R, turn = 4.0, (0, 0, math.pi / 8)
    def octo(name, prof, mat, caps=True):
        ob = kit.lathe(name, prof, col, mat, n=8, axis='Z', caps=caps, smooth=False)
        return kit.place(ob, rot=turn)
    out = [octo("plinth", [(0.0, R), (0.8, R), (0.8, 0.0)], brick)]
    out.append(octo("coping", [(0.8, R + 0.08), (0.9, R + 0.08), (0.9, 0.0)], g))
    out.append(octo("floor", [(0.9, R - 0.12), (0.93, R - 0.12), (0.93, 0.0)], boards))
    face = R * math.cos(math.pi / 8)
    for s in (1, 2, 3):
        out.append(kit.box("step", face - 0.2, face + 0.08 + 0.32 * s, -1.0, 1.0, 0.0, 0.9 - 0.225 * s, col, g, bev=0.015))
    # The columns, in at the corners, and the arched brackets between their heads.
    cr, top = R * 0.92, 3.55
    cols = [(cr * math.cos(math.pi / 8 + k * math.pi / 4), cr * math.sin(math.pi / 8 + k * math.pi / 4)) for k in range(8)]
    for x, y in cols:
        out.append(kit.lathe("column_base", [(0.93, 0.11), (1.15, 0.09), (1.2, 0.06)], col, iron, n=8, axis='Z', at=(x, y, 0)))
        out.append(kit.lathe("column", [(1.2, 0.055), (top - 0.1, 0.05), (top - 0.04, 0.09), (top, 0.09), (top, 0.0)], col, iron, n=8, axis='Z', at=(x, y, 0)))
    for k in range(8):
        (x0, y0), (x1, y1) = cols[k], cols[(k + 1) % 8]
        arch = [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, top - 0.5 + 0.42 * math.sin(math.pi * t)) for t in (i / 10 for i in range(11))]
        out.append(kit.tube("bracket", arch, 0.022, col, iron, n=4))
        out.append(kit.tube("lintel", [(x0, y0, top - 0.05), (x1, y1, top - 0.05)], 0.035, col, iron, n=4))
        # A railing on every side but the front (between the columns either side of +X).
        if k == 7:
            continue
        for z in (1.05, 1.95):
            out.append(kit.tube("rail", [(x0, y0, z), (x1, y1, z)], 0.025, col, iron, n=6))
        for i in range(1, 11):
            t = i / 11
            out.append(kit.tube("baluster", [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 1.05), (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 1.95)], 0.012, col, iron, n=4, caps=False))
    # The roof: an eaves beam round the column heads, the ogee sweep, the finial.
    out.append(octo("eaves", [(top - 0.02, R - 0.18), (top - 0.02, R + 0.12), (top + 0.16, R + 0.12), (top + 0.16, R - 0.18), (top - 0.02, R - 0.18)], iron, caps=False))
    out.append(octo("ceiling", [(top - 0.01, R - 0.17), (top - 0.01, 0.0)], boards))
    out.append(octo("roof", [(top + 0.16, R + 0.38), (top + 0.24, R + 0.3), (top + 0.7, R * 0.78), (top + 1.3, R * 0.48), (top + 1.8, R * 0.24), (top + 2.1, 0.16), (top + 2.15, 0.0)], roof))
    out.append(kit.lathe("finial", [(top + 2.1, 0.1), (top + 2.4, 0.05), (top + 2.48, 0.11), (top + 2.56, 0.05), (top + 2.75, 0.0)], col, iron, n=8, axis='Z'))
    return out


def square_clock(col):
    """A cast-iron post clock 4.45 m tall: a stepped base, a slim post banded twice, a capital, a
    square case with an enamel face on each side (brass bezels, hands at ten past ten) under a domed
    cap and finial."""
    iron, face, hand, brass = M.get("pk_iron"), M.get("sq_face"), M.get("sq_hand"), M.get("brass")
    out = [kit.lathe("base", [(0.0, 0.34), (0.12, 0.34), (0.16, 0.28), (0.5, 0.22), (0.58, 0.16), (0.62, 0.12), (0.62, 0.0)], col, iron, n=12, axis='Z')]
    out.append(kit.lathe("post", [(0.6, 0.11), (2.9, 0.085), (2.95, 0.15), (3.05, 0.2), (3.05, 0.0)], col, iron, n=12, axis='Z'))
    for z in (1.2, 2.5):
        out.append(kit.lathe("band", [(z - 0.04, 0.0), (z - 0.04, 0.125), (z + 0.04, 0.125), (z + 0.04, 0.0)], col, iron, n=12, axis='Z'))
    out.append(kit.box("case", -0.36, 0.36, -0.36, 0.36, 3.05, 3.85, col, iron, bev=0.03))
    zc = 3.45
    for q in range(4):
        parts = [kit.lathe("face", [(0.355, 0.3), (0.375, 0.3), (0.375, 0.0)], col, face, n=24, axis='X', at=(0, 0, zc))]
        ring = [(0.38, 0.31 * math.cos(2 * math.pi * k / 24), zc + 0.31 * math.sin(2 * math.pi * k / 24)) for k in range(25)]
        parts.append(kit.tube("bezel", ring, 0.02, col, brass, n=4, caps=False))
        # Seen from +X, right is +Y: the hour hand to ten, the minute hand to two.
        for length, s in ((0.17, -1), (0.25, 1)):
            parts.append(kit.tube("hand", [(0.385, 0.0, zc), (0.385, s * length * math.sin(math.pi / 3), zc + length * 0.5)], 0.012, col, hand, n=4))
        for p in parts:
            kit.place(p, rot=(0, 0, q * math.pi / 2))
        out += parts
    out.append(kit.lathe("cap", [(3.85, 0.44), (3.92, 0.44), (4.05, 0.3), (4.15, 0.12), (4.2, 0.0)], col, iron, n=12, axis='Z'))
    out.append(kit.lathe("finial", [(4.18, 0.045), (4.35, 0.02), (4.38, 0.05), (4.45, 0.0)], col, iron, n=8, axis='Z'))
    return out


MODELS = {"square_memorial": square_memorial, "square_statue": square_statue, "bandstand": bandstand, "square_clock": square_clock}
