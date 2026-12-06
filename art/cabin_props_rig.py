"""The working rigs' signature props (cabins.json `props`), added to cabin_props.PROPS. Each takes
the cabin's `Fit` (cabin.py) and returns its objects.

  sleeper   semi: the bunk behind the seats with drawers under it, the blanket and pillow, the
            curtains tied back, cupboards across the back wall and a reading lamp
  stopsign  bus: the STOP REQUESTED sign hung from the ceiling behind the driver, lit at night
  packer    garbage truck: the packer's lever box on a post at the driver's right, the backup
            camera's screen on the dash
  plowctl   plow: the blade's joystick box on a post at the driver's right, the spreader's dial and
            its rate readout
"""
import math

import cabin_dash
import kit
import materials as M
import parts


def sleeper(f):
    car = f.car
    col, L = car.col, car.L
    x1 = f.seat_top_x - 0.12
    x0 = f.rear * L + 0.03
    if x1 - x0 < 0.45:
        return []
    yb = f.inner - 0.02
    xb = min(x1, x0 + 0.8)                       # the bunk's front edge
    zb = f.floor + 0.48
    roof = car.roof_at((x0 + x1) / 2 / L) - 0.03
    cab, dark = M.get("cabin"), M.get("cabin_dark")
    out = [kit.box("bunk", x0, xb, -yb, yb, f.floor, zb, col, cab, bev=0.01),
           kit.box("mattress", x0, xb - 0.02, -yb + 0.02, yb - 0.02, zb, zb + 0.13, col, M.get("cabin_cloth"), bev=0.03),
           kit.box("pillow", x0 + 0.05, xb - 0.1, yb - 0.45, yb - 0.08, zb + 0.13, zb + 0.22, col, M.get("white"), bev=0.04),
           kit.box("blanket", x0 + 0.02, xb - 0.06, -yb + 0.04, -yb + 0.6, zb + 0.13, zb + 0.2, col, M.get("camp_blanket"), bev=0.02)]
    for k in range(3):  # drawers under the bunk
        y = -yb + 0.1 + k * (2 * yb - 0.2) / 3
        w = (2 * yb - 0.2) / 3 - 0.06
        out.append(kit.box("drawer", xb, xb + 0.012, y, y + w, f.floor + 0.12, zb - 0.08, col, dark, bev=0.004))
        out.append(kit.box("drawer_pull", xb + 0.012, xb + 0.025, y + w / 2 - 0.06, y + w / 2 + 0.06, zb - 0.16, zb - 0.13, col, M.get("steel")))
    # Cupboards across the back wall up under the roof, two doors a side, and the reading lamp.
    zc = roof - 0.36
    out.append(kit.box("cupboard", x0, x0 + 0.34, -yb, yb, zc, roof, col, cab, bev=0.01))
    for k in range(4):
        y = -yb + 0.06 + k * (2 * yb - 0.12) / 4
        w = (2 * yb - 0.12) / 4 - 0.03
        out.append(kit.box("cupboard_door", x0 + 0.34, x0 + 0.352, y, y + w, zc + 0.03, roof - 0.03, col, dark, bev=0.003))
        out.append(kit.box("cupboard_pull", x0 + 0.352, x0 + 0.364, y + w / 2 - 0.04, y + w / 2 + 0.04, zc + 0.05, zc + 0.07, col, M.get("steel")))
    out.append(kit.box("bunk_lamp", x0 + 0.34, x0 + 0.37, yb - 0.2, yb - 0.08, zc - 0.05, zc, col, M.get("backlit")))
    # The curtain bunched against each wall at the bunk's opening, on its rail.
    for sd in (1, -1):
        for k in range(4):
            y = sd * (yb - 0.04 - k * 0.05)
            out.append(kit.tube("curtain", [(x1 - 0.02 - 0.02 * (k % 2), y, zb), (x1 - 0.02 - 0.02 * ((k + 1) % 2), y, roof - 0.04)],
                                0.03, col, M.get("navy"), n=5))
    out.append(kit.tube("curtain_rail", [(x1 - 0.03, -yb, roof - 0.03), (x1 - 0.03, yb, roof - 0.03)], 0.008, col, M.get("steel"), n=4))
    return out


def stopsign(f):
    car = f.car
    col, L = car.col, car.L
    x = f.seat_top_x - 0.3
    roof = car.roof_at(x / L) - 0.06
    z0, z1 = roof - 0.26, roof - 0.12
    out = [kit.box("stop_sign", x - 0.05, x, -0.34, 0.34, z0, z1, col, M.get("cabin_dark"), bev=0.008)]
    for sd in (1, -1):
        out.append(kit.tube("stop_hanger", [(x - 0.025, sd * 0.28, z1), (x - 0.025, sd * 0.28, roof)], 0.006, col, M.get("steel"), n=4))
    # The letters on its back face, toward the riders.
    out.append(parts.text("stop_text", "STOP REQUESTED", 0.06, (x - 0.052, 0.0, (z0 + z1) / 2), (math.pi / 2, 0, -math.pi / 2), col, "backlit", depth=0.002))
    return out


