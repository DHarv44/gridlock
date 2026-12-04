"""Cabin interiors for closed cars, seen only from the driver's seat in the game (first person): the
dash with its instrument cluster under a hood, the steering wheel on its column, seats, door cards,
a centre console and the rear-view mirror. One layout per class (specs/cabins.json), fitted to each
body from its cabin stations, belt line and the driver's eye (car.py).

Everything here is tagged `anim: interior` (the game shows it only for the car you're in) except the
wheel, `anim: steer`, pivoting on its hub; a `steer_axis` marker tells the game the column's line.
The cluster's face is the `dash_screen` material, where the game draws live dials.
Blender frame: x forward, y to the left (the driver's side: left-hand drive), z up.
"""
import json
import math
import os

import kit
import materials as M

SPECS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "specs", "cabins.json")
_data = None


def layout(vid):
    """The cabin class for a vehicle id (a truck's cab is `<id>_cab`), or None."""
    global _data
    if _data is None:
        _data = json.load(open(SPECS)) if os.path.exists(SPECS) else {"classes": {}, "vehicles": {}}
    cls = _data["vehicles"].get(vid[:-4] if vid.endswith("_cab") else vid)
    return _data["classes"].get(cls) if cls else None


def _tag(obs, tag="interior"):
    for o in obs:
        o["anim"] = tag
    return obs


def build(car, eye):
    """`car`: the car.Car being built; `eye`: its driver's eye (x, y, z). Returns the objects."""
    c = layout(car.id)
    g = car.s.get("cabin")
    if not c or not g:
        return []
    col, L, hw = car.col, car.L, car.hw
    cowl, atop, _, rear = g["x"]
    ex, ey, ez = eye
    xc = cowl * L - 0.03                     # the well's front wall: the dash's face
    floor = car.zb(0) + 0.12
    top = car.zt(cowl) - car.cr - 0.01       # the deck at the cowl: the dash top's height
    inner = hw * 0.84 - 0.005                # the well's side walls
    out = []

    # The dash: across the cabin, a crest under the windscreen, a rounded lip toward you, the
    # lower face receding to the footwells.
    d = c["dash"]
    dx, cr, lip = d["depth"], d["crest"], d["lip"]
    poly = [(xc + 0.02, top), (xc - dx * 0.55, top + cr), (xc - dx * 0.92, top - 0.02), (xc - dx, top - lip * 0.6),
            (xc - dx * 0.9, top - lip), (xc - dx * 0.55, floor + 0.32), (xc + 0.02, floor + 0.28)]
    out.append(kit.prism("dash", poly, -inner, inner, col, M.get(d["mat"]), bev=0.015))
    out.append(kit.prism("dash_top", [(xc + 0.02, top + 0.002), (xc - dx * 0.55, top + cr + 0.004), (xc - dx * 0.8, top + cr * 0.4),
                                      (xc + 0.02, top - 0.004)], -inner, inner, col, M.get(d.get("top", d["mat"]))))

    # The instrument cluster in front of the driver, under its hood.
    # Its face stands on the dash top, leaning back a little, with a back plate, a visor over it and
    # cheeks either side.
    k = c["cluster"]
    hx, z0, kh, kw = xc - dx * 0.55, top + cr + 0.006, k["h"], k["w"]
    # Back from the windscreen far enough that the visor stays under the glass (from outside, nothing
    # may show through it).
    roof_a = car.roof_at(atop)

    def glass_z(x):
        return top + (roof_a - top) * max(0.0, (cowl * L - x) / ((cowl - atop) * L))
    while z0 + kh + 0.03 > glass_z(hx + 0.07) - 0.02 and hx > xc - dx:
        hx -= 0.02
    y0, y1 = ey - kw / 2, ey + kw / 2
    dark = M.get(d.get("top", d["mat"]))
    out.append(kit.prism("cluster", [(hx - 0.01, z0), (hx + 0.02, z0 + kh), (hx + 0.024, z0 + kh), (hx - 0.006, z0)], y0, y1, col, M.get("dash_screen")))
    out.append(kit.prism("hood", [(hx + 0.07, z0), (hx + 0.07, z0 + kh + 0.03), (hx - 0.08, z0 + kh + 0.026), (hx - 0.08, z0 + kh + 0.006),
                                  (hx + 0.03, z0 + kh + 0.004), (hx + 0.03, z0)], y0 - 0.02, y1 + 0.02, col, dark, bev=0.006))
    for yc in (y0 - 0.02, y1 + 0.005):
        out.append(kit.prism("cheek", [(hx + 0.07, z0), (hx + 0.07, z0 + kh + 0.03), (hx - 0.08, z0 + kh + 0.026), (hx - 0.03, z0)],
                             yc, yc + 0.015, col, dark))

    out += _seats(car, c, eye, floor, inner, rear)
    out += _doors(car, c, xc, floor, inner, rear)
    if c.get("console"):
        out.append(kit.box("console", ex - 0.3, xc - dx * 0.9, -0.11, 0.11, floor, floor + 0.3, col, M.get(d["mat"]), bev=0.02))
        out.append(kit.tube("shifter", [(ex + 0.05, 0, floor + 0.3), (ex + 0.1, 0, floor + 0.45)], 0.012, col, M.get("trim")))
        out.append(kit.lathe("knob", [(-0.03, 0.0), (-0.02, 0.025), (0.02, 0.025), (0.03, 0.0)], col, M.get("trim"), n=10, axis='Z',
                             at=(ex + 0.1, 0, floor + 0.47)))

    # The rear-view mirror, hanging from the roof at the top of the windscreen.
    mx, mz = atop * L - 0.1, car.roof_at(atop) - 0.1
    out.append(kit.box("mirror", mx - 0.025, mx + 0.02, -0.13, 0.13, mz - 0.035, mz + 0.035, col, M.get("trim"), bev=0.008))
    out.append(kit.box("mirror_glass", mx - 0.027, mx - 0.024, -0.12, 0.12, mz - 0.027, mz + 0.027, col, M.get("chrome")))
    out.append(kit.tube("mirror_stem", [(mx, 0, mz + 0.03), (mx + 0.03, 0, mz + 0.1)], 0.008, col, M.get("trim")))
    _tag(out)
    return out + _wheel(car, c, eye, xc - dx)


