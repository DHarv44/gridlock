"""The seats, door cards and center console of a cabin (cabin.py), fitted by its `Fit`.

Seat kinds (cabins.json `seats.kind`): `bucket` (side bolsters), `upright` (a flat, upright seat:
trucks, buses, utility) and `bench` (one seat right across the front: old cars). `pair: false`
leaves the passenger's seat out (a bus: the door is there).
"""
import math

import kit
import materials as M


def chair(col, mat, x_back, y, w, depth, ct, h, rec, floor, bolsters=False, headrest=True):
    """One seat: cushion on a pan, raked backrest, headrest. `x_back`: the backrest's face; `ct`: the
    cushion's top; `h`: the backrest's height over it; `rec`: its recline (radians)."""
    out = [kit.box("cushion", x_back - 0.04, x_back + depth - 0.06, y - w / 2, y + w / 2, ct - 0.12, ct, col, M.get(mat), bev=0.03),
           kit.box("pan", x_back - 0.02, x_back + depth - 0.1, y - w / 2 + 0.04, y + w / 2 - 0.04, floor, ct - 0.12, col, M.get("trim"))]
    bx = x_back - h * math.tan(rec)
    out.append(kit.prism("backrest", [(x_back, ct - 0.08), (x_back - 0.13, ct - 0.08), (bx - 0.13, ct + h), (bx, ct + h)],
                         y - w / 2, y + w / 2, col, M.get(mat), bev=0.03))
    if headrest:
        hx = bx - 0.14 * math.tan(rec)
        out.append(kit.box("headrest", hx - 0.11, hx, y - 0.13, y + 0.13, ct + h + 0.03, ct + h + 0.2, col, M.get(mat), bev=0.03))
    if bolsters:
        for sd in (1, -1):
            yb = y + sd * (w / 2 - 0.06)
            out.append(kit.box("bolster", x_back - 0.02, x_back + depth * 0.7, yb - 0.05, yb + 0.05, ct - 0.04, ct + 0.04, col, M.get(mat), bev=0.03))
    return out


def seats(f):
    car, s = f.car, f.c["seats"]
    col, ey = car.col, f.eye[1]
    w, depth, kind = s["w"], s["depth"], s["kind"]
    out = []
    if kind == "bench":
        # Right across the front, the backrest cut low (no headrests in an old car).
        y = f.inner - 0.04
        out += chair(col, s["mat"], f.back, 0.0, 2 * y, depth, f.ct, f.seat_h - 0.12, f.rec, f.floor, headrest=False)
    else:
        for y in ((ey, -ey) if s.get("pair", True) else (ey,)):
            out += chair(col, s["mat"], f.back, y, w, depth, f.ct, f.seat_h, f.rec, f.floor, bolsters=kind == "bucket")
    if f.c.get("rear"):
        out += _rear_bench(f)
    return out


def _rear_bench(f):
    """A bench against the parcel shelf, if there's room for it behind the front seats."""
    car, s = f.car, f.c["seats"]
    col, L, ct = car.col, car.L, f.ct
    rb = f.rear * L + 0.14
    front = rb + s["depth"] + 0.05
    if front >= f.back - 0.25:
        return []
    y = f.inner - 0.04
    h = car.zt(f.rear) - car.cr - ct + 0.05
    t = math.tan(f.rec)
    return [kit.box("bench", rb, front, -y, y, ct - 0.14, ct - 0.02, col, M.get(s["mat"]), bev=0.03),
            kit.prism("bench_back", [(rb + 0.13, ct - 0.1), (rb, ct - 0.1), (rb - h * t, ct + h), (rb + 0.13 - h * t, ct + h)],
                      -y, y, col, M.get(s["mat"]), bev=0.03)]


def doors(f):
    """Door cards on the well's side walls: a panel to the belt, an armrest, a handle. `doors.len`
    keeps them to the front doors (a van's or a truck's: the load space has none)."""
    car, d = f.car, f.c["doors"]
    col, L = car.col, car.L
    x1 = f.xc - 0.08
    x0 = max(f.rear * L + 0.08, x1 - d.get("len", 99.0))
    belt = car.zt((x0 + x1) / 2 / L) - car.cr
    out = []
    for sd in (1, -1):
        y = sd * f.inner
        out.append(kit.box("door", x0, x1, y - sd * 0.035, y, f.floor + 0.08, belt - 0.03, col, M.get(d["mat"]), bev=0.01))
        out.append(kit.box("armrest", x0 + 0.15, x1 - 0.25, y - sd * 0.1, y - sd * 0.03, belt - 0.27, belt - 0.2, col, M.get(d["arm"]), bev=0.015))
        out.append(kit.box("handle", x1 - 0.32, x1 - 0.2, y - sd * 0.05, y - sd * 0.03, belt - 0.13, belt - 0.1, col, M.get("chrome")))
    return out


def console(f):
    """Between the front seats, from the dash back: the tunnel, the gear lever and its knob."""
    col, d = f.car.col, f.c["dash"]
    ex, fl = f.eye[0], f.floor
    return [kit.box("console", ex - 0.3, f.xc - f.dx * 0.9, -0.11, 0.11, fl, fl + 0.3, col, M.get(d["mat"]), bev=0.02),
            kit.tube("shifter", [(ex + 0.05, 0, fl + 0.3), (ex + 0.1, 0, fl + 0.45)], 0.012, col, M.get("trim")),
            kit.lathe("knob", [(-0.03, 0.0), (-0.02, 0.025), (0.02, 0.025), (0.03, 0.0)], col, M.get("trim"), n=10, axis='Z', at=(ex + 0.1, 0, fl + 0.47))]
