"""Cabin interiors for closed cars, seen only from the driver's seat in the game (first person): the
dash with its instrument cluster under a hood, the steering wheel on its column, seats, door cards,
a center console and the rear-view mirror, plus each class's props (a taxi's partition, a bus's
rows, a police car's laptop...). One layout per class (specs/cabins.json), fitted to each body from
its cabin stations, belt line and the driver's eye (car.py).

The coarse cabin is tagged `anim: cabin` (drawn in cars near you with people in them too), the
detail `anim: interior` (only the car you're in). The wheel is `anim: steer`, pivoting on its hub (a
`steer_axis` marker tells the game the column's line); the handbrake lever `anim: hbrake`, on its
foot. Live faces go by material: the cluster's `dash_screen` (the dials), the head unit's
`radio_screen` (the station on air), `backlit` legends and pointers (lit at night).
Blender frame: x forward, y to the left (the driver's side: left-hand drive), z up.
"""
import json
import math
import os

import cabin_console
import cabin_dash
import cabin_props
import cabin_seats
import kit
import materials as M

SPECS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "specs", "cabins.json")
_data = None


def layout(vid):
    """The cabin class for a vehicle id (a truck's cab is `<id>_cab`, a monster truck's body
    `<id>_shell`), with that vehicle's own props added to the class's (a `-name` drops one of the
    class's: the ice cream truck's shop has no load bay); or None."""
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
    own = list(v.get("props", []))
    drop = {p[1:] for p in own if p.startswith("-")}
    props = [p for p in list(c.get("props", [])) + own if not p.startswith("-") and p not in drop]
    return dict(c, props=props)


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
        self._fit_instruments()
        self.low = min(self.floor + 0.32, self.base - d["lip"] - 0.1)
        # The seats: the cushion top about 0.78 m under your eyes; the backrest's face behind you.
        s = c["seats"]
        self.ct = max(self.floor + 0.18, ez - 0.78)
        self.back = ex - 0.22
        self.rec = math.radians(s["recline"])
        self.seat_h = ez - self.ct + 0.02                  # the backrest's height over the cushion
        # The back tilts toward the rear glass. Fit both the widest backrest and the
        # headrest on its posts where each actually ends, including the low sports roofs.
        while self.seat_h > 0.25:
            bx = self.back - self.seat_h * math.tan(self.rec)
            hx = bx - 0.16 * math.tan(self.rec)
            if (self.ct + self.seat_h + 0.24 <= car.ceiling(hx - 0.10, eye[1] + 0.13)
                    and self.ct + self.seat_h + 0.03 <= car.ceiling(bx - 0.15, eye[1] + s["w"] / 2)):
                break
            self.seat_h -= 0.015
        self.seat_top_x = self.back - self.seat_h * math.tan(self.rec) - 0.13   # the backrest's rear at its top
        self.arches = self._arches()

    def _fit_instruments(self):
        # Shape the entire fascia so the dials are within a downward glance, including on
        # cab-overs whose windshield is very close. Keep the crest under the glass and eyes.
        ex, _, ez = self.eye
        d = self.c["dash"]
        reach = self.lip_x - ex
        desired = ez - max(0.135, reach * 0.32) + d["crest"]
        ceiling = min(ez - 0.12, self.glass_z(self.xk) - 0.035)
        self.crest = max(self.crest, min(desired, ceiling))
        self.base = self.crest - d["crest"]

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
        self._fit_instruments()
        self.low = min(self.floor + 0.32, self.base - d["lip"] - 0.1)
        self.ct = ez - 0.78
        self.back = ex - 0.22
        self.arches = []

    def glass_z(self, x):
        return 99.0


def _tag(obs, tag="interior"):
    for o in obs:
        if "anim" not in o:  # a moving part keeps its own (the handbrake lever: 'hbrake')
            o["anim"] = tag
    return obs


def build(car, eye):
    """`car`: the car.Car being built; `eye`: its driver's eye (x, y, z). Returns the objects: the
    coarse cabin tagged `cabin` (drawn in cars near you, people seen through their glass), the
    detail `interior` (drawn only in the car you're in), the wheel `steer`."""
    c = layout(car.id)
    if not c:
        return []
    kind = car.dims.get("dash") or "standard"
    coarse, detail = [], []

    def add(cd):
        coarse.extend(cd[0])
        detail.extend(cd[1])

    if not car.s.get("cabin"):
        if not car.s.get("cuts"):
            return []
        f = OpenFit(car, c, eye)
    else:
        f = Fit(car, c, eye)
        add(cabin_seats.seats(f))
        add(cabin_seats.doors(f))
        add(cabin_console.floor(f))
        add(cabin_console.visors(f))
        coarse.extend(_wheelhouses(f))
        if c.get("mirror", True):
            detail.extend(_mirror(f))
    coarse.extend(cabin_dash.body(f))
    detail.extend(_cluster(f) + cabin_dash.detail(f, kind))
    add(cabin_console.console(f, kind) if c.get("console") else cabin_console.column_shift(f))
    add(cabin_console.pedals(f, kind))
    for p in c["props"]:
        got = cabin_props.PROPS[p](f)
        if isinstance(got, tuple):  # (coarse, detail): some of it shows from outside (a bus's rows)
            add(got)
        else:
            detail.extend(got)
    return _tag(coarse, "cabin") + _tag(detail) + _wheel(f)


def _cluster(f):
    """Set the instruments into the driver-facing lip, under the top of the dash."""
    col, k = f.car.col, f.c["cluster"]
    top = f.base - 0.024
    bottom = top - k["h"]
    ey, half = f.eye[1], k["w"] / 2
    # The lip bulges toward the driver. Put the bezel against its foremost point and
    # carry its back into the lip. The small rake lets the driver look down at the dials.
    x = f.lip_x - 0.008
    back = f.lip_x + f.dx * 0.12
    bezel = kit.prism("instrument_bezel",
                      [(x - 0.017, bottom - 0.01), (x, top + 0.01),
                       (back, top + 0.01), (back, bottom - 0.01)],
                      ey - half - 0.012, ey + half + 0.012, col, M.get("trim"), bev=0.003)
    face = kit.prism("cluster", [(x - 0.020, bottom), (x - 0.004, top),
                                 (x - 0.001, top), (x - 0.017, bottom)],
                     ey - half, ey + half, col, M.get("dash_screen"))
    return [bezel, face]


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
    hx = min(ex + wd["reach"], f.lip_x - 0.06)
    # Keep the rim below the ray to the bottom of the dials, seen from the seated
    # camera (22 cm behind the eye marker, game/viewMode.ts).
    eye_x = ex - 0.22
    low = f.base - 0.024 - f.c["cluster"]["h"]
    ray_z = ez + (low - ez) * (hx - eye_x) / max(0.1, f.lip_x - 0.028 - eye_x)
    hub = (hx, ey, min(ez - wd["drop"], ray_z - (r + t) * math.cos(rake) - 0.040))
    # Built round the x axis at the origin, then tipped by the rake and moved to the hub.
    ring = [(t * math.cos(a), r + t * math.sin(a)) for a in [2 * math.pi * i / 8 for i in range(9)]]
    obs = [kit.lathe("rim", ring, col, M.get(wd["mat"]), n=20, axis='X', caps=False)]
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
