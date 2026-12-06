"""The packing plant (docs/ARTIST-3.md item 8; Worker B's ranching): the buildings, kept matter-of-fact.
It reads as any food plant: white insulated panels, a blue band, truck docks, rooftop refrigeration.
Neither is a walk-in. Each on the origin, Z up, front +X:
  packing_plant       the production hall, 36 (X) x 60 (Y), 10 m high, with a two-story office on its
                      front (+X) under BAYHAVEN PACKING CO. Eight shipping docks are on the +Y side.
                      The livestock receiving door is in the back (-X), under a canopy where the
                      unloading chute goes. Condensers, a mechanical penthouse and fans on the roof;
                      wall-pack lights (role lamp)
  packing_cold_store  the cold storage warehouse, 24 x 30, 12 m high, four docks on its front (+X),
                      condensers on the roof"""
import kit
import materials as M
import rural_materials as R
from parts import text

FACE_X = (1.5707963267948966, 0, 1.5707963267948966)
SKIRT, BAND = 1.2, 1.2          # the concrete skirt (dock height) and the blue band under the roof


def _fb(name, axis, plane, s, o0, o1, u0, u1, z0, z1, col, mat):
    """A box on a face: `axis` 'y' is the face X = plane running along Y, 'x' the face Y = plane;
    o0..o1 is the offset outward (side s), u0..u1 the extent along the face."""
    a, b = sorted((plane + s * o0, plane + s * o1))
    if axis == "y":
        return kit.box(name, a, b, u0, u1, z0, z1, col, mat)
    return kit.box(name, u0, u1, a, b, z0, z1, col, mat)


def _faces(x0, x1, y0, y1):
    """The four faces of a box in plan: (axis, plane, outward side, along from, along to)."""
    return [("y", x1, 1, y0, y1), ("y", x0, -1, y0, y1), ("x", y1, 1, x0, x1), ("x", y0, -1, x0, x1)]


def _clad(out, col, x0, x1, y0, y1, h, every=3.0, avoid=None):
    """A panel-clad block: white body, concrete skirt, blue band, panel seams every `every` m on each
    face except over the intervals in `avoid` {face index: [(u0, u1)]}."""
    out.append(kit.box("body", x0, x1, y0, y1, 0.0, h, col, R.get("ru_pp_panel")))
    seam, conc, band = R.get("ru_pp_seam"), M.get("st_concrete"), R.get("ru_pp_band")
    for i, (axis, plane, s, a, b) in enumerate(_faces(x0, x1, y0, y1)):
        out.append(_fb("skirt", axis, plane, s, 0.0, 0.05, a - 0.05, b + 0.05, 0.0, SKIRT, col, conc))
        out.append(_fb("band", axis, plane, s, 0.0, 0.05, a - 0.05, b + 0.05, h - BAND, h, col, band))
        n = round((b - a) / every)
        for k in range(1, n):
            u = a + k * (b - a) / n
            if any(c0 - 0.1 < u < c1 + 0.1 for c0, c1 in (avoid or {}).get(i, ())):
                continue
            out.append(_fb("seam", axis, plane, s, 0.0, 0.03, u - 0.04, u + 0.04, SKIRT, h - BAND, col, seam))


def _dock(out, col, axis, plane, s, u):
    """A truck dock on a face, centered at `u` along it: a roll-up door from dock height, the black
    shelter round it, two bumpers, a lamp over it."""
    dark, seal = R.get("ru_pr_dark"), R.get("ru_pp_seal")
    out.append(_fb("dock_door", axis, plane, s, 0.0, 0.06, u - 1.5, u + 1.5, SKIRT, SKIRT + 3.0, col, R.get("ru_pp_door")))
    for c0, c1 in ((u - 1.9, u - 1.5), (u + 1.5, u + 1.9)):
        out.append(_fb("shelter", axis, plane, s, 0.0, 0.6, c0, c1, SKIRT - 0.2, SKIRT + 3.5, col, seal))
    out.append(_fb("shelter", axis, plane, s, 0.0, 0.6, u - 1.9, u + 1.9, SKIRT + 3.0, SKIRT + 3.5, col, seal))
    for c in (u - 1.2, u + 1.2):
        out.append(_fb("bumper", axis, plane, s, 0.0, 0.15, c - 0.15, c + 0.15, SKIRT - 0.4, SKIRT, col, dark))
    out.append(_fb("dock_lamp", axis, plane, s, 0.0, 0.2, u - 0.15, u + 0.15, SKIRT + 3.8, SKIRT + 4.0, col, R.get("ru_lamp")))


def _door(out, col, axis, plane, s, u, w=1.0, h=2.2):
    """A steel personnel door, a lamp over it."""
    out.append(_fb("door", axis, plane, s, 0.0, 0.06, u - w / 2, u + w / 2, 0.0, h, col, R.get("ru_pr_steel")))
    out.append(_fb("door_lamp", axis, plane, s, 0.0, 0.2, u - 0.15, u + 0.15, h + 0.4, h + 0.6, col, R.get("ru_lamp")))


