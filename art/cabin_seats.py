"""The seats and door cards of a cabin (cabin.py), fitted by its `Fit`. Each builder returns
(coarse, detail): the coarse parts are the cabin seen through the glass of cars near you (`cabin`),
the detail is what you see from the seat of your own (`interior`).

Seat kinds (cabins.json `seats.kind`): `bucket` (side bolsters), `upright` (a flat, upright seat:
trucks, buses, utility), `bench` (one seat right across the front: old cars) and `split` (a
pickup's bench, with headrests at the windows and the middle's back down as an armrest).
`pair: false` leaves the passenger's seat out (a bus: the door is there); `air: true` puts the
driver's on an air-ride base. Headrests stand on two posts; every seat with a headrest has its
belt, from the pillar over the shoulder down to the buckle.
"""
import math

import kit
import materials as M


def chair(col, mat, x_back, y, w, depth, ct, h, rec, floor, bolsters=False, headrest=True, side=1, air=False, plain=False):
    """One seat: cushion on a pan, raked backrest, headrest on its posts. `x_back`: the backrest's
    face; `ct`: the cushion's top; `h`: the backrest's height over it; `rec`: its recline (radians);
    `side`: which way the door is (+1 left, -1 right), for the belt; `air`: on an air-ride base (a
    truck driver's, a bus driver's) in place of the pan; `plain`: a lighter seat, its edges barely
    rounded (a bus's rows, seen from outside in traffic)."""
    m = M.get(mat)
    coarse = [kit.box("cushion", x_back - 0.04, x_back + depth - 0.06, y - w / 2, y + w / 2, ct - 0.12, ct, col, m, bev=0.02 if plain else 0.03)]
    if air:
        detail = _air_base(col, x_back, y, w, depth, ct, floor)
    else:
        detail = [kit.box("pan", x_back - 0.02, x_back + depth - 0.1, y - w / 2 + 0.04, y + w / 2 - 0.04, floor, ct - 0.12, col, M.get("trim"))]
    t = math.tan(rec)
    bx = x_back - h * t
    coarse.append(kit.prism("backrest", [(x_back, ct - 0.08), (x_back - 0.13, ct - 0.08), (bx - 0.13, ct + h), (bx, ct + h)],
                            y - w / 2, y + w / 2, col, m, bev=0.0 if plain else 0.03))
    if headrest:
        c, d = _headrest(col, m, x_back, bx, y, w, ct, h, t, side)
        coarse += c
        detail += d
    if bolsters:
        for sd in (1, -1):
            yb = y + sd * (w / 2 - 0.06)
            coarse.append(kit.box("bolster", x_back - 0.02, x_back + depth * 0.7, yb - 0.05, yb + 0.05, ct - 0.04, ct + 0.04, col, m, bev=0.03))
            coarse.append(kit.prism("side_bolster", [(x_back - 0.01, ct), (x_back - 0.15, ct), (bx - 0.15, ct + h * 0.75), (bx - 0.01, ct + h * 0.75)],
                                    yb - 0.045, yb + 0.045, col, m, bev=0.02))
    return coarse, detail


def _headrest(col, m, x_back, bx, y, w, ct, h, t, side):
    """A headrest on its two posts over the backrest's top (`bx`), and the belt, unworn: down the
    backrest's outboard side from over the shoulder to its anchor by the hip; the buckle on its
    stalk on the inboard side."""
    hx = bx - 0.16 * t
    coarse = [kit.box("headrest", hx - 0.1, hx, y - 0.13, y + 0.13, ct + h + 0.06, ct + h + 0.22, col, m, bev=0.03)]
    detail = [kit.tube("headrest_post", [(bx - 0.06, py, ct + h - 0.01), (hx - 0.05, py, ct + h + 0.07)], 0.007, col, M.get("chrome"), n=6)
              for py in (y - 0.07, y + 0.07)]
    yb0 = y + side * (w / 2 + 0.004)
    detail.append(kit.prism("belt", [(bx - 0.1, ct + h + 0.04), (bx - 0.04, ct + h + 0.04), (x_back - 0.02, ct - 0.02), (x_back - 0.08, ct - 0.02)],
                            min(yb0, yb0 + side * 0.008), max(yb0, yb0 + side * 0.008), col, M.get("cabin_belt")))
    yi = y - side * (w / 2 + 0.02)
    detail.append(kit.box("buckle", x_back - 0.02, x_back + 0.05, yi - 0.015, yi + 0.015, ct - 0.06, ct + 0.05, col, M.get("cabin_dark")))
    return coarse, detail