def _pod(f):
    """A control box on a post between the seats, by the driver's right hip (where the arm to the
    wheel doesn't cover it): (objects, its top's center x, y, z)."""
    car = f.car
    col = car.col
    ex, ey, _ = f.eye
    x, y, z = ex - 0.04, ey - 0.45, f.ct + 0.14
    out = [kit.tube("pod_post", [(x - 0.04, y, f.floor), (x - 0.04, y, z - 0.07)], 0.028, col, M.get("steel"), n=6),
           kit.prism("pod", [(x - 0.14, z - 0.08), (x + 0.12, z - 0.08), (x + 0.12, z + 0.01), (x - 0.14, z - 0.02)], y - 0.09, y + 0.09,
                     col, M.get("cabin_dark"), bev=0.008)]
    return out, x, y, z


def _rocker_row(f, x, y0, z, n, gap=0.03):
    col = f.car.col
    return [kit.box("pod_btn", x - 0.012, x + 0.012, y0 + k * gap, y0 + k * gap + 0.02, z, z + 0.012, col, M.get("backlit")) for k in range(n)]


def packer(f):
    col = f.car.col
    out, x, y, z = _pod(f)
    for k, mat in enumerate(("red", "yellow")):  # two levers: the packer blade and the cart tipper
        yl = y - 0.03 + k * 0.06
        out.append(kit.tube("lever", [(x + 0.04, yl, z), (x + 0.02, yl, z + 0.14)], 0.007, col, M.get("steel"), n=5))
        out.append(kit.lathe("lever_knob", [(z + 0.13, 0.0), (z + 0.14, 0.02), (z + 0.17, 0.016), (z + 0.18, 0.0)], col, M.get(mat), n=8, axis='Z', at=(x + 0.02, yl, 0)))
    out += _rocker_row(f, x - 0.08, y - 0.07, z - 0.01, 5)
    out.append(kit.box("pto_lamp", x - 0.12, x - 0.1, y + 0.05, y + 0.07, z - 0.012, z + 0.002, col, M.get("amber")))
    # The backup camera's screen on the dash top, out on the passenger's side of the cluster.
    ey = f.eye[1]
    sx = f.xk - 0.02
    sz = cabin_dash.dash_top(f, sx)
    ys = ey - 0.5
    out.append(kit.prism("cam_screen_box", [(sx, sz), (sx + 0.06, sz), (sx + 0.05, sz + 0.13), (sx - 0.015, sz + 0.13)], ys - 0.1, ys + 0.1, col, M.get("trim"), bev=0.006))
    out.append(kit.prism("cam_screen", [(sx - 0.003, sz + 0.015), (sx - 0.016, sz + 0.118), (sx - 0.018, sz + 0.118), (sx - 0.005, sz + 0.015)],
                         ys - 0.085, ys + 0.085, col, M.get("mdt_screen")))
    return out


def plowctl(f):
    col = f.car.col
    out, x, y, z = _pod(f)
    # The blade's stick: a boot, the shaft and a yellow grip with its thumb button.
    out.append(kit.lathe("stick_boot", [(z, 0.035), (z + 0.03, 0.02), (z + 0.04, 0.01)], col, M.get("trim"), n=8, axis='Z', at=(x - 0.03, y, 0)))
    out.append(kit.tube("stick", [(x - 0.03, y, z + 0.03), (x - 0.04, y, z + 0.13)], 0.008, col, M.get("steel"), n=5))
    out.append(kit.lathe("stick_grip", [(z + 0.12, 0.0), (z + 0.12, 0.022), (z + 0.2, 0.02), (z + 0.21, 0.0)], col, M.get("yellow"), n=8, axis='Z', at=(x - 0.04, y, 0)))
    out.append(kit.box("stick_btn", x - 0.06, x - 0.044, y - 0.008, y + 0.008, z + 0.205, z + 0.215, col, M.get("red")))
    out += _rocker_row(f, x - 0.11, y - 0.07, z - 0.02, 4, gap=0.036)
    # The spreader's box on the pod's front, its face to the driver: a big rate dial, its readout, the
    # blast button.
    sx, sy, sz = x + 0.1, y, z + 0.04
    out.append(kit.box("spreader", sx - 0.04, sx + 0.02, sy - 0.08, sy + 0.08, z - 0.06, z + 0.1, col, M.get("works_orange"), bev=0.006))
    out.append(kit.box("spread_digits", sx - 0.046, sx - 0.04, sy - 0.06, sy + 0.01, sz + 0.02, sz + 0.045, col, M.get("amber")))
    out += cabin_dash.dial_knob(f, sy + 0.035, sz - 0.03, r=0.022, lit=True, n=10, face=sx - 0.04)
    out.append(kit.box("blast_btn", sx - 0.05, sx - 0.04, sy - 0.05, sy - 0.02, sz - 0.05, sz - 0.02, col, M.get("red")))
    return out


PROPS = {"sleeper": sleeper, "stopsign": stopsign, "packer": packer, "plowctl": plowctl}