def _roof(out, col, x0, x1, y0, y1, h, parapet=0.8):
    """The membrane deck, a parapet in the panel white, its metal coping."""
    out.append(kit.box("deck", x0 + 0.2, x1 - 0.2, y0 + 0.2, y1 - 0.2, h, h + 0.05, col, R.get("ru_pp_roof")))
    panel, seam = R.get("ru_pp_panel"), R.get("ru_pp_seam")
    for axis, plane, s, a, b in _faces(x0, x1, y0, y1):
        out.append(_fb("parapet", axis, plane, -s, 0.0, 0.25, a, b, h, h + parapet, col, panel))
        out.append(_fb("coping", axis, plane, -s, -0.05, 0.3, a - 0.05, b + 0.05, h + parapet, h + parapet + 0.08, col, seam))


def _condenser(out, col, x, y, z, along="y"):
    """An evaporative condenser: a stainless box 6 x 3, 3.5 high, two fans on top."""
    hx, hy = (1.5, 3.0) if along == "y" else (3.0, 1.5)
    stain, dark = R.get("ru_pr_stain"), R.get("ru_pr_dark")
    out.append(kit.box("condenser", x - hx, x + hx, y - hy, y + hy, z, z + 3.5, col, stain))
    for k in (-1, 1):
        fx, fy = (x, y + k * 1.5) if along == "y" else (x + k * 1.5, y)
        out.append(kit.lathe("fan", [(0.0, 1.2), (0.4, 1.2)], col, dark, n=10, axis="Z", at=(fx, fy, z + 3.5), smooth=False))


def _fan(out, col, x, y, z):
    """A roof exhaust fan: a curb and a squat hood."""
    out.append(kit.box("fan_curb", x - 0.7, x + 0.7, y - 0.7, y + 0.7, z, z + 0.4, col, R.get("ru_pp_seam")))
    out.append(kit.lathe("fan_hood", [(0.4, 0.75), (0.9, 0.75), (1.1, 0.3)], col, R.get("ru_pr_stain"), n=8, axis="Z", at=(x, y, z), smooth=False))


