"""A dually's back end (car.py, a style's `wheel.dual_rear`): a second wheel outboard of each rear
wheel, a wide fender (flare) arching over the pair in the body colour, and the towing gear: a
receiver hitch under the back bumper and a gooseneck ball in the bed over the rear axle.

The body itself is narrower than the vehicle (the style's `body_w`): the flares and outer wheels
make up its full width, as a real dually's hips are wider than its cab."""
import math

import kit
import materials as M
import parts


def _flare(car, x, sd, y0, y1, R, n=14, lip=0.09):
    """An arch over the rear pair from the body side out past the outer tyre: a top skin and a lip
    down its outer edge, swept front to back over the wheel."""
    zc = car.s["wheel"]["r"]
    rings = []
    for i in range(n + 1):
        t = math.radians(-10 + 200 * i / n)
        c, s = math.cos(t), math.sin(t)
        pt = lambda y, rad: (x + rad * c, sd * y, zc + rad * s)
        rings.append([pt(y0, R), pt(y1, R), pt(y1, R - lip)])
    v, f = kit.loft(rings, cap0=False, cap1=False, closed=False)
    ob = kit.recalc(kit.mesh("flare", v, f, car.col, M.get("paint"), smooth=True, sharp=50))
    ob.modifiers.new("Solid", 'SOLIDIFY').thickness = 0.025
    return ob


def _ball(name, x, z, col):
    return kit.lathe(name, [(-0.03, 0.0), (-0.024, 0.022), (0.0, 0.034), (0.024, 0.022), (0.03, 0.0)], col, M.get("chrome"), n=10, axis='Z', at=(x, 0.0, z + 0.03))


def _hitch(car):
    L, col = car.L, car.col
    # The receiver: a square tube out under the back bumper, a ball mount and ball.
    xb, z = -0.5 * L, car.zb(-0.5) + 0.02
    out = [kit.box("receiver", xb - 0.02, xb + 0.35, -0.04, 0.04, z, z + 0.08, col, M.get("underbody")),
           kit.box("ballmount", xb - 0.2, xb - 0.01, -0.035, 0.035, z + 0.01, z + 0.07, col, M.get("chrome")),
           _ball("ball", xb - 0.15, z + 0.07, col)]
    # The gooseneck: a plate in the bed floor over the rear axle, its ball up through the middle.
    cut = next((c for c in car.s.get("cuts", [])), None)
    if cut:
        xa, zf = car.s["wheel"]["x"][-1] * L, cut["z"] * car.H
        out += [kit.box("gooseplate", xa - 0.16, xa + 0.16, -0.16, 0.16, zf, zf + 0.012, col, M.get("trim")),
                _ball("gooseball", xa, zf + 0.012, col)]
    return out


def rear(car):
    """The rear axle's four wheels (car.py leaves that axle to this), the flares over each pair and
    the hitches. The outer wheels sit just inside the vehicle's full width, under the flares."""
    wh = car.s["wheel"]
    d = wh["dual_rear"]
    xf = wh["x"][-1]
    x, r, tw = xf * car.L, wh["r"], wh["w"]
    edge = car.W / 2
    y_out = edge - 0.045 - tw / 2
    y_in = y_out - tw - 0.03
    out = []
    for sd in (1, -1):
        out += parts.wheel("wheel", x, sd * y_out, r, tw, car.col, rim=d.get("rim", "rim"), spokes=0, side=sd)
        out += parts.wheel("wheel_in", x, sd * y_in, r, tw, car.col, rim="rim_dark", spokes=0, side=sd)
        out.append(_flare(car, x, sd, car.w(xf) - 0.05, edge, r * 1.16))
    return out + _hitch(car)
