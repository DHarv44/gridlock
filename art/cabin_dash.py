"""A cabin's dash by its kind (the pack's VehicleSpec.dash, via specs/game.json), fitted by cabin.py's
`Fit`. The dash's body is the coarse cabin (`cabin`: drawn in cars near you too); the rest is the
detail you see from the seat (`interior`): air vents, the center stack and its head unit, the
glovebox, and each kind's own touches.

  economy   a small head unit with two knobs, round vents, a plain glovebox
  standard  a wide screen in the stack, slatted vents, a glovebox with a handle
  sport     three round vents, the stack turned toward the driver, a small screen
  hyper     a slim dash, a tablet screen standing on it, slot vents
  luxury    a wide screen and an analog clock over it, chrome-framed vents (its wood strip is a prop)
  classic   a radio with push buttons and chrome knobs, slot vents (its chrome strip is a prop)
  utility, fleet, trucker, transit: the working dashes of pickups, vans, trucks and the bus
            (cabin_dash_work.py)
Kinds not listed are built as `standard`.

Blender frame: x forward, y to the left (the driver's side), z up. The dash's face is toward the
seats (-x); `f.lip_x` is its rearmost edge, under the crest.
"""
import math

import cabin_dash_work as W
import kit
import materials as M

VENTS = {"economy": "round", "standard": "slat", "sport": "round", "hyper": "slot", "luxury": "slat", "classic": "slot",
         "utility": "square", "fleet": "round", "trucker": "round", "transit": "slot"}


def body(f):
    """Across the cabin: a crest under the windshield, a rounded lip toward you, the lower face
    receding to the footwells."""
    col, d = f.car.col, f.c["dash"]
    xc, dx, xk, base, lip = f.xc, f.dx, f.xk, f.base, d["lip"]
    poly = [(xc + 0.02, f.top), (xk, f.crest), (xc - dx * 0.92, base - 0.02), (xc - dx, base - lip * 0.6),
            (xc - dx * 0.9, base - lip), (xk, f.low), (xc + 0.02, f.low - 0.04)]
    out = [kit.prism("dash", poly, -f.inner, f.inner, col, M.get(d["mat"]), bev=0.012)]
    out.append(kit.prism("dash_top", [(xc + 0.02, f.top + 0.002), (xk, f.crest + 0.004), (xc - dx * 0.8, base + d["crest"] * 0.4),
                                      (xc + 0.02, f.top - 0.004)], -f.inner, f.inner, col, M.get(d.get("top", d["mat"]))))
    return out


def detail(f, kind):
    kind = kind if kind in VENTS else "standard"
    out = _vents(f, kind) + _stack(f, kind) + _glovebox(f, kind)
    return out + W.extras(f, kind) if kind in W.KINDS else out


def _face_x(f, z):
    """Where the dash's face is at height z, on its lip (just proud of it, toward the seats)."""
    d = f.c["dash"]
    zl = f.base - d["lip"] * 0.6
    if z >= zl:  # the upper lip: from the crest's edge out to the lip's point
        t = (z - zl) / max(0.01, (f.base - 0.02) - zl)
        return f.xc - f.dx + f.dx * 0.08 * t - 0.004
    t = (zl - z) / max(0.01, zl - (f.base - d["lip"]))
    return f.xc - f.dx + f.dx * 0.1 * t - 0.004


def _vents(f, kind):
    """Two vents either side of the stack and one at each end of the dash, set into the lip."""
    col, style = f.car.col, VENTS[kind]
    d = f.c["dash"]
    zc = f.base - d["lip"] * 0.45
    h = min(0.075, d["lip"] * 0.55)
    ey = f.eye[1]
    ys = [0.17, -0.17, f.inner - 0.11, -(f.inner - 0.11)] if kind != "sport" else [0.12, 0.0, -0.12, f.inner - 0.11, -(f.inner - 0.11)]
    # Keep clear of the cluster's hood in front of the driver.
    ys = [y for y in ys if abs(y - ey) > 0.24 or abs(y) < 0.05 or abs(y) > f.inner - 0.2]
    if kind == "trucker":  # its switch wing is there, right of the wheel (cabin_dash_work.py)
        ys = [y for y in ys if not 0 < y < ey]
    out = []
    for y in ys:
        x = _face_x(f, zc)
        if style == "round":
            # A flat bezel ring standing 8 mm proud of the lip, the dark face set back inside it,
            # one slat across in the dash's own color so it reads.
            r = h * 0.55
            out.append(kit.lathe("vent", [(0.0, r), (0.0, r + 0.012), (0.008, r + 0.012), (0.008, r)], col, M.get("trim"), n=14, axis='X',
                                 at=(x - 0.008, y, zc), caps=False, smooth=False))
            out.append(kit.lathe("vent_back", [(0.0, r), (0.002, r)], col, M.get("head_unit"), n=14, axis='X', at=(x - 0.002, y, zc), smooth=False))
            out.append(kit.box("vent_slat", x - 0.007, x - 0.002, y - r * 0.9, y + r * 0.9, zc - 0.006, zc + 0.006, col, M.get(f.c["dash"]["mat"])))
        else:
            w = {"slat": 0.16, "square": 0.11}.get(style, 0.2)
            hh = h * 0.45 if style == "slot" else h
            frame = M.get("chrome") if kind == "luxury" else M.get("trim")
            out.append(kit.box("vent", x - 0.01, x, y - w / 2, y + w / 2, zc - hh / 2, zc + hh / 2, col, frame))
            out.append(kit.box("vent_back", x - 0.002, x + 0.002, y - w / 2 + 0.012, y + w / 2 - 0.012, zc - hh / 2 + 0.01, zc + hh / 2 - 0.01, col, M.get("head_unit")))
            for k in range(1 if style == "slot" else 3):
                z = zc if style == "slot" else zc + (k - 1) * hh * 0.28
                out.append(kit.box("vent_slat", x - 0.014, x - 0.004, y - w / 2 + 0.01, y + w / 2 - 0.01, z - 0.003, z + 0.003, col, M.get("cabin_dark")))
    return out