def packing_plant(col):
    out = []
    X0, X1, Y0, Y1, H = -20.0, 16.0, -30.0, 30.0, 10.0
    docks = [-16.0 + 4.0 * k for k in range(8)]
    # faces: 0 front (+X, the office covers Y -16..6), 1 back (-X), 2 +Y (docks), 3 -Y
    avoid = {0: [(-16.5, 6.5), (-24.5, -23.5)], 1: [(-21.6, -18.4), (9.5, 10.5)], 2: [(u - 1.9, u + 1.9) for u in docks],
             3: [(-0.5, 0.5)]}
    _clad(out, col, X0, X1, Y0, Y1, H, avoid=avoid)
    for u in docks:
        _dock(out, col, "x", Y1, 1, u)
    _door(out, col, "y", X1, 1, -24.0)
    _door(out, col, "y", X0, -1, 10.0)
    _door(out, col, "x", Y0, -1, 0.0)
    # Livestock receiving at the back: a wide door at ground level under a canopy on posts.
    out.append(_fb("receiving_door", "y", X0, -1, 0.0, 0.06, -21.5, -18.5, 0.0, 3.2, col, R.get("ru_pp_door")))
    out.append(kit.box("canopy", X0 - 7.0, X0, -26.0, -14.0, 4.4, 4.6, col, R.get("ru_pp_band")))
    for y in (-26.0, -14.0):
        out.append(kit.box("canopy_post", X0 - 6.9, X0 - 6.7, y + 0.1, y + 0.3, 0.0, 4.4, col, R.get("ru_pr_steel")))
    # Wall-pack lights and louvers high on the long walls.
    for u in (-8.0, 4.0, 18.0):
        out.append(_fb("wall_lamp", "y", X0, -1, 0.0, 0.25, u - 0.2, u + 0.2, 6.0, 6.3, col, R.get("ru_lamp")))
    for u in (-14.0, -2.0, 10.0):
        out.append(_fb("louver", "x", Y0, -1, 0.0, 0.05, u - 1.2, u + 1.2, 6.2, 7.6, col, R.get("ru_pr_dark")))
    # The office: two stories of tan block across the front, ribbon windows, an entrance canopy.
    OX0, OX1, OY0, OY1, OH = X1, 25.0, -16.0, 6.0, 8.0
    out.append(kit.box("office", OX0, OX1, OY0, OY1, 0.0, OH, col, R.get("ru_pr_tan")))
    pane, dark = R.get("ru_pr_pane"), R.get("ru_pr_dark")
    front, _, side_p, side_m = _faces(OX0, OX1, OY0, OY1)
    for z0, z1 in ((1.0, 2.6), (4.4, 6.0)):
        runs = [(side_p, OX0 + 0.8, OX1 - 0.6), (side_m, OX0 + 0.8, OX1 - 0.6)]
        if z0 < 3.0:   # the ground floor's front ribbon breaks for the entrance
            runs += [(front, OY0 + 0.6, -7.5), (front, -2.5, OY1 - 0.6)]
        else:
            runs += [(front, OY0 + 0.6, OY1 - 0.6)]
        for (axis, plane, s, _a, _b), a, b in runs:
            out.append(_fb("ribbon", axis, plane, s, 0.0, 0.03, a, b, z0, z1, col, pane))
            n = max(1, round((b - a) / 1.5))
            for k in range(n + 1):
                u = a + k * (b - a) / n
                out.append(_fb("mullion", axis, plane, s, 0.0, 0.06, u - 0.04, u + 0.04, z0, z1, col, dark))
    out.append(kit.box("office_cap", OX0, OX1 + 0.1, OY0 - 0.1, OY1 + 0.1, OH, OH + 0.5, col, R.get("ru_pr_gray")))
    out.append(kit.box("office_roof", OX0, OX1 - 0.2, OY0 + 0.2, OY1 - 0.2, OH + 0.05, OH + 0.3, col, R.get("ru_pr_roof")))
    # The name in white on a blue fascia: the front faces the road, often in shade, so it needs the contrast.
    out.append(_fb("fascia", "y", OX1, 1, 0.0, 0.05, OY0 - 0.05, OY1 + 0.05, 6.4, 7.8, col, R.get("ru_pp_band")))
    out.append(text("sign", "BAYHAVEN PACKING CO.", 0.75, (OX1 + 0.06, -5.0, 7.1), FACE_X, col, "ru_pp_panel", depth=0.05))
    out.append(_fb("entry", "y", OX1, 1, 0.0, 0.05, -6.0, -4.0, 0.0, 2.6, col, R.get("ru_glass")))
    out.append(kit.box("entry_canopy", OX1, OX1 + 3.0, -7.5, -2.5, 3.0, 3.25, col, R.get("ru_pp_band")))
    for y in (-7.3, -2.7):
        out.append(kit.box("entry_post", OX1 + 2.7, OX1 + 2.9, y - 0.1, y + 0.1, 0.0, 3.0, col, R.get("ru_pr_steel")))
    out.append(kit.box("entry_lamp", OX1 + 1.3, OX1 + 1.7, -5.2, -4.8, 2.95, 3.0, col, R.get("ru_lamp")))
    # The roof: deck and parapet, three condensers, the mechanical penthouse, exhaust fans, a pipe run.
    _roof(out, col, X0, X1, Y0, Y1, H)
    for y in (-18.0, -8.0, 2.0):
        _condenser(out, col, -14.0, y, H)
    out.append(kit.box("penthouse", -4.0, 6.0, -26.0, -18.0, H, H + 3.5, col, R.get("ru_pp_panel")))
    out.append(kit.box("penthouse_band", -4.05, 6.05, -26.05, -17.95, H + 3.0, H + 3.5, col, R.get("ru_pp_band")))
    out.append(kit.box("penthouse_roof", -4.1, 6.1, -26.1, -17.9, H + 3.5, H + 3.6, col, R.get("ru_pp_roof")))
    for x, y in ((0.0, 0.0), (0.0, 14.0), (8.0, 7.0), (8.0, 21.0), (-6.0, 22.0)):
        _fan(out, col, x, y, H)
    steel = R.get("ru_pr_steel")
    for d in (-0.25, 0.25):
        run = [(-4.0, -22.0 + d, H + 0.6), (-12.2 + d, -22.0 + d, H + 0.6), (-12.2 + d, 5.0, H + 0.6)]
        out.append(kit.tube("pipe", run, 0.12, col, steel, n=6, caps=False))
    for y in (-19.0, -12.0, -5.0, 2.0):
        out.append(kit.box("pipe_stand", -12.6, -11.8, y - 0.05, y + 0.05, H, H + 0.45, col, steel))
    out.append(kit.box("pipe_stand", -8.05, -7.95, -22.4, -21.6, H, H + 0.45, col, steel))
    return out


def packing_cold_store(col):
    out = []
    X0, X1, Y0, Y1, H = -12.0, 12.0, -15.0, 15.0, 12.0
    docks = [-9.0, -3.0, 3.0, 9.0]
    _clad(out, col, X0, X1, Y0, Y1, H, avoid={0: [(u - 1.9, u + 1.9) for u in docks], 2: [(-0.5, 0.5)]})
    for u in docks:
        _dock(out, col, "y", X1, 1, u)
    _door(out, col, "x", Y1, 1, 0.0)
    out.append(_fb("sign_band", "y", X1, 1, 0.05, 0.08, -8.0, 8.0, H - BAND + 0.15, H - 0.15, col, R.get("ru_pp_panel")))
    out.append(text("sign", "COLD STORAGE", 0.7, (X1 + 0.09, 0.0, H - BAND / 2), FACE_X, col, "ru_pp_band", depth=0.04))
    _roof(out, col, X0, X1, Y0, Y1, H)
    _condenser(out, col, -5.0, -6.0, H)
    _condenser(out, col, -5.0, 6.0, H)
    _fan(out, col, 5.0, 0.0, H)
    return out


MODELS = {"packing_plant": packing_plant, "packing_cold_store": packing_cold_store}