def _air_base(col, x_back, y, w, depth, ct, floor):
    """An air-ride seat's base: a plate under the cushion on a rubber bellows, its folds standing
    out, on a steel foot on the floor."""
    x0, x1 = x_back + 0.02, x_back + depth - 0.14
    hy = min(0.16, w / 2 - 0.06)
    zp = ct - 0.16
    out = [kit.box("seat_plate", x_back - 0.02, x_back + depth - 0.1, y - w / 2 + 0.04, y + w / 2 - 0.04, zp, ct - 0.12, col, M.get("trim")),
           kit.box("bellows", x0, x1, y - hy, y + hy, floor + 0.05, zp, col, M.get("cabin_dark")),
           kit.box("seat_foot", x0 - 0.06, x1 + 0.06, y - hy - 0.05, y + hy + 0.05, floor, floor + 0.05, col, M.get("steel"))]
    for k in range(1, 4):
        z = floor + 0.05 + (zp - floor - 0.05) * k / 4
        out.append(kit.box("bellows_fold", x0 - 0.012, x1 + 0.012, y - hy - 0.012, y + hy + 0.012, z - 0.012, z + 0.012, col, M.get("cabin_dark"), bev=0.008))
    return out


def seats(f):
    car, s = f.car, f.c["seats"]
    col, ey = car.col, f.eye[1]
    w, depth, kind = s["w"], s["depth"], s["kind"]
    coarse, detail = [], []

    def add(cd):
        coarse.extend(cd[0])
        detail.extend(cd[1])

    if kind == "bench":
        # Right across the front, the backrest cut low (no headrests in an old car).
        y = f.inner - 0.04
        add(chair(col, s["mat"], f.back, 0.0, 2 * y, depth, f.ct, f.seat_h - 0.12, f.rec, f.floor, headrest=False))
    elif kind == "split":
        # A pickup's split bench: right across, a headrest and belt at each window seat, the middle
        # seat's back folded down into an armrest.
        y, h = f.inner - 0.04, f.seat_h
        add(chair(col, s["mat"], f.back, 0.0, 2 * y, depth, f.ct, h, f.rec, f.floor, headrest=False))
        t = math.tan(f.rec)
        for yy in (ey, -ey):
            add(_headrest(col, M.get(s["mat"]), f.back, f.back - h * t, yy, w, f.ct, h, t, 1 if yy > 0 else -1))
        coarse.append(kit.box("armrest", f.back - 0.02, f.back + 0.36, -0.12, 0.12, f.ct, f.ct + 0.13, col, M.get(s["mat"]), bev=0.03))
    else:
        for y in ((ey, -ey) if s.get("pair", True) else (ey,)):
            # An air-ride base under the driver's (`air`: trucks, the bus); the passenger's is fixed.
            add(chair(col, s["mat"], f.back, y, w, depth, f.ct, f.seat_h, f.rec, f.floor, bolsters=kind == "bucket", side=1 if y > 0 else -1,
                      air=s.get("air", False) and y > 0))
    if f.c.get("rear"):
        for eye in getattr(car, "rear_eyes", []):
            add(_rear_bench(f, eye))
    return coarse, detail