def _seats(car, c, eye, floor, inner, rear):
    col, L = car.col, car.L
    ex, ey, ez = eye
    s = c["seats"]
    w, depth, rec = s["w"], s["depth"], math.radians(s["recline"])
    ct = max(floor + 0.18, ez - 0.78)        # the cushion top: you sit about 0.78 m below your eyes
    back = ex - 0.22                          # the backrest's face, behind your back
    out = []
    for y in (ey, -ey):
        out.append(kit.box("cushion", back - 0.04, back + depth - 0.06, y - w / 2, y + w / 2, ct - 0.12, ct, col, M.get(s["mat"]), bev=0.03))
        out.append(kit.box("pan", back - 0.02, back + depth - 0.1, y - w / 2 + 0.04, y + w / 2 - 0.04, floor, ct - 0.12, col, M.get("trim")))
        h = ez - ct + 0.02
        bx = back - h * math.tan(rec)
        out.append(kit.prism("backrest", [(back, ct - 0.08), (back - 0.13, ct - 0.08), (bx - 0.13, ct + h), (bx, ct + h)],
                             y - w / 2, y + w / 2, col, M.get(s["mat"]), bev=0.03))
        hx = bx - (0.14 * math.tan(rec))
        out.append(kit.box("headrest", hx - 0.11, hx, y - 0.13, y + 0.13, ct + h + 0.03, ct + h + 0.2, col, M.get(s["mat"]), bev=0.03))
        if s["kind"] == "bucket":
            for sd in (1, -1):
                out.append(kit.box("bolster", back - 0.02, back + depth * 0.7, y + sd * (w / 2 - 0.06) - 0.05, y + sd * (w / 2 - 0.06) + 0.05,
                                   ct - 0.04, ct + 0.04, col, M.get(s["mat"]), bev=0.03))
    if c.get("rear"):
        rb = rear * L + 0.14                  # the rear bench's back, against the parcel shelf
        front = rb + depth + 0.05
        if front < back - 0.25:
            out.append(kit.box("bench", rb, front, -inner + 0.04, inner - 0.04, ct - 0.14, ct - 0.02, col, M.get(s["mat"]), bev=0.03))
            h = car.zt(rear) - car.cr - ct + 0.05
            out.append(kit.prism("bench_back", [(rb + 0.13, ct - 0.1), (rb, ct - 0.1), (rb - h * math.tan(rec), ct + h),
                                                (rb + 0.13 - h * math.tan(rec), ct + h)], -inner + 0.04, inner - 0.04, col, M.get(s["mat"]), bev=0.03))
    return out


def _doors(car, c, xc, floor, inner, rear):
    """Door cards on the well's side walls: a panel to the belt, an armrest, a handle."""
    col, L = car.col, car.L
    d = c["doors"]
    x0, x1 = rear * L + 0.08, xc - 0.08
    belt = car.zt((x0 + x1) / 2 / L) - car.cr
    out = []
    for sd in (1, -1):
        y = sd * inner
        out.append(kit.box("door", x0, x1, y - sd * 0.035, y, floor + 0.08, belt - 0.03, col, M.get(d["mat"]), bev=0.01))
        out.append(kit.box("armrest", x0 + 0.15, x1 - 0.25, y - sd * 0.1, y - sd * 0.03, belt - 0.27, belt - 0.2, col, M.get(d["arm"]), bev=0.015))
        out.append(kit.box("handle", x1 - 0.32, x1 - 0.2, y - sd * 0.05, y - sd * 0.03, belt - 0.13, belt - 0.1, col, M.get("chrome")))
    return out


def _wheel(car, c, eye, lip_x):
    """The steering wheel on its column, raked toward the dash: tagged `steer`, pivot on the hub,
    plus a `steer_axis` marker (the column's line, in the game's model space: x, z, -y)."""
    col = car.col
    ex, ey, ez = eye
    wd = c["wheel"]
    r, t, rake = wd["r"], wd["grip"], math.radians(wd["rake"])
    hub = (min(ex + wd["reach"], lip_x - 0.06), ey, ez - wd["drop"])
    # Built round the x axis at the origin, then tipped by the rake and moved to the hub.
    ring = [(t * math.cos(a), r + t * math.sin(a)) for a in [2 * math.pi * i / 10 for i in range(11)]]
    obs = [kit.lathe("rim", ring, col, M.get(wd["mat"]), n=28, axis='X', caps=False)]
    obs.append(kit.lathe("boss", [(-0.03, 0.0), (-0.03, 0.06), (0.02, 0.055), (0.03, 0.0)], col, M.get("interior"), n=16, axis='X'))
    # Spokes in the wheel's plane (y across, z up): three is left, right and down; else evenly.
    n = wd["spokes"]
    angles = [0.0, math.pi, -math.pi / 2] if n == 3 else [math.pi / 2 + 2 * math.pi * i / n for i in range(n)]
    for a in angles:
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
    note = kit.marker(car.id + "_steer", hub, col)
    note["steer_axis"] = [round(ax[0], 4), round(ax[2], 4), round(-ax[1], 4)]
    return obs + [column, note]
