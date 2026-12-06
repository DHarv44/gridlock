"""Props for the working cabins (cabins.json `props`), added to cabin_props.PROPS. Each takes the
cabin's `Fit` (cabin.py) and returns its objects, or (coarse, detail) when some of them should show
through the glass from outside (cabin.py tags those `cabin`).

  bay     a van's load bay behind its bulkhead: a plywood floor and lining, tie-down rails along the
          walls, a stack of boxes strapped against the bulkhead
  grab    a truck's grab handles up the A-pillars inside, to climb in by
  poles   a bus's yellow stanchions along the aisle and the rails along the ceiling (seen from
          outside), the stop cord along the windows
  shield  the bus driver's barrier behind the seat: a panel to the shoulder, its frame to the roof
"""
import cabin_props as P
import kit
import materials as M


def bay(f):
    car = f.car
    col, L = car.col, car.L
    x1 = f.seat_top_x - 0.16          # just behind the bulkhead (cabin_props.bulkhead)
    x0 = f.rear * L + 0.06
    if x1 - x0 < 0.6:
        return []
    yb = f.inner - 0.01
    belt = car.zt((x0 + x1) / 2 / L) - car.cr
    ply = M.get("wood")
    out = [kit.box("bay_floor", x0, x1, -yb, yb, f.floor, f.floor + 0.018, col, ply)]
    for sd in (1, -1):
        y = sd * yb
        out.append(kit.box("bay_lining", x0, x1, min(y, y - sd * 0.012), max(y, y - sd * 0.012), f.floor + 0.05, belt - 0.04, col, ply))
        # Two tie-down rails along each wall, a strip of slots.
        for z in (f.floor + 0.35, belt - 0.2):
            yr = y - sd * 0.02
            out.append(kit.box("bay_rail", x0 + 0.05, x1 - 0.05, min(yr, y - sd * 0.012), max(yr, y - sd * 0.012), z - 0.025, z + 0.025, col, M.get("steel")))
    # The load: boxes stacked against the bulkhead on the passenger's side, a strap over them to a rail.
    y0 = -yb + 0.04
    boxes = [(0.5, 0.45, 0.4), (0.45, 0.4, 0.35), (0.4, 0.38, 0.3)]
    z, top = f.floor + 0.018, f.floor
    for k, (dx, dy, dz) in enumerate(boxes):
        bx1 = x1 - 0.03 - (0.06 if k == 1 else 0.0)
        out.append(kit.box("bay_box", bx1 - dx, bx1, y0 + 0.02 * k, y0 + dy + 0.02 * k, z, z + dz, col, M.get("camp_card"), bev=0.008))
        z, top = z + dz, z + dz
    if top > belt - 0.1:
        return out
    ym = y0 + 0.2
    out.append(kit.tube("bay_strap", [(x1 - 0.25, -yb + 0.02, f.floor + 0.35), (x1 - 0.25, ym, top + 0.015), (x1 - 0.25, ym + 0.3, f.floor + 0.05)],
                        0.008, col, M.get("yellow"), n=4))
    return out


def grab(f):
    """A handle up each A-pillar, standing off it: from the cowl's height to the window's top."""
    car = f.car
    col, L = car.col, car.L
    _, _, _, yr, _ = P._screen_outline(f)
    out = []
    for sd in (1, -1):
        def on_pillar(t):
            return (f.cowl * L + (f.atop - f.cowl) * L * t - 0.03, sd * (f.inner + (yr - f.inner) * t), f.top + (f.roof_a - f.top) * t)
        a, b = on_pillar(0.3), on_pillar(0.75)
        off = (-0.05, -sd * 0.05, 0.0)
        pts = [a, tuple(a[i] + off[i] for i in range(3)), tuple(b[i] + off[i] for i in range(3)), b]
        out.append(kit.tube("grab_handle", pts, 0.014, col, M.get("trim"), n=6))
    return out


def _aisle(f):
    """The aisle's edge (|y|) between a bus's rows (cabin_props.rows: two seats 0.42 m wide a side)."""
    return f.inner - 0.04 - 2 * 0.42


def poles(f):
    car = f.car
    col, L = car.col, car.L
    ya = _aisle(f) - 0.03
    x_front, x_end = f.back - 0.7, f.rear * L + 0.6
    if x_front - x_end < 1.0 or ya < 0.1:
        return [], []
    yellow = M.get("yellow")
    coarse, detail = [], []
    for sd in (1, -1):
        y = sd * ya
        roof = car.roof_at(x_front / L) - 0.08
        zr = roof - 0.14
        # The rail along the ceiling over the aisle's edge, hung from the roof every couple of meters.
        coarse.append(kit.tube("rail", [(x_front, y, zr), (x_end, y, zr)], 0.016, col, yellow, n=6))
        x = x_front
        while x >= x_end - 0.01:
            coarse.append(kit.tube("hanger", [(x, y, zr), (x, y, roof)], 0.01, col, M.get("steel"), n=5))
            x -= 2.0
        # A stanchion every other row (cabin_props.rows' pitch), floor to rail.
        x = f.back - (1.2 if sd > 0 else 2.2)
        while x > x_end:
            coarse.append(kit.tube("stanchion", [(x, y, f.floor), (x, y, zr)], 0.018, col, yellow, n=6))
            x -= 1.64
        # The stop cord along the top of the windows.
        yc = sd * (f.inner - 0.03)
        zc = car.zt(x_front / L) + (roof - car.zt(x_front / L)) * 0.75
        detail.append(kit.tube("stop_cord", [(x_front, yc, zc), (x_end, yc, zc)], 0.005, col, yellow, n=4))
    return coarse, detail


def shield(f):
    """Behind the driver from the side wall to the aisle: a panel to the shoulder (seen from outside),
    the frame of its clear upper pane (not drawn) up to the roof."""
    car = f.car
    col, L = car.col, car.L
    ey = f.eye[1]
    x = f.seat_top_x - 0.1
    ya, yb = ey - 0.34, f.inner - 0.02
    roof = car.roof_at(x / L) - 0.08
    zp = f.ct + 0.5
    coarse = [kit.box("shield", x - 0.025, x, ya, yb, f.floor + 0.1, zp, col, M.get("cabin_metal"), bev=0.006)]
    frame = [(x - 0.012, yb, zp), (x - 0.012, ya, zp), (x - 0.012, ya, roof), (x - 0.012, yb, roof)]
    detail = [kit.tube("shield_frame", frame, 0.014, col, M.get("steel"), n=6),
              kit.tube("shield_post", [(x - 0.012, ya, f.floor), (x - 0.012, ya, zp)], 0.02, col, M.get("yellow"), n=6)]
    return coarse, detail


PROPS = {"bay": bay, "grab": grab, "poles": poles, "shield": shield}