def _stack(f, kind):
    """The center stack under the lip down to the console: a panel facing the seats with the head
    unit in it, and the kind's own controls."""
    col, d = f.car.col, f.c["dash"]
    top = f.base - d["lip"] - 0.005
    bottom = max(f.low + 0.04, top - 0.3)
    x0 = f.xc - f.dx * 0.9
    out = [kit.box("stack", x0 - 0.02, x0 + 0.12, -0.13, 0.13, bottom, top, col, M.get(d["mat"]), bev=0.008)]
    face = stack_face(f)
    mid = (top + bottom) / 2

    def screen(w, h, z):
        return head_unit(f, w, h, z)

    def knob(y, z, mat="trim", r=0.016, lit=False):
        return dial_knob(f, y, z, mat, r, lit)

    if kind == "economy":
        out += screen(0.14, 0.05, top - 0.06) + knob(-0.1, top - 0.06) + knob(0.1, top - 0.06)
    elif kind == "sport":
        # A small screen high in the stack, two knobs and a starter button under it.
        out += screen(0.13, 0.07, top - 0.06) + knob(-0.06, mid - 0.03) + knob(0.06, mid - 0.03)
        out.append(kit.lathe("start", [(0.0, 0.016), (0.012, 0.016), (0.012, 0.0)], col, M.get("red"), n=10, axis="X", smooth=False, at=(face - 0.012, 0.0, mid - 0.03)))
    elif kind == "hyper":
        # A tablet on a stem above the dash's crest, kept under the windshield's line.
        hx = f.xk - 0.06
        zt = min(f.glass_z(hx) - 0.03, f.crest + 0.17)
        out += [kit.box("tablet", hx - 0.02, hx, -0.15, 0.15, zt - 0.14, zt, col, M.get("trim"), bev=0.006),
                kit.box("head_unit", hx - 0.022, hx - 0.019, -0.14, 0.14, zt - 0.13, zt - 0.01, col, M.get("radio_screen")),
                kit.box("tablet_stem", hx - 0.005, hx + 0.03, -0.02, 0.02, f.crest - 0.01, zt - 0.1, col, M.get("trim"))]
        out += knob(0.0, mid, "chrome", 0.022)
    elif kind == "luxury":
        out += screen(0.22, 0.09, top - 0.075)
        out.append(kit.lathe("clock", [(0.0, 0.032), (0.008, 0.032), (0.01, 0.026), (0.01, 0.0)], col, M.get("chrome"), n=16, axis="X", smooth=False,
                             at=(f.xc - f.dx - 0.012, 0.0, f.base - d["lip"] * 0.45)))
        out.append(kit.box("clock_face", f.xc - f.dx - 0.024, f.xc - f.dx - 0.02, -0.024, 0.024, f.base - d["lip"] * 0.45 - 0.024, f.base - d["lip"] * 0.45 + 0.024,
                           col, M.get("backlit")))
        out += knob(-0.08, mid - 0.06, "chrome") + knob(0.08, mid - 0.06, "chrome")
    elif kind == "classic":
        # The radio's dial is its screen: the game draws the band and the needle on the station.
        z = top - 0.06
        out.append(kit.box("radio", face - 0.01, face, -0.11, 0.11, z - 0.03, z + 0.03, col, M.get("chrome"), bev=0.004))
        out.append(kit.box("radio_dial", face - 0.012, face - 0.009, -0.06, 0.06, z - 0.005, z + 0.02, col, M.get("radio_screen")))
        for k in range(5):
            y = -0.06 + k * 0.03
            out.append(kit.box("radio_button", face - 0.022, face - 0.01, y - 0.009, y + 0.009, z - 0.026, z - 0.012, col, M.get("cabin_dark")))
        out += knob(-0.09, z, "chrome", 0.014) + knob(0.09, z, "chrome", 0.014)
    elif kind in W.KINDS:
        out += W.stack(f, kind, top, bottom)
    else:  # standard
        # The screen as tall as the stack leaves room for, the row of buttons under it.
        h = max(0.05, min(0.1, top - bottom - 0.09))
        zs = top - 0.022 - h / 2
        zb = zs - h / 2 - 0.034
        out += screen(0.2, h, zs)
        for k in range(4):
            y = -0.075 + k * 0.05
            out.append(kit.box("button", face - 0.014, face, y - 0.018, y + 0.018, zb - 0.01, zb + 0.01, col, M.get("trim")))
            out.append(kit.box("button_mark", face - 0.016, face - 0.014, y - 0.008, y + 0.008, zb - 0.0025, zb + 0.0025, col, M.get("backlit")))
    # The climate controls lower down, their pointers lit: not on the classic's or the hyper's, nor a
    # truck's or the bus's (their stacks are full of switches).
    if kind not in ("classic", "hyper", "trucker", "transit") and mid - 0.08 > bottom + 0.03:
        for y in (-0.07, 0.0, 0.07):
            out += knob(y, bottom + 0.05, r=0.02, lit=True)
    return out


