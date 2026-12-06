"""The working dashes: cabin_dash.py's kinds for pickups, vans, trucks and the bus. `stack` fills
the center stack, `extras` adds each kind's own pieces around the cab, `cubby` is a work van's
glovebox. Lit legends are `backlit` (they glow at night); the head unit's face is `radio_screen`.

  utility   pickups and SUVs: a chunky screen, the 4x4 selector big enough to find in gloves, square
            vents, a grab handle across the passenger's side, a tray on the dash top
  fleet     vans and box trucks: a single-DIN radio over a coin tray, an open cubby for a glovebox,
            the day's clipboard on the passenger's seat
  trucker   semis, garbage trucks, plows: rocker switches, a switch wing right of the wheel with
            the yellow parking-brake and red trailer knobs, the CB radio in a console overhead with
            its handset, the air horn's pull cord
  transit   the bus: the destination sign's keypad in the stack, the door console at the driver's
            left with its switches and the kneel and door buttons
"""
import math

import cabin_dash as D
import kit
import materials as M

KINDS = ("utility", "fleet", "trucker", "transit")


def stack(f, kind, top, bottom):
    col, face = f.car.col, D.stack_face(f)
    out = []
    if kind == "utility":
        h = 0.085
        zs = top - 0.022 - h / 2
        out += D.head_unit(f, 0.2, h, zs)
        zk = zs - h / 2 - 0.05
        if zk - 0.03 > bottom:
            out += D.dial_knob(f, 0.0, zk, "chrome", 0.026, lit=True)
    elif kind == "fleet":
        z = top - 0.045
        out += D.head_unit(f, 0.15, 0.04, z) + D.dial_knob(f, -0.105, z, r=0.013) + D.dial_knob(f, 0.105, z, r=0.013)
        out.append(kit.box("coin_tray", face - 0.03, face, -0.08, 0.08, z - 0.1, z - 0.065, col, M.get("cabin_dark"), bev=0.004))
    elif kind == "trucker":
        z = top - 0.045
        out += D.head_unit(f, 0.16, 0.045, z)
        out += _rockers(f, face, -0.1, 0.1, z - 0.075)
    elif kind == "transit":
        z = top - 0.045
        out += D.head_unit(f, 0.12, 0.04, z)
        for i in range(4):
            for j in range(3):
                y, zk = -0.045 + i * 0.03, z - 0.06 - j * 0.03
                if zk - 0.015 < bottom:
                    continue
                out.append(kit.box("key", face - 0.01, face, y - 0.011, y + 0.011, zk - 0.011, zk + 0.011, col, M.get("trim")))
                out.append(kit.box("key_mark", face - 0.0115, face - 0.0095, y - 0.005, y + 0.005, zk - 0.002, zk + 0.002, col, M.get("backlit")))
    return out


def _rockers(f, face, y0, y1, z):
    """A row of rocker switches standing out of a panel's face (x), each with its lit legend."""
    col, out = f.car.col, []
    n = max(1, int((y1 - y0) / 0.038))
    for k in range(n + 1):
        y = y0 + k * (y1 - y0) / max(1, n)
        out.append(kit.box("rocker", face - 0.012, face, y - 0.013, y + 0.013, z - 0.022, z + 0.022, col, M.get("trim")))
        out.append(kit.box("rocker_mark", face - 0.0135, face - 0.0115, y - 0.005, y + 0.005, z + 0.006, z + 0.014, col, M.get("backlit")))
    return out


def cubby(f, x, y0, y1, z0, z1):
    """An open bin standing proud of the dash's face where a glovebox would be."""
    col, mat = f.car.col, M.get(f.c["dash"]["mat"])
    xa = x - 0.08
    out = [kit.box("cubby_back", x - 0.006, x, y0, y1, z0, z1, col, M.get("head_unit")),
           kit.box("cubby_floor", xa, x, y0, y1, z0, z0 + 0.012, col, mat),
           kit.box("cubby_top", xa, x, y0, y1, z1 - 0.012, z1, col, mat),
           kit.box("cubby_lip", xa - 0.006, xa + 0.006, y0, y1, z0, z0 + 0.045, col, mat, bev=0.004)]
    for y in (y0, y1 - 0.012):
        out.append(kit.box("cubby_side", xa, x, y, y + 0.012, z0, z1, col, mat))
    return out