def _rear_bench(f, eye):
    """A bench against the parcel shelf, if there's room for it behind the front seats: its
    cushion and back, a headrest at each window seat and the middle armrest."""
    car, s = f.car, f.c["seats"]
    col = car.col
    ex, ey, ez = eye
    ct = max(f.floor + 0.15, ez - 0.78)
    rb = ex - 0.21
    front = rb + s["depth"] - 0.05
    y = min(f.inner - 0.07, ey + 0.18)
    t = math.tan(f.rec)
    h = min(0.62, ez - ct)
    while h > 0.20 and ct + h + 0.025 > car.ceiling(rb - h * t, y):
        h -= 0.015
    m = M.get(s["mat"])
    coarse = [kit.box("bench", rb, front, -y, y, ct - 0.14, ct - 0.02, col, m, bev=0.03),
              kit.prism("bench_back", [(rb + 0.13, ct - 0.1), (rb, ct - 0.1), (rb - h * t, ct + h), (rb + 0.13 - h * t, ct + h)],
                        -y, y, col, m, bev=0.03)]
    detail = []
    # Headrests where there's height under the roof for them; the seams between the places.
    hx = rb + 0.1 - (h + 0.1) * t
    room = min(car.ceiling(xx, ey + 0.12) for xx in (hx - 0.09, hx)) - (ct + h)
    if s.get("kind") != "bench" and room > 0.20:
        for sd in (1, -1):
            yc = sd * ey
            coarse.append(kit.box("rear_headrest", hx - 0.09, hx, yc - 0.12, yc + 0.12, ct + h + 0.03, ct + h + 0.17, col, m, bev=0.025))
    for sd in (1, -1):
        ys = sd * y / 3
        detail.append(kit.box("bench_seam", front - 0.002, front + 0.004, ys - 0.006, ys + 0.006, ct - 0.13, ct - 0.03, col, M.get("cabin_dark")))
    return coarse, detail


def doors(f):
    """Door cards on the well's side walls: the panel to the belt (coarse); its armrest and pull,
    the chrome handle, the window switches on the driver's, a speaker low down and the map pocket.
    `doors.len` keeps them to the front doors (a van's or a truck's: the load space has none)."""
    car, d = f.car, f.c["doors"]
    col, L = car.col, car.L
    x1 = f.xc - 0.08
    x0 = max(f.rear * L + 0.08, x1 - d.get("len", 99.0))
    belt = car.zt((x0 + x1) / 2 / L) - car.cr
    fr0 = max(x0, f.back - 0.55)  # the front door's rear edge, a little behind the driver's back
    coarse, detail = [], []
    for sd in (1, -1):
        y = sd * f.inner
        coarse.append(kit.box("door", x0, x1, y - sd * 0.035, y, f.floor + 0.08, belt - 0.03, col, M.get(d["mat"]), bev=0.01))
        # The top roll along the belt, a shade darker.
        detail.append(kit.box("door_top", x0, x1, y - sd * 0.06, y - sd * 0.02, belt - 0.07, belt - 0.025, col, M.get("cabin_dark"), bev=0.01))
        for a, b in ((fr0, x1),) + (((x0, fr0 - 0.05),) if fr0 - x0 > 0.5 else ()):
            arm_z = belt - 0.24
            detail.append(kit.box("armrest", a + 0.1, b - 0.22, y - sd * 0.1, y - sd * 0.03, arm_z - 0.035, arm_z + 0.035, col, M.get(d["arm"]), bev=0.015))
            detail.append(kit.box("pull", b - 0.34, b - 0.24, y - sd * 0.085, y - sd * 0.03, arm_z + 0.035, arm_z + 0.09, col, M.get("cabin_dark"), bev=0.01))
            detail.append(kit.box("handle", b - 0.24, b - 0.14, y - sd * 0.05, y - sd * 0.03, belt - 0.13, belt - 0.1, col, M.get("chrome")))
            # The speaker grille low on the card, the map pocket's lip along it.
            sx = (a + b) / 2 - 0.05
            # A disc standing just proud of the card (it runs 8 mm along +y from `at`).
            detail.append(kit.lathe("speaker", [(0.0, 0.07), (0.008, 0.07)], col, M.get("cabin_dark"), n=12, axis="Y", smooth=False,
                                    at=(sx, y - sd * 0.036 - 0.004, f.floor + 0.22)))
            detail.append(kit.box("pocket", a + 0.08, b - 0.1, y - sd * 0.075, y - sd * 0.03, f.floor + 0.32, f.floor + 0.36, col, M.get(d["mat"]), bev=0.01))
        if sd > 0:  # the driver's: the window switches on the armrest's front
            detail.append(kit.box("switches", x1 - 0.36, x1 - 0.24, y - sd * 0.1, y - sd * 0.035, belt - 0.21, belt - 0.195, col, M.get("trim")))
            # The lock's switch, lit at night so you can find it.
            detail.append(kit.box("switch_mark", x1 - 0.35, x1 - 0.33, y - sd * 0.09, y - sd * 0.05, belt - 0.195, belt - 0.193, col, M.get("backlit")))
    return coarse, detail
