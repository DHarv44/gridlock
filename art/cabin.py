"""Cabin interiors for closed cars, seen only from the driver's seat in the game (first person): the
dash with its instrument cluster under a hood, the steering wheel on its column, seats, door cards,
a center console and the rear-view mirror, plus each class's props (a taxi's partition, a bus's
rows, a police car's laptop...). One layout per class (specs/cabins.json), fitted to each body from
its cabin stations, belt line and the driver's eye (car.py).

Everything here is tagged `anim: interior` (the game shows it only for the car you're in) except the
wheel, `anim: steer`, pivoting on its hub; a `steer_axis` marker tells the game the column's line.
The cluster's face is the `dash_screen` material, where the game draws live dials.
Blender frame: x forward, y to the left (the driver's side: left-hand drive), z up.
"""
import json
import math
import os

import cabin_props
import cabin_seats
import kit
import materials as M

SPECS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "specs", "cabins.json")
_data = None


def layout(vid):
    """The cabin class for a vehicle id (a truck's cab is `<id>_cab`, a monster truck's body
    `<id>_shell`), with that vehicle's own props added to the class's; or None."""
    global _data
    if _data is None:
        _data = json.load(open(SPECS)) if os.path.exists(SPECS) else {"classes": {}, "vehicles": {}}
    for suffix in ("_cab", "_shell"):
        if vid.endswith(suffix):
            vid = vid[:-len(suffix)]
    v = _data["vehicles"].get(vid)
    if isinstance(v, str):
        v = {"class": v}
    c = _data["classes"].get(v["class"]) if v else None
    if not c:
        return None
    return dict(c, props=list(c.get("props", [])) + list(v.get("props", [])))


class Fit:
    """Where things go in this cabin, worked out once from the body, the class and the eye."""

    def __init__(self, car, c, eye):
        g = car.s["cabin"]
        self.car, self.c, self.eye = car, c, eye
        self.cowl, self.atop, _, self.rear = g["x"]
        ex, _, ez = eye
        L = car.L
        self.xc = self.cowl * L - 0.03                     # the well's front wall: the dash's face
        self.floor = car.zb(0) + 0.12
        self.top = car.zt(self.cowl) - car.cr              # the deck at the cowl
        self.inner = car.hw * 0.84 - 0.005                 # the well's side walls
        self.roof_a = car.roof_at(self.atop)
        d = c["dash"]
        # The dash reaches back to `gap` short of your eyes; its crest sits `below` them, but never
        # above the windshield's line (from outside nothing may show through it), nor below the deck.
        self.dx = min(1.6, max(0.3, self.xc - (ex + d.get("gap", 0.72))))
        self.xk = self.xc - self.dx * 0.55
        self.crest = max(self.top + d["crest"], min(ez - d.get("below", 0.27), self.glass_z(self.xk) - 0.03))
        self.base = self.crest - d["crest"]
        self.lip_x = self.xc - self.dx
        # The seats: the cushion top about 0.78 m under your eyes; the backrest's face behind you.
        s = c["seats"]
        self.ct = max(self.floor + 0.18, ez - 0.78)
        self.back = ex - 0.22
        self.rec = math.radians(s["recline"])
        self.seat_h = ez - self.ct + 0.02                  # the backrest's height over the cushion
        self.seat_top_x = self.back - self.seat_h * math.tan(self.rec) - 0.13   # the backrest's rear at its top
        self.arches = self._arches()

    def _arches(self):
        """Wheelhouses: where a wheel stands up into the cabin well (a bus's, a cab-over truck's),
        the box over it, (x0, x1, y_in, top): y_in is how far in from the side it reaches."""
        car, wh = self.car, self.car.s.get("wheel")
        out = []
        for x in (wh or {}).get("x", []):
            xm, r = x * car.L, wh["r"]
            top = 2 * r + 0.08
            if top <= self.floor + 0.02 or xm - r - 0.1 > self.xc or xm + r + 0.1 < self.rear * car.L:
                continue
            y_in = car.w(x) - wh.get("inset", 0.02) - wh["w"] - 0.08
            out.append((max(self.rear * car.L, xm - r - 0.1), min(self.xc, xm + r + 0.1), min(y_in, self.inner - 0.05), top))
        return out

    def glass_z(self, x):
        """The windshield's height at x (Blender meters): from the deck at the cowl up to the roof at
        the A-pillar's top."""
        span = max(0.05, (self.cowl - self.atop) * self.car.L)
        return self.top + (self.roof_a - self.top) * min(1.0, max(0.0, (self.cowl * self.car.L - x) / span))