def extras(f, kind):
    return {"utility": _utility, "fleet": _fleet, "trucker": _trucker, "transit": _transit}[kind](f)


def _slope(f, xa, xb):
    """A strip of the dash top from xa forward to xb (on its slope down to the windshield)."""
    return D.dash_top(f, xa), D.dash_top(f, xb)


def _utility(f):
    """A grab handle along the passenger's side of the dash's lip, a tray on the dash top."""
    col, d = f.car.col, f.c["dash"]
    z = f.base - d["lip"] * 0.85
    x = D._face_x(f, z) - 0.035
    ya, yb = -(f.inner - 0.1), -0.26
    out = [kit.tube("grab", [(x + 0.03, ya, z), (x, ya + 0.03, z), (x, yb - 0.03, z), (x + 0.03, yb, z)], 0.017, col, M.get("steel"), n=8)]
    # The tray on the dash top's near slope (between the lip and the crest), where you can see it.
    xa, xb = f.xc - f.dx * 0.78, f.xk - 0.02
    if xb - xa < 0.07:
        return out
    za, zb = _slope(f, xa, xb)
    rim, y0, y1 = M.get(d.get("top", d["mat"])), -0.38, -0.1
    out.append(kit.prism("tray_mat", [(xa, za + 0.001), (xb, zb + 0.001), (xb, zb + 0.004), (xa, za + 0.004)], y0, y1, col, M.get("cabin_dark")))
    for y in (y0, y1 - 0.012):
        out.append(kit.prism("tray_rim", [(xa, za - 0.004), (xb, zb - 0.004), (xb, zb + 0.018), (xa, za + 0.018)], y, y + 0.012, col, rim))
    for x, zz in ((xa, za), (xb - 0.012, zb)):
        out.append(kit.box("tray_rim", x, x + 0.012, y0, y1, zz - 0.004, zz + 0.018, col, rim))
    # A pair of work gloves tossed in it.
    zm = max(za, zb) + 0.004
    for k, (ya, yb) in enumerate(((-0.33, -0.22), (-0.24, -0.13))):
        x0 = xa + 0.015 + 0.012 * k
        out.append(kit.box("glove", x0, min(xb - 0.015, x0 + 0.09), ya, yb, zm, zm + 0.018 - 0.004 * k, col, M.get("cabin_tan"), bev=0.006))
    return out


def _fleet(f):
    """The day's clipboard lying on the passenger's seat: its paper and clip."""
    col = f.car.col
    if not f.c["seats"].get("pair", True):
        return []
    y, z, x0 = -f.eye[1], f.ct + 0.002, f.back + 0.06
    x1 = x0 + 0.32
    return [kit.box("clipboard", x0, x1, y - 0.115, y + 0.115, z, z + 0.008, col, M.get("wood")),
            kit.box("paper", x0 + 0.012, x1 - 0.04, y - 0.1, y + 0.1, z + 0.008, z + 0.0095, col, M.get("white")),
            kit.box("clip", x1 - 0.04, x1 - 0.008, y - 0.045, y + 0.045, z + 0.008, z + 0.022, col, M.get("steel"))]