def stack_face(f):
    """The center stack's face (toward the seats)."""
    return f.xc - f.dx * 0.9 - 0.021


def head_unit(f, w, h, z, y=0.0):
    """A head unit's screen in its bezel on the stack's face: the station on air shows on it."""
    col, face = f.car.col, stack_face(f)
    return [kit.box("head_bezel", face - 0.012, face, y - w / 2 - 0.012, y + w / 2 + 0.012, z - h / 2 - 0.012, z + h / 2 + 0.012, col, M.get("trim"), bev=0.004),
            kit.box("head_unit", face - 0.014, face - 0.011, y - w / 2, y + w / 2, z - h / 2, z + h / 2, col, M.get("radio_screen"))]


def dial_knob(f, y, z, mat="trim", r=0.016, lit=False, n=10, face=None):
    """A short flat-topped cylinder out of the stack's face (or another `face`, its x), faceted
    (smooth, it reads as a ball); a `lit` one has its pointer, lit at night. `n` 4 makes a diamond,
    8 an octagon (a truck's air knobs)."""
    col = f.car.col
    face = stack_face(f) if face is None else face
    out = [kit.lathe("knob", [(0.0, r * 0.8), (0.004, r), (0.02, r)], col, M.get(mat), n=n, axis='X', at=(face - 0.02, y, z), smooth=False)]
    if lit:
        out.append(kit.box("knob_mark", face - 0.0215, face - 0.0195, y - 0.0025, y + 0.0025, z + r * 0.15, z + r * 0.85, col, M.get("backlit")))
    return out


def dash_top(f, x):
    """The dash top's height at x (its skin, `body`'s dash_top): ahead of the crest on the slope down
    to the windshield's foot, behind it on the gentle slope back to the lip."""
    if x >= f.xk:
        return f.crest + 0.004 + (f.top - f.crest - 0.002) * min(1.0, max(0.0, (x - f.xk) / max(0.05, f.xc + 0.02 - f.xk)))
    xr, zr = f.xc - f.dx * 0.8, f.base + f.c["dash"]["crest"] * 0.4
    return zr + (f.crest + 0.004 - zr) * min(1.0, max(0.0, (x - xr) / max(0.02, f.xk - xr)))


def _glovebox(f, kind):
    """The glovebox lid on the passenger's side (-y), under the lip, with its handle."""
    col, d = f.car.col, f.c["dash"]
    z1 = f.base - d["lip"] - 0.02
    z0 = max(f.low + 0.03, z1 - 0.17)
    if z1 - z0 < 0.08:
        return []
    x = f.xc - f.dx * 0.9 + 0.012
    y0, y1 = -(f.inner - 0.08), -0.2
    if kind == "fleet":  # a work van's: an open cubby
        return W.cubby(f, x, y0, y1, z0, z1)
    mat = M.get("wood_dark") if kind == "luxury" else M.get(d["mat"])
    out = [kit.box("glovebox", x - 0.008, x, y0, y1, z0, z1, col, mat, bev=0.004)]
    hm = "chrome" if kind in ("luxury", "classic") else "trim"
    yh = (y0 + y1) / 2
    out.append(kit.box("glove_handle", x - 0.02, x - 0.008, yh - 0.05, yh + 0.05, z1 - 0.04, z1 - 0.025, col, M.get(hm)))
    return out