class OpenFit(Fit):
    """An open car's cockpit (car.py `cuts`): the dash against the cut's front wall at the body's
    line, under the windscreen extra. Its seats are the car's own (extras), seen from outside too."""

    def __init__(self, car, c, eye):
        cut = next(k for k in car.s["cuts"] if k.get("mat", "interior") == "interior")
        self.car, self.c, self.eye = car, c, eye
        ex, _, ez = eye
        x0, x1 = cut["x"]
        self.rear = x0
        self.xc = x1 * car.L
        self.floor = cut["z"] * car.H
        self.top = car.zt(x1) - car.cr
        self.inner = car.hw * cut.get("y", 0.86) - 0.005
        d = c["dash"]
        self.dx = min(0.6, max(0.25, self.xc - (ex + d.get("gap", 0.72))))
        self.xk = self.xc - self.dx * 0.55
        self.crest = self.top + d["crest"]
        self.base = self.top
        self.lip_x = self.xc - self.dx
        self.ct = ez - 0.78
        self.back = ex - 0.22
        self.arches = []

    def glass_z(self, x):
        return 99.0


def _tag(obs, tag="interior"):
    for o in obs:
        o["anim"] = tag
    return obs


def build(car, eye):
    """`car`: the car.Car being built; `eye`: its driver's eye (x, y, z). Returns the objects."""
    c = layout(car.id)
    if not c:
        return []
    if not car.s.get("cabin"):
        if not car.s.get("cuts"):
            return []
        f = OpenFit(car, c, eye)
        out = _dash(f) + _cluster(f) + (cabin_seats.console(f) if c.get("console") else [])
        for p in c["props"]:
            out += cabin_props.PROPS[p](f)
        _tag(out)
        return out + _wheel(f)
    f = Fit(car, c, eye)
    out = _dash(f) + _cluster(f)
    out += cabin_seats.seats(f) + cabin_seats.doors(f) + _wheelhouses(f)
    if c.get("console"):
        out += cabin_seats.console(f)
    if c.get("mirror", True):
        out += _mirror(f)
    for p in c["props"]:
        out += cabin_props.PROPS[p](f)
    _tag(out)
    return out + _wheel(f)


def _dash(f):
    """Across the cabin: a crest under the windshield, a rounded lip toward you, the lower face
    receding to the footwells."""
    col, d = f.car.col, f.c["dash"]
    xc, dx, xk, base, lip = f.xc, f.dx, f.xk, f.base, d["lip"]
    low = min(f.floor + 0.32, base - lip - 0.1)
    poly = [(xc + 0.02, f.top), (xk, f.crest), (xc - dx * 0.92, base - 0.02), (xc - dx, base - lip * 0.6),
            (xc - dx * 0.9, base - lip), (xk, low), (xc + 0.02, low - 0.04)]
    out = [kit.prism("dash", poly, -f.inner, f.inner, col, M.get(d["mat"]), bev=0.015)]
    out.append(kit.prism("dash_top", [(xc + 0.02, f.top + 0.002), (xk, f.crest + 0.004), (xc - dx * 0.8, base + d["crest"] * 0.4),
                                      (xc + 0.02, f.top - 0.004)], -f.inner, f.inner, col, M.get(d.get("top", d["mat"]))))
    return out


def _cluster(f):
    """The instrument cluster in front of the driver, under its hood: the face stands on the dash
    top, leaning back a little, with a visor over it and cheeks either side. Back from the
    windshield far enough that the visor stays under the glass."""
    col, d, k = f.car.col, f.c["dash"], f.c["cluster"]
    hx, z0, kh, kw = f.xk, f.crest + 0.006, k["h"], k["w"]
    while z0 + kh + 0.03 > f.glass_z(hx + 0.07) - 0.02 and hx > f.lip_x:
        hx -= 0.02
    ey = f.eye[1]
    y0, y1 = ey - kw / 2, ey + kw / 2
    dark = M.get(d.get("top", d["mat"]))
    out = [kit.prism("cluster", [(hx - 0.01, z0), (hx + 0.02, z0 + kh), (hx + 0.024, z0 + kh), (hx - 0.006, z0)], y0, y1, col, M.get("dash_screen"))]
    out.append(kit.prism("hood", [(hx + 0.07, z0), (hx + 0.07, z0 + kh + 0.03), (hx - 0.08, z0 + kh + 0.026), (hx - 0.08, z0 + kh + 0.006),
                                  (hx + 0.03, z0 + kh + 0.004), (hx + 0.03, z0)], y0 - 0.02, y1 + 0.02, col, dark, bev=0.006))
    for yc in (y0 - 0.02, y1 + 0.005):
        out.append(kit.prism("cheek", [(hx + 0.07, z0), (hx + 0.07, z0 + kh + 0.03), (hx - 0.08, z0 + kh + 0.026), (hx - 0.03, z0)],
                             yc, yc + 0.015, col, dark))
    return out