def _trucker(f):
    """A console overhead behind the windshield's head with the CB radio in its face, the handset
    on a hook and its coiled cord; the air horn's cord hanging by the driver's window."""
    car = f.car
    col, L = car.col, car.L
    ex, ey, _ = f.eye
    xa = f.atop * L - 0.04
    x0 = xa - 0.28
    zt = car.roof_at(xa / L) - 0.07
    zb = zt - 0.1
    out = [kit.box("overhead", x0, xa, -0.3, 0.3, zb, zt, col, M.get("cabin"), bev=0.012),
           kit.box("cb", x0 - 0.012, x0, -0.12, 0.08, zb + 0.02, zb + 0.08, col, M.get("trim"), bev=0.004),
           kit.box("cb_digits", x0 - 0.014, x0 - 0.012, -0.03, 0.03, zb + 0.04, zb + 0.065, col, M.get("amber"))]
    for y in (-0.09, 0.05):
        out.append(kit.lathe("cb_knob", [(0.0, 0.011), (0.012, 0.011)], col, M.get("chrome"), n=8, axis="X", smooth=False, at=(x0 - 0.024, y, zb + 0.05)))
    # The switch wing on the dash's lip right of the wheel, at hand height: a row of rockers over
    # the air brakes' knobs, the parking brake's (a yellow diamond) and the trailer's (a red octagon).
    d = f.c["dash"]
    zc = f.base - d["lip"] * 0.45
    fx = D._face_x(f, zc) - 0.02
    ya, yw = 0.04, ey - f.c["wheel"]["r"] - 0.04
    if yw - ya > 0.12:
        out.append(kit.box("wing", fx, fx + 0.03, ya, yw, zc - 0.075, zc + 0.06, col, M.get("cabin_dark"), bev=0.006))
        out += _rockers(f, fx, ya + 0.03, yw - 0.03, zc + 0.028)
        out += D.dial_knob(f, yw - 0.05, zc - 0.035, "yellow", 0.025, n=4, face=fx) + D.dial_knob(f, yw - 0.12, zc - 0.035, "red", 0.023, n=8, face=fx)
    hy = 0.22
    out.append(kit.box("handset", x0 - 0.04, x0 - 0.005, hy - 0.025, hy + 0.025, zb - 0.1, zb - 0.01, col, M.get("trim"), bev=0.008))
    out.append(kit.box("hook", x0 - 0.01, x0, hy - 0.012, hy + 0.012, zb - 0.02, zb + 0.005, col, M.get("steel")))
    cord = []
    for k in range(13):
        t = k / 12
        cord.append((x0 - 0.022 + (0.01 if k % 2 else -0.01), hy + (0.0 - hy) * t, zb - 0.1 * (1 - t) + 0.03 * t - 0.14 * math.sin(math.pi * t)))
    out.append(kit.tube("cb_cord", cord, 0.005, col, M.get("trim"), n=4))
    # The air horn: a cord down from the roof up by the driver's window, a wooden pull on its end
    # (out ahead, at the windshield's corner: close to your eyes it reads as a pole).
    hx = min(xa - 0.08, ex + 0.4)
    hz = car.roof_at(hx / L) - 0.06
    yh = min(f.inner - 0.08, ey + 0.4)
    out.append(kit.tube("horn_cord", [(hx, yh, hz), (hx, yh, hz - 0.26)], 0.004, col, M.get("rope"), n=4))
    out.append(kit.box("horn_pull", hx - 0.012, hx + 0.012, yh - 0.035, yh + 0.035, hz - 0.29, hz - 0.26, col, M.get("wood"), bev=0.006))
    return out


def _transit(f):
    """At the driver's left: a pedestal console, its top tipped up toward the seat, with two rows
    of lit switches and the big kneel (yellow) and door (green) buttons."""
    col = f.car.col
    ex, ey, _ = f.eye
    y0, y1 = ey + 0.3, min(f.inner - 0.02, ey + 0.5)
    if y1 - y0 < 0.12:
        return []
    xa, xb = ex - 0.05, ex + 0.42
    za, zb = f.ct + 0.12, f.ct + 0.22

    def on_top(x):
        return za + (zb - za) * (x - xa) / (xb - xa)

    out = [kit.prism("door_console", [(xa, f.floor), (xb, f.floor), (xb, zb), (xa, za)], y0, y1, col, M.get(f.c["dash"]["mat"]), bev=0.01)]
    ym = (y0 + y1) / 2
    for i in range(4):
        x = xa + 0.07 + i * 0.05
        z = on_top(x)
        for j in (-1, 1):
            y = ym + j * 0.045
            out.append(kit.box("switch", x - 0.015, x + 0.015, y - 0.012, y + 0.012, z - 0.004, z + 0.012, col, M.get("trim")))
            out.append(kit.box("switch_mark", x - 0.006, x + 0.006, y - 0.004, y + 0.004, z + 0.012, z + 0.0135, col, M.get("backlit")))
    for x, mat in ((xa + 0.31, "yellow"), (xa + 0.38, "green")):
        out.append(kit.lathe("button", [(-0.006, 0.022), (0.012, 0.022), (0.016, 0.015), (0.016, 0.0)], col, M.get(mat), n=12, axis="Z", smooth=False,
                             at=(x, ym, on_top(x))))
    return out