def _wheelhouses(f):
    """A rounded box over each wheel that stands into the cabin, from the side wall in."""
    col, out = f.car.col, []
    for x0, x1, y_in, top in f.arches:
        for sd in (1, -1):
            ya, yb = sorted((sd * f.inner, sd * y_in))
            out.append(kit.box("wheelhouse", x0, x1, ya, yb, f.floor - 0.02, top, col, M.get("cabin_dark"), bev=0.06))
    return out


def _mirror(f):
    """The rear-view mirror, on a short stem from the windshield a hand's width under the roof (so it
    sits well out in front of you, where a glance up and across finds it)."""
    col = f.car.col
    span = max(0.05, (f.cowl - f.atop) * f.car.L)

    def on_glass(z):  # where the windshield is at height z
        return f.cowl * f.car.L - span * (z - f.top) / max(0.05, f.roof_a - f.top)

    # Its foot a little to the driver's side of the middle (+y), so a glance up and across finds it.
    mz, my = f.roof_a - 0.17, 0.08
    mx = on_glass(mz) - 0.05
    return [kit.box("mirror", mx - 0.025, mx + 0.02, my - 0.13, my + 0.13, mz - 0.035, mz + 0.035, col, M.get("trim"), bev=0.008),
            kit.box("mirror_glass", mx - 0.027, mx - 0.024, my - 0.12, my + 0.12, mz - 0.027, mz + 0.027, col, M.get("mirror_glass")),
            kit.tube("mirror_stem", [(mx + 0.01, my, mz + 0.02), (on_glass(mz + 0.06) - 0.01, my, mz + 0.06)], 0.008, col, M.get("trim"))]


# Spokes in the wheel's plane (y across, z up), by count: three is left, right and down; two droop
# a little either side; four make a low X.
SPOKES = {2: [-0.25, math.pi + 0.25], 3: [0.0, math.pi, -math.pi / 2], 4: [0.3, math.pi - 0.3, math.pi + 0.7, -0.7]}


def _wheel(f):
    """The steering wheel on its column, raked toward the dash: tagged `steer`, pivot on the hub,
    plus a `steer_axis` marker (the column's line, in the game's model space: x, z, -y)."""
    col, wd = f.car.col, f.c["wheel"]
    ex, ey, ez = f.eye
    r, t, rake = wd["r"], wd["grip"], math.radians(wd["rake"])
    hub = (min(ex + wd["reach"], f.lip_x - 0.06), ey, ez - wd["drop"])
    # Built round the x axis at the origin, then tipped by the rake and moved to the hub.
    ring = [(t * math.cos(a), r + t * math.sin(a)) for a in [2 * math.pi * i / 10 for i in range(11)]]
    obs = [kit.lathe("rim", ring, col, M.get(wd["mat"]), n=28, axis='X', caps=False)]
    obs.append(kit.lathe("boss", [(-0.03, 0.0), (-0.03, 0.06), (0.02, 0.055), (0.03, 0.0)], col, M.get("interior"), n=16, axis='X'))
    for a in SPOKES.get(wd["spokes"], SPOKES[3]):
        obs.append(kit.tube("spoke", [(0.0, 0.05 * math.cos(a), 0.05 * math.sin(a)), (0.0, (r - t) * math.cos(a), (r - t) * math.sin(a))],
                            0.012, col, M.get(wd["mat"])))
    # Turning about y by the rake tips the x axis forward and down: (cos, 0, -sin).
    for o in obs:
        kit.place(o, hub, (0, rake, 0))
        o["anim"], o["pivot"] = "steer", hub
    ax = (math.cos(rake), 0.0, -math.sin(rake))
    column = kit.tube("column", [(hub[0] + ax[0] * 0.04, ey, hub[2] + ax[2] * 0.04), (hub[0] + ax[0] * 0.4, ey, hub[2] + ax[2] * 0.4)],
                      0.035, col, M.get("interior"))
    column["anim"] = "interior"
    note = kit.marker(f.car.id + "_steer", hub, col)
    note["steer_axis"] = [round(ax[0], 4), round(ax[2], 4), round(-ax[1], 4)]
    return obs + [column, note]
